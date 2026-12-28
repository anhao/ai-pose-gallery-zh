import { t } from '@/i18n'
import type { GenerationProgress } from './aiShared'

export const GALLERY_BRIDGE_SOURCE = 'ai-pose-gallery'
export const GEMINI_WEB_BRIDGE_SOURCE = 'gemini-web-bridge'
export const GEMINI_WEB_MODEL_LABEL = 'gemini-web (Nano Banana)'

export interface GeminiWebBridgeState {
  available: boolean
  version?: string
}

export interface GeminiWebBridgeImage {
  name: string
  dataUrl: string
}

export function isGeminiWebBridgeDetected(): boolean {
  return (
    typeof document !== 'undefined' &&
    Boolean(document.documentElement?.dataset?.geminiWebBridgeVersion)
  )
}

export function getGeminiWebBridgeState(): GeminiWebBridgeState {
  if (typeof document === 'undefined') return { available: false }
  const version = document.documentElement?.dataset?.geminiWebBridgeVersion
  return version ? { available: true, version } : { available: false }
}

export function probeGeminiWebBridge(timeoutMs = 1200): Promise<GeminiWebBridgeState> {
  if (typeof window === 'undefined') return Promise.resolve({ available: false })
  const initial = getGeminiWebBridgeState()
  if (initial.available) return Promise.resolve(initial)

  return new Promise((resolve) => {
    let settled = false
    const finish = (state: GeminiWebBridgeState) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      resolve(state)
    }

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window) return
      const data = event.data
      if (data?.source === GEMINI_WEB_BRIDGE_SOURCE && data.type === 'GEMINI_BRIDGE_PONG') {
        finish({ available: true, version: data.version })
      }
    }

    const timer = setTimeout(() => finish(getGeminiWebBridgeState()), timeoutMs)
    window.addEventListener('message', onMessage)
    window.postMessage(
      { source: GALLERY_BRIDGE_SOURCE, type: 'GEMINI_BRIDGE_PING' },
      window.location.origin
    )
  })
}

export function subscribeGeminiWebBridge(
  onChange: (state: GeminiWebBridgeState) => void
): () => void {
  if (typeof window === 'undefined') return () => {}

  const onReady = (event: Event) => {
    const detail = (event as CustomEvent<{ version?: string }>).detail
    onChange({ available: true, version: detail?.version || getGeminiWebBridgeState().version })
  }

  const onMessage = (event: MessageEvent) => {
    if (event.source !== window) return
    const data = event.data
    if (data?.source === GEMINI_WEB_BRIDGE_SOURCE && data.type === 'GEMINI_BRIDGE_PONG') {
      onChange({ available: true, version: data.version })
    }
  }

  window.addEventListener('gemini-web-bridge-ready', onReady)
  window.addEventListener('message', onMessage)

  const current = getGeminiWebBridgeState()
  onChange(current)
  if (!current.available) {
    window.postMessage(
      { source: GALLERY_BRIDGE_SOURCE, type: 'GEMINI_BRIDGE_PING' },
      window.location.origin
    )
  }

  return () => {
    window.removeEventListener('gemini-web-bridge-ready', onReady)
    window.removeEventListener('message', onMessage)
  }
}

const mapBridgeStage = (stage?: string): GenerationProgress['stage'] => {
  switch (stage) {
    case 'opening_gemini':
      return 'check'
    case 'attaching_images':
      return 'upload'
    case 'submitting':
      return 'queue'
    case 'downloading_image':
      return 'download'
    default:
      return 'running'
  }
}

export async function generateWithGeminiWebBridge(params: {
  prompt: string
  images: GeminiWebBridgeImage[]
  aspectRatio?: string
  onProgress?: (p: GenerationProgress) => void
  signal?: AbortSignal
  timeoutMs?: number
}): Promise<{ imageUrl: string; modelUsed: string; providerUsed: 'gemini' }> {
  const { prompt, images, aspectRatio, onProgress, signal, timeoutMs = 200_000 } = params
  if (typeof window === 'undefined') {
    throw new Error(t('Gemini 网页版插件模式仅支持在浏览器环境中调用'))
  }

  signal?.throwIfAborted()

  const probe = await probeGeminiWebBridge(1500)
  if (!probe.available) {
    throw new Error(
      t('未检测到 Gemini Web Bridge 浏览器插件。请先在 Chrome / Edge 的扩展管理页加载项目根目录下的 gemini_web_extension 文件夹，然后刷新本页面。')
    )
  }

  signal?.throwIfAborted()

  const requestId = `gwb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  onProgress?.({ stage: 'check', message: t('正在唤醒 Gemini 网页版插件…') })

  return new Promise((resolve, reject) => {
    let settled = false

    const cleanup = () => {
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      signal?.removeEventListener('abort', onAbort)
    }

    const settleResolve = (val: { imageUrl: string; modelUsed: string; providerUsed: 'gemini' }) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(val)
    }

    const settleReject = (err: unknown) => {
      if (settled) return
      settled = true
      cleanup()
      reject(err instanceof Error ? err : new Error(String(err)))
    }

    const onAbort = () => {
      window.postMessage(
        { source: GALLERY_BRIDGE_SOURCE, type: 'GEMINI_BRIDGE_CANCEL', requestId },
        window.location.origin
      )
      settleReject(new DOMException(t('已取消 Gemini 网页版生成'), 'AbortError'))
    }

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window) return
      const data = event.data
      if (!data || data.source !== GEMINI_WEB_BRIDGE_SOURCE || data.requestId !== requestId) return

      if (data.type === 'GEMINI_BRIDGE_PROGRESS') {
        onProgress?.({
          stage: mapBridgeStage(data.stage),
          message: data.detail || t('正在通过网页版 Gemini 生成…'),
        })
        return
      }

      if (data.type === 'GEMINI_BRIDGE_RESULT') {
        if (data.ok && typeof data.imageDataUrl === 'string' && data.imageDataUrl) {
          settleResolve({
            imageUrl: data.imageDataUrl,
            modelUsed: GEMINI_WEB_MODEL_LABEL,
            providerUsed: 'gemini',
          })
        } else {
          settleReject(new Error(data.error || t('Gemini 网页版未返回图片')))
        }
      }
    }

    const timer = setTimeout(() => {
      window.postMessage(
        { source: GALLERY_BRIDGE_SOURCE, type: 'GEMINI_BRIDGE_CANCEL', requestId },
        window.location.origin
      )
      settleReject(new Error(t('等待 Gemini 网页版回传超时，请检查 Gemini 标签页状态后重试')))
    }, timeoutMs)

    window.addEventListener('message', onMessage)
    signal?.addEventListener('abort', onAbort, { once: true })

    window.postMessage(
      {
        source: GALLERY_BRIDGE_SOURCE,
        type: 'GEMINI_BRIDGE_GENERATE',
        requestId,
        payload: {
          prompt,
          images,
          aspectRatio,
          timeoutMs: Math.max(30_000, timeoutMs - 15_000),
        },
      },
      window.location.origin
    )
  })
}
