import type { ApiConfig, ImagineArtParams, RecipeState } from '@/types/gallery'
import { poseImagePath, referenceImageUrl, toPublicHttpsUrl } from '@/lib/recipeImages'
import { pixAiImageMime } from './pixai'
import type { GenerationProgress } from './aiGenerator'

export const IMAGINEART_MODEL = 'imagineart-2.0-edit'
export const IMAGINEART_TEXT_MODEL = 'imagineart-2.0'
export const IMAGINEART_MODELS = [
  { value: IMAGINEART_MODEL, label: 'imagineart-2.0-edit（参考图）' },
  { value: IMAGINEART_TEXT_MODEL, label: 'imagineart-2.0（纯文本）' },
]
export const IMAGINEART_BASE_URL = 'https://api.imagine.art/v1'
export const DEFAULT_IMAGINEART_PARAMS: ImagineArtParams = { aspectRatio: '3:4' }
const ASPECT_RATIOS = ['auto', '1:1', '9:16', '16:9', '4:3', '3:4', '2:3', '3:2', '21:9', '4:5', '5:4']
const MAX_IMAGE_BYTES = 10 * 1024 * 1024

export interface ImagineArtTaskHandle {
  provider: 'imagineart'
  taskId: string
  baseUrl: string
  model: string
  submittedAt: number
  useProxy: boolean
}
export interface PreparedImagineArtGeneration {
  provider: 'imagineart'
  baseUrl: string
  payload: ReturnType<typeof imagineArtPayload>
}
export class ImagineArtRejectedError extends Error {}
export class ImagineArtTerminalError extends Error {}
export class ImagineArtUnknownError extends Error {
  constructor() { super('[ImagineArt] 提交结果未知：可能已创建任务并扣除额度。请在 ImagineArt 核对任务，勿重复提交。') }
}
class ImagineArtHttpError extends Error {
  status: number
  retryAfter: number
  constructor(status: number, message: string, retryAfter: number) {
    super(`[ImagineArt] HTTP ${status}：${message}`)
    this.status = status
    this.retryAfter = retryAfter
  }
}

// Pin the official origin like PixAI: a restored handle must never send the
// currently configured key to an arbitrary persisted endpoint.
export function imagineArtBaseUrl(value: string) {
  const base = (value.trim() || IMAGINEART_BASE_URL).replace(/\/+$/, '')
  if (base !== IMAGINEART_BASE_URL) throw new Error('[ImagineArt] 首版仅支持官方地址 https://api.imagine.art/v1')
  return base
}
export function imagineArtSources(recipe: RecipeState): string[] {
  const sources = [
    recipe.portrait && (recipe.portrait.原图 || recipe.portrait.缩略图),
    recipe.costume && (recipe.costume.预览图 || recipe.costume.原图 || recipe.costume.缩略图),
    recipe.pose && poseImagePath(recipe.pose),
    ...(recipe.extraImages || []).map((image) => image.url),
  ].filter(Boolean) as string[]
  if (sources.length > 3) throw new Error('[ImagineArt] imagineart-2.0-edit 最多支持三张参考图，请先移除多余的附加参考图')
  return sources
}
export function imagineArtPayload(prompt: string, params: ImagineArtParams, imageUrls: string[], model = IMAGINEART_MODEL) {
  if (!IMAGINEART_MODELS.some((entry) => entry.value === model)) throw new Error('[ImagineArt] 请选择 imagineart-2.0-edit 或 imagineart-2.0')
  if (!prompt.trim() || prompt.length > 2000) throw new Error('[ImagineArt] 提示词须为 1–2000 字符')
  if (!ASPECT_RATIOS.includes(params.aspectRatio)) throw new Error('[ImagineArt] 不支持的输出比例')
  if (model === IMAGINEART_MODEL && (imageUrls.length < 1 || imageUrls.length > 3)) throw new Error('[ImagineArt] imagineart-2.0-edit 需要 1–3 张参考图')
  if (model === IMAGINEART_TEXT_MODEL && imageUrls.length) throw new Error('[ImagineArt] imagineart-2.0 不接受参考图，请改用 imagineart-2.0-edit')
  // Only catalog fields: the API rejects unknown input fields with a 400.
  // `auto` exists on the edit model only; reject it for the text model
  // instead of silently substituting the API default ratio.
  if (model === IMAGINEART_TEXT_MODEL && params.aspectRatio === 'auto') throw new Error('[ImagineArt] imagineart-2.0 不支持自动比例，请选择具体比例或改用 imagineart-2.0-edit')
  const aspectRatio = params.aspectRatio
  return {
    model,
    input: {
      prompt,
      ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
      ...(imageUrls.length ? { image_urls: imageUrls } : {}),
    },
  }
}

async function request(baseUrl: string, path: string, apiKey: string, useProxy: boolean, init: RequestInit = {}) {
  imagineArtBaseUrl(baseUrl)
  if (!apiKey.trim()) throw new Error('[ImagineArt] 请配置 API Key')
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${apiKey.trim()}`)
  const target = `${baseUrl}${path}`
  if (useProxy) headers.set('x-target-url', target)
  const response = await fetch(useProxy ? '/api/proxy' : target, { ...init, headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.any([...(init.signal ? [init.signal] : []), AbortSignal.timeout(60000)]) })
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 1500)
    let message = detail
    try { message = JSON.parse(detail).message || detail } catch { /* keep raw detail */ }
    const retry = response.headers.get('retry-after')
    const retryAfter = retry ? (Number.isFinite(Number(retry)) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()) : 0
    throw new ImagineArtHttpError(response.status, message, Math.max(0, retryAfter || 0))
  }
  const json = await response.json()
  return json?.data ?? json
}
const delay = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  signal?.throwIfAborted()
  const abort = () => { clearTimeout(timer); reject(signal?.reason) }
  const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve() }, ms)
  signal?.addEventListener('abort', abort, { once: true })
})

function isPublicHttpsUrl(src: string) {
  if (src.length > 2048) return false
  try {
    const url = new URL(src)
    return url.protocol === 'https:' && !url.username && !url.password &&
      !['localhost', '127.0.0.1'].includes(url.hostname) && !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname)
  } catch { return false }
}

// Gallery picks already resolve to public HTTPS URLs and are passed through.
// Local uploads (blob:/data:) have no public URL, so they go through the
// asset upload flow first; the signed upload URL never receives the API key.
async function resolveReferenceUrl(src: string, label: string, baseUrl: string, apiKey: string, useProxy: boolean, signal?: AbortSignal): Promise<string> {
  const publicUrl = toPublicHttpsUrl(src)
  if (isPublicHttpsUrl(publicUrl)) return publicUrl
  let blob: Blob
  try {
    const response = await fetch(referenceImageUrl(src), { signal })
    if (!response.ok) throw new Error(`素材请求失败 HTTP ${response.status}`)
    if (response.headers.get('content-type')?.toLowerCase().includes('text/html')) throw new Error('素材地址返回了网页而非图片')
    blob = await response.blob()
  } catch (error) {
    signal?.throwIfAborted()
    throw new Error(`[ImagineArt] ${label}读取失败：${error instanceof Error ? error.message : '无法读取图片'}`)
  }
  const mime = await pixAiImageMime(blob)
  if (!mime) throw new Error(`[ImagineArt] ${label}读取失败：未识别到有效的 PNG、JPEG、WebP、GIF 或 AVIF 图片数据`)
  if (!blob.size || blob.size > MAX_IMAGE_BYTES) throw new Error(`[ImagineArt] ${label}须小于等于 10 MiB，请压缩后重试`)
  const upload = await request(baseUrl, '/assets/files/uploads', apiKey, useProxy, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content_type: mime, content_length: blob.size }), signal,
  })
  if (typeof upload?.id !== 'string' || typeof upload?.upload_url !== 'string') throw new Error(`[ImagineArt] ${label}上传没有返回上传地址`)
  const put = await fetch(upload.upload_url, {
    method: 'PUT', headers: { 'Content-Type': mime }, body: blob,
    signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(120000)]),
  })
  if (!put.ok) throw new Error(`[ImagineArt] ${label}上传失败 HTTP ${put.status}`)
  const deadline = Date.now() + 60000
  while (Date.now() < deadline) {
    signal?.throwIfAborted()
    try {
      const asset = await request(baseUrl, `/assets/files/${encodeURIComponent(upload.id)}/status`, apiKey, useProxy, { signal })
      if (asset?.status === 'finished') return `https://asset.imagine.art/processed/${upload.id}`
      if (asset?.status === 'error') throw new Error(`[ImagineArt] ${label}上传处理失败，请重试`)
    } catch (error) {
      // Processing can briefly answer 500; keep polling until the deadline.
      if (!(error instanceof ImagineArtHttpError) || (error.status !== 500 && error.status !== 429)) throw error
    }
    await delay(2000, signal)
  }
  throw new Error(`[ImagineArt] ${label}上传处理超时，请重试`)
}

export async function resumeImagineArtTask(params: {
  task: ImagineArtTaskHandle; apiKey: string; signal?: AbortSignal; onProgress?: (progress: GenerationProgress) => void
}) {
  const { task, apiKey, signal, onProgress } = params
  imagineArtBaseUrl(task.baseUrl)
  const deadline = Date.now() + 600000
  let backoff = 3000
  while (Date.now() < deadline) {
    signal?.throwIfAborted()
    let data
    try {
      data = await request(task.baseUrl, `/generations/${encodeURIComponent(task.taskId)}/status`, apiKey, task.useProxy, { signal })
      backoff = 3000
    } catch (error) {
      signal?.throwIfAborted()
      if (error instanceof ImagineArtHttpError && error.status !== 429 && error.status < 500 && !(error.status === 404 && Date.now() - task.submittedAt < 60000)) throw error
      onProgress?.({ stage: 'queue', message: 'ImagineArt 查询中断，正在退避重试；任务记录已保留' })
      await delay(Math.min(Math.max(backoff, error instanceof ImagineArtHttpError ? error.retryAfter : 0), Math.max(0, deadline - Date.now())), signal)
      backoff = Math.min(backoff * 2, 30000)
      continue
    }
    if (data.status === 'failed') throw new ImagineArtTerminalError(`[ImagineArt] 任务 ${task.taskId} failed：${JSON.stringify(data.error || {}).slice(0, 1000)}`)
    if (data.status === 'completed') {
      onProgress?.({ stage: 'download', message: 'ImagineArt 生成完成，正在下载并保存图片…' })
      const url = data.images?.[0]?.url
      if (typeof url !== 'string' || new URL(url).protocol !== 'https:') throw new Error(`[ImagineArt] 任务 ${task.taskId} 完成但没有有效图片：${JSON.stringify(data.images || {}).slice(0, 1000)}`)
      // Output URLs are signed and temporary: download now, without the API key.
      let response: Response
      try {
        response = await fetch(url, { signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(60000)]) })
      } catch {
        signal?.throwIfAborted()
        throw new Error(`[ImagineArt] 结果下载中断；任务 ${task.taskId} 已保留，可恢复重试`)
      }
      if (!response.ok) throw new Error(`[ImagineArt] 图片下载失败 HTTP ${response.status}；可恢复任务 ${task.taskId}`)
      const blob = await response.blob()
      if (!blob.type.startsWith('image/') || !blob.size) throw new Error('[ImagineArt] 下载结果不是有效图片；请恢复任务重试')
      const imageUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('[ImagineArt] 图片保存失败，请恢复任务重试'))
        reader.readAsDataURL(blob)
      })
      return { imageUrl, modelUsed: task.model, providerUsed: 'imagineart' as const }
    }
    if (data.status !== 'pending' && data.status !== 'processing') throw new Error(`[ImagineArt] 未知任务状态 ${String(data.status)}，任务 ${task.taskId} 已保留`)
    onProgress?.({ stage: data.status === 'pending' ? 'queue' : 'running', message: data.status === 'pending' ? 'ImagineArt 排队中…' : 'ImagineArt 生成中…' })
    await delay(3000, signal)
  }
  throw new Error(`[ImagineArt] 查询超时；任务 ${task.taskId} 已保留，可稍后恢复`)
}

export async function generateWithImagineArt(params: {
  recipe: RecipeState; prompt: string; config: ApiConfig; signal?: AbortSignal
  onProgress?: (progress: GenerationProgress) => void
  onSubmitting?: (prepared: PreparedImagineArtGeneration) => Promise<void>
  onSubmitted?: (task: ImagineArtTaskHandle) => Promise<void>
}) {
  const { config, signal, onProgress } = params
  const baseUrl = imagineArtBaseUrl(config.providers.imagineart.baseUrl)
  const model = config.providers.imagineart.model
  const sources = imagineArtSources(params.recipe)
  // Validate parameters before spending upload calls.
  imagineArtPayload(params.prompt, config.imagineArtParams, sources.map(() => 'check'), model)
  const imageUrls: string[] = []
  for (const [index, source] of sources.entries()) {
    const label = ['人像', '服装', '姿势'][index] || '附加参考图'
    onProgress?.({ stage: 'upload', message: `正在准备第 ${index + 1}/${sources.length} 张参考图：${label}…` })
    imageUrls.push(await resolveReferenceUrl(source, label, baseUrl, config.providers.imagineart.apiKey, config.useProxy, signal))
  }
  const payload = imagineArtPayload(params.prompt, config.imagineArtParams, imageUrls, model)
  await params.onSubmitting?.({ provider: 'imagineart', baseUrl, payload })
  signal?.throwIfAborted()
  onProgress?.({ stage: 'queue', message: '正在提交 ImagineArt 任务…' })
  const submittedAt = Date.now()
  let data
  try {
    // Creating a generation is not idempotent: never retry this request.
    data = await request(baseUrl, '/image/generate', config.providers.imagineart.apiKey, config.useProxy, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal,
    })
  } catch (error) {
    if (error instanceof ImagineArtHttpError && [400, 401, 402, 404, 410, 422, 429, 451].includes(error.status)) throw new ImagineArtRejectedError(error.message)
    throw new ImagineArtUnknownError()
  }
  if (typeof data?.id !== 'string' || !data.id) throw new ImagineArtUnknownError()
  const task: ImagineArtTaskHandle = { provider: 'imagineart', taskId: data.id, baseUrl, model, submittedAt, useProxy: config.useProxy }
  try { await params.onSubmitted?.(task) } catch {
    throw new Error(`[ImagineArt] 任务已创建但记录保存失败。任务编号：${task.taskId}；请保留编号并恢复，勿重复提交。`)
  }
  await delay(3000, signal)
  return resumeImagineArtTask({ task, apiKey: config.providers.imagineart.apiKey, signal, onProgress })
}
