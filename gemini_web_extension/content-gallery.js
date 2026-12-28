(() => {
  const BRIDGE_VERSION = '1.0.0'
  const GALLERY_SOURCE = 'ai-pose-gallery'
  const BRIDGE_SOURCE = 'gemini-web-bridge'

  document.documentElement.dataset.geminiWebBridgeVersion = BRIDGE_VERSION
  window.dispatchEvent(
    new CustomEvent('gemini-web-bridge-ready', { detail: { version: BRIDGE_VERSION } })
  )

  /** @type {Map<string, chrome.runtime.Port>} */
  const activePorts = new Map()

  const postToPage = (message) => {
    window.postMessage({ source: BRIDGE_SOURCE, ...message }, window.location.origin)
  }

  const rememberStudioOrigin = () => {
    try {
      chrome.storage.local.set({ lastStudioUrl: `${window.location.origin}/studio` })
    } catch {
      // ignore storage errors
    }
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window) return
    const data = event.data
    if (!data || data.source !== GALLERY_SOURCE) return

    if (data.type === 'GEMINI_BRIDGE_PING') {
      rememberStudioOrigin()
      postToPage({ type: 'GEMINI_BRIDGE_PONG', version: BRIDGE_VERSION })
      return
    }

    if (data.type === 'GEMINI_BRIDGE_CANCEL' && data.requestId) {
      const port = activePorts.get(data.requestId)
      if (port) {
        try {
          port.postMessage({ type: 'CANCEL_GENERATE', requestId: data.requestId })
          port.disconnect()
        } catch {
          // ignore disconnect errors
        }
        activePorts.delete(data.requestId)
      }
      return
    }

    if (data.type === 'GEMINI_BRIDGE_GENERATE' && data.requestId) {
      rememberStudioOrigin()
      const requestId = data.requestId
      let settled = false
      let port
      try {
        // 使用长连接 Port 防止 MV3 Service Worker 在生图等待期间休眠
        port = chrome.runtime.connect({ name: 'gemini-generate' })
      } catch (err) {
        postToPage({
          type: 'GEMINI_BRIDGE_RESULT',
          requestId,
          ok: false,
          error:
            err instanceof Error
              ? `插件连接失败：${err.message}（请刷新页面后重试）`
              : '插件连接失败，请刷新页面后重试',
        })
        return
      }

      activePorts.set(requestId, port)

      port.onMessage.addListener((msg) => {
        if (!msg || msg.requestId !== requestId) return
        if (msg.type === 'PROGRESS') {
          postToPage({
            type: 'GEMINI_BRIDGE_PROGRESS',
            requestId,
            stage: msg.stage,
            detail: msg.detail,
          })
          return
        }
        if (msg.type === 'RESULT') {
          settled = true
          activePorts.delete(requestId)
          postToPage({
            type: 'GEMINI_BRIDGE_RESULT',
            requestId,
            ok: Boolean(msg.ok),
            imageDataUrl: msg.imageDataUrl,
            error: msg.error,
          })
          try {
            port.disconnect()
          } catch {
            // ignore
          }
        }
      })

      port.onDisconnect.addListener(() => {
        activePorts.delete(requestId)
        if (!settled) {
          const lastErr = chrome.runtime.lastError?.message
          postToPage({
            type: 'GEMINI_BRIDGE_RESULT',
            requestId,
            ok: false,
            error: lastErr
              ? `插件后台连接已断开：${lastErr}`
              : '插件后台连接已断开，请确认 Gemini 标签页未被关闭后重试',
          })
        }
      })

      port.postMessage({
        type: 'START_GENERATE',
        requestId,
        payload: data.payload || {},
      })
    }
  })
})()
