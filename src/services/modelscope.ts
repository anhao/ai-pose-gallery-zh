// ModelScope 魔搭社区 api-inference 生图客户端（异步任务模式：提交 → 轮询取图）。
// 接口约定（2026-12 实测验证）：
// - 提交：POST {base}/v1/images/generations + 请求头 X-ModelScope-Async-Mode: true → { task_id }
// - 轮询：GET {base}/v1/tasks/{task_id} + 请求头 X-ModelScope-Task-Type: image_generation
//   → { task_status: 'PENDING' | 'RUNNING' | 'SUCCEED' | 'FAILED', output_images?: string[] }
// - 参考图参数名必须是 image_url（数组；实测同时接受公网 URL 与 Base64 data URL，
//   写成 image 会被静默忽略——同一模型对照实测：image_url 输出遵循参考图，image 输出纯文生图）；
//   size 为 WxH 格式；错误体形如 { errors: { message } }
// - 两个自定义请求头不在官方 CORS 白名单内，浏览器直连会被拦截，因此始终经本站 /api/proxy 转发
import type { ApiConfig, ImageProviderId, ModelScopeParams, RecipeState } from '@/types/gallery'
import { poseImagePath } from '@/lib/recipeImages'
import { effectiveRecipe, loadImage, MODELSCOPE_BASE_URL, stitchRecipeCanvas } from './aiShared'
import type { GenerationProgress, ModelScopeTaskHandle } from './aiShared'
export { DEFAULT_MODELSCOPE_PARAMS, MODELSCOPE_BASE_URL } from './aiShared'
export type { ModelScopeTaskHandle } from './aiShared'

/** 提交与单次轮询的超时 */
const REQUEST_TIMEOUT_MS = 30000
/** 结果轮询间隔 */
const POLL_INTERVAL_MS = 2500
/** 总等待上限（与 PixAI 一致，10 分钟） */
const MAX_WAIT_MS = 10 * 60 * 1000
/** 参考图上限（接口报错原文：image_url count N exceeds maximum limit of 4） */
export const MODELSCOPE_MAX_REFERENCE_IMAGES = 4

export function modelScopeBaseUrl(value = ''): string {
  return (value.trim() || MODELSCOPE_BASE_URL).replace(/\/+$/, '')
}

/** 组装生图请求体（参考图在调用前已统一转为 Base64 data URL） */
export function modelScopePayload(
  prompt: string,
  params: Partial<ModelScopeParams>,
  imageUrls: string[],
  model: string
): Record<string, unknown> {
  if (!model.trim()) throw new Error('[ModelScope] 请先选择或填写有效的模型 ID')
  if (!prompt.trim()) throw new Error('[ModelScope] 提示词不能为空')
  // 接口硬上限（实测报错 "image_url count 6 exceeds maximum limit of 4"）
  if (imageUrls.length > MODELSCOPE_MAX_REFERENCE_IMAGES) {
    throw new Error(
      `[ModelScope] 参考图最多 ${MODELSCOPE_MAX_REFERENCE_IMAGES} 张（接口上限）：请减少附加参考图，或关闭「附带参考拼图」`
    )
  }
  const payload: Record<string, unknown> = { model: model.trim(), prompt }
  if (imageUrls.length) payload.image_url = imageUrls
  if (params.size) payload.size = params.size
  const n = Math.max(1, Math.min(4, Math.floor(params.n || 1)))
  if (n > 1) payload.n = n
  if (typeof params.seed === 'number' && Number.isSafeInteger(params.seed)) payload.seed = params.seed
  const negative = params.negativePrompt?.trim()
  if (negative) payload.negative_prompt = negative
  return payload
}

/** 把合成台配方的参考图按顺序收集为原始地址（角色卡 / 人像 / 服装 / 姿势 / 附加图） */
export function modelScopeSources(recipe: RecipeState): Array<{ label: string; src: string }> {
  const active = effectiveRecipe(recipe)
  const list: Array<{ label: string; src: string }> = []
  if (active.character) list.push({ label: '角色卡', src: active.character.原图 || active.character.缩略图 })
  if (active.portrait) list.push({ label: '人像', src: active.portrait.原图 || active.portrait.缩略图 })
  if (active.costume) list.push({ label: '服装', src: active.costume.预览图 || active.costume.原图 || active.costume.缩略图 })
  if (active.pose) list.push({ label: '姿势', src: poseImagePath(active.pose) })
  for (const extra of active.extraImages || []) list.push({ label: extra.name || '附加参考', src: extra.url })
  return list
}

/**
 * 参考图统一转成 Base64 Data URL（PNG，最长边 1024）。
 * 实测 ModelScope 的 image_url 同时接受公网 URL 与 data URL；但由服务端拉取公网图片
 * 在国内网络不可靠（pages.dev 等不可达 → HTTP 400 invalid or inaccessible image URL），
 * 因此始终以 Base64 随请求体直传，同时天然支持上传的本地图片。
 */
async function toModelScopeDataUrl(item: { label: string; src: string }, signal?: AbortSignal): Promise<string> {
  if (/^data:image\//i.test(item.src)) return item.src
  try {
    const img = await loadImage(item.src)
    signal?.throwIfAborted()
    const maxSide = 1024
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } catch {
    signal?.throwIfAborted()
    throw new Error(`[ModelScope] ${item.label}参考图读取失败：请确认素材可访问后重试`)
  }
}

class ModelScopeHttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(`[ModelScope] HTTP ${status}：${message}`)
    this.status = status
  }
}

/** 统一经 /api/proxy 转发（ModelScope 的自定义请求头不在官方 CORS 白名单内，直连必然失败） */
async function request(
  baseUrl: string,
  path: string,
  apiKey: string,
  init: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal } = {}
): Promise<any> {
  if (!apiKey.trim()) throw new Error('[ModelScope] 请先在接口配置中填写 ModelScope API Key（ms-xxxx）')
  const headers = new Headers({ 'Content-Type': 'application/json' })
  headers.set('Authorization', `Bearer ${apiKey.trim()}`)
  for (const [key, value] of Object.entries(init.headers || {})) headers.set(key, value)
  headers.set('x-target-url', `${modelScopeBaseUrl(baseUrl)}${path}`)
  const response = await fetch('/api/proxy', {
    method: init.method || 'GET',
    headers,
    body: init.body,
    cache: 'no-store',
    signal: AbortSignal.any([...(init.signal ? [init.signal] : []), AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
  })
  const text = await response.text()
  let json: any
  try {
    json = JSON.parse(text)
  } catch {
    json = { _raw: text.slice(0, 300) }
  }
  if (!response.ok) {
    const message = json?.errors?.message || json?.error?.message || json?.message || json?._raw || `请求失败 (${response.status})`
    throw new ModelScopeHttpError(response.status, String(message))
  }
  return json
}

const delay = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  signal?.throwIfAborted()
  const abort = () => { clearTimeout(timer); reject(signal?.reason) }
  const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve() }, ms)
  signal?.addEventListener('abort', abort, { once: true })
})

function formatFailure(data: any): string {
  const reason = data?.errors?.message || data?.error?.message || data?.message || data?.fail_reason
  return reason ? String(reason) : JSON.stringify(data ?? {}).slice(0, 400)
}

/**
 * 提交任务并轮询直到完成。返回公网图片 URL（OSS 结果图允许跨域读取，
 * 由调用方的 durableImage 转存为本地 data URL）。
 */
export async function runModelScopeTask(params: {
  baseUrl: string
  apiKey: string
  model: string
  prompt: string
  imageUrls: string[]
  params?: Partial<ModelScopeParams>
  signal?: AbortSignal
  onProgress?: (progress: GenerationProgress) => void
}): Promise<{ imageUrl: string; modelUsed: string; providerUsed: 'modelscope' }> {
  const { apiKey, signal, onProgress, model, prompt } = params
  const baseUrl = modelScopeBaseUrl(params.baseUrl)
  const payload = modelScopePayload(prompt, params.params || {}, params.imageUrls, model)
  onProgress?.({ stage: 'queue', message: '正在提交 ModelScope 任务…' })
  // 创建任务不可幂等重试：失败时直接抛错，避免重复扣量。
  const submitted = await request(baseUrl, '/v1/images/generations', apiKey, {
    method: 'POST',
    headers: { 'X-ModelScope-Async-Mode': 'true' },
    body: JSON.stringify(payload),
    signal,
  })
  const taskId: string | undefined = submitted?.task_id
  if (!taskId) throw new Error(`[ModelScope] 提交成功但未返回任务编号：${JSON.stringify(submitted).slice(0, 200)}`)
  const task: ModelScopeTaskHandle = { provider: 'modelscope', taskId, baseUrl, model: payload.model as string, submittedAt: Date.now() }
  onProgress?.({ stage: 'queue', message: 'ModelScope 任务已提交，排队中…' })
  await delay(1500, signal)
  return resumeModelScopeTask({ task, apiKey, signal, onProgress })
}

/** 按任务编号继续轮询已有任务（当前仅会话内使用；刷新页面后任务记录不保留） */
export async function resumeModelScopeTask(params: {
  task: ModelScopeTaskHandle
  apiKey: string
  signal?: AbortSignal
  onProgress?: (progress: GenerationProgress) => void
}): Promise<{ imageUrl: string; modelUsed: string; providerUsed: 'modelscope' }> {
  const { task, apiKey, signal, onProgress } = params
  const deadline = Date.now() + MAX_WAIT_MS
  let consecutiveFailures = 0
  while (Date.now() < deadline) {
    signal?.throwIfAborted()
    let data: any
    try {
      data = await request(task.baseUrl, `/v1/tasks/${encodeURIComponent(task.taskId)}`, apiKey, {
        headers: { 'X-ModelScope-Task-Type': 'image_generation' },
        signal,
      })
      consecutiveFailures = 0
    } catch (error) {
      signal?.throwIfAborted()
      if (error instanceof ModelScopeHttpError && error.status === 401) throw error
      consecutiveFailures++
      if (consecutiveFailures >= 6) throw new Error(`[ModelScope] 任务状态查询连续失败：${error instanceof Error ? error.message : '网络错误'}；任务 ${task.taskId} 可能仍在服务端执行`)
      onProgress?.({ stage: 'running', message: 'ModelScope 状态查询暂时失败，正在重试…' })
      await delay(Math.min(5000 * consecutiveFailures, 15000), signal)
      continue
    }
    const status = String(data?.task_status || '').toUpperCase()
    if (status === 'SUCCEED') {
      const url: string | undefined = Array.isArray(data?.output_images) ? data.output_images[0] : undefined
      if (!url) throw new Error(`[ModelScope] 任务 ${task.taskId} 已完成但没有返回图片：${JSON.stringify(data).slice(0, 300)}`)
      onProgress?.({ stage: 'download', message: 'ModelScope 生成完成，正在获取图片…' })
      return { imageUrl: url, modelUsed: task.model, providerUsed: 'modelscope' }
    }
    if (status === 'FAILED' || status === 'CANCELED' || status === 'CANCELLED') {
      throw new Error(`[ModelScope] 任务 ${status === 'FAILED' ? '生成失败' : '已被取消'}：${formatFailure(data)}`)
    }
    if (status !== 'PENDING' && status !== 'RUNNING') {
      throw new Error(`[ModelScope] 未知任务状态 ${status || '(空)'}：${formatFailure(data)}`)
    }
    onProgress?.({
      stage: status === 'PENDING' ? 'queue' : 'running',
      message: status === 'PENDING' ? 'ModelScope 排队中…' : 'ModelScope 生成中…',
    })
    await delay(POLL_INTERVAL_MS, signal)
  }
  throw new Error(`[ModelScope] 等待超时（${MAX_WAIT_MS / 60000} 分钟）；任务 ${task.taskId} 可能仍在服务端执行，额度可能已被消耗`)
}

/** 合成台入口：按配方收集参考图（转 Base64 直传）并生成 */
export async function generateWithModelScope(params: {
  recipe: RecipeState
  prompt: string
  config: ApiConfig
  signal?: AbortSignal
  onProgress?: (progress: GenerationProgress) => void
}): Promise<{ imageUrl: string; modelUsed: string; providerUsed: ImageProviderId }> {
  const { config, signal, onProgress } = params
  const pCfg = config.providers.modelscope
  const model = pCfg.model === 'custom' ? pCfg.customModel.trim() : pCfg.model
  const sources = modelScopeSources(params.recipe)
  if (!sources.length) {
    throw new Error('[ModelScope] 请先在左侧配方中选择至少 1 张参考图（人像/服装/姿势，或角色卡+姿势）')
  }
  const imageUrls: string[] = []
  for (const [index, item] of sources.entries()) {
    onProgress?.({ stage: 'upload', message: `正在处理参考图 ${index + 1}/${sources.length}（${item.label}）…` })
    imageUrls.push(await toModelScopeDataUrl(item, signal))
  }
  // 与 GPT / Gemini / Qwen / Doubao 一致：可选附带 Canvas 三合一拼图（追加在末尾）
  if (config.sendStitchedSheet) {
    onProgress?.({ stage: 'upload', message: '正在合成参考拼图…' })
    imageUrls.push(await toModelScopeDataUrl({ label: '参考拼图', src: await stitchRecipeCanvas(params.recipe) }, signal))
  }
  const result = await runModelScopeTask({
    baseUrl: modelScopeBaseUrl(pCfg.baseUrl),
    apiKey: pCfg.apiKey,
    model,
    prompt: params.prompt,
    imageUrls,
    params: config.modelscopeParams,
    signal,
    onProgress,
  })
  return { ...result, providerUsed: 'modelscope' as ImageProviderId }
}
