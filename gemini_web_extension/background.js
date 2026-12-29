const GEMINI_APP_URL = 'https://gemini.google.com/app'
const BRIDGE_TAB_KEY = 'geminiBridgeTabId'
const CUSTOM_SCRIPT_ID = 'gallery-custom-origins'
const DEFAULT_SETTINGS = { autoReturnToGallery: true, runInBackground: true }
const BUILTIN_ORIGIN_PATTERNS = new Set([
  'https://gemini.google.com/*',
  'https://*.googleusercontent.com/*',
  'https://ai-pose-gallery.anhao.app/*',
  'http://localhost/*',
  'http://127.0.0.1/*',
])

/** @type {Map<string, { port: chrome.runtime.Port, galleryTabId?: number, geminiTabId?: number, cancelled: boolean }>} */
const activeJobs = new Map()

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function isBuiltinOriginPattern(pattern) {
  if (!pattern || BUILTIN_ORIGIN_PATTERNS.has(pattern)) return true
  return (
    pattern.startsWith('http://localhost:') ||
    pattern.startsWith('http://127.0.0.1:')
  )
}

async function getCustomAuthorizedOrigins() {
  try {
    const perms = await chrome.permissions.getAll()
    const origins = Array.isArray(perms?.origins) ? perms.origins : []
    return origins.filter((o) => !isBuiltinOriginPattern(o))
  } catch {
    return []
  }
}

async function syncCustomOriginScripts() {
  if (!chrome.scripting?.registerContentScripts) return []
  const customOrigins = await getCustomAuthorizedOrigins()
  try {
    await chrome.scripting.unregisterContentScripts({ ids: [CUSTOM_SCRIPT_ID] })
  } catch {
    // not registered yet
  }
  if (customOrigins.length > 0) {
    try {
      await chrome.scripting.registerContentScripts([
        {
          id: CUSTOM_SCRIPT_ID,
          js: ['content-gallery.js'],
          matches: customOrigins,
          runAt: 'document_idle',
          persistAcrossSessions: true,
        },
      ])
    } catch {
      // ignore invalid or duplicate registration errors
    }
  }
  return customOrigins
}

function originMatchesPattern(urlStr, pattern) {
  try {
    const url = new URL(urlStr)
    const base = pattern.replace(/\/\*$/, '')
    return url.origin === new URL(base).origin
  } catch {
    return false
  }
}

async function injectBridgeIntoTab(tabId, customOrigins) {
  try {
    const tab = await chrome.tabs.get(tabId)
    if (!tab?.url) return
    const matched = customOrigins.some((pattern) => originMatchesPattern(tab.url, pattern))
    if (!matched) return
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content-gallery.js'],
    })
  } catch {
    // tab may not allow scripting or was closed
  }
}

chrome.runtime.onInstalled?.addListener(() => {
  void syncCustomOriginScripts()
})
chrome.runtime.onStartup?.addListener(() => {
  void syncCustomOriginScripts()
})
chrome.permissions.onAdded?.addListener(() => {
  void syncCustomOriginScripts()
})
chrome.permissions.onRemoved?.addListener(() => {
  void syncCustomOriginScripts()
})

async function getSettings() {
  try {
    const res = await chrome.storage.local.get(DEFAULT_SETTINGS)
    return { ...DEFAULT_SETTINGS, ...res }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

async function preventTabDiscard(tabId) {
  try {
    await chrome.tabs.update(tabId, { autoDiscardable: false })
  } catch {
    // ignore if unsupported
  }
}

async function getOrCreateGeminiTab(runInBackground = true) {
  const active = !runInBackground
  try {
    const stored = await chrome.storage.session.get(BRIDGE_TAB_KEY)
    const tabId = stored?.[BRIDGE_TAB_KEY]
    if (typeof tabId === 'number') {
      try {
        const existing = await chrome.tabs.get(tabId)
        if (existing?.id) {
          // 导航到新对话页面，避免上一轮生成图片干扰检测
          await chrome.tabs.update(existing.id, { url: GEMINI_APP_URL, active })
          void preventTabDiscard(existing.id)
          return existing.id
        }
      } catch {
        // tab was closed
      }
    }
  } catch {
    // session storage unavailable fallback
  }

  const created = await chrome.tabs.create({ url: GEMINI_APP_URL, active })
  if (typeof created.id === 'number') {
    void preventTabDiscard(created.id)
    try {
      await chrome.storage.session.set({ [BRIDGE_TAB_KEY]: created.id })
    } catch {
      // ignore
    }
  }
  return created.id
}

function waitForTabComplete(tabId, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    let done = false
    const timer = setTimeout(() => {
      if (done) return
      done = true
      chrome.tabs.onUpdated.removeListener(onUpdated)
      reject(new Error('打开 gemini.google.com 超时，请检查网络连接'))
    }, timeoutMs)

    const onUpdated = (updatedId, info) => {
      if (updatedId !== tabId || info.status !== 'complete' || done) return
      done = true
      clearTimeout(timer)
      chrome.tabs.onUpdated.removeListener(onUpdated)
      resolve()
    }

    chrome.tabs.onUpdated.addListener(onUpdated)
    chrome.tabs
      .get(tabId)
      .then((tab) => {
        if (tab?.status === 'complete' && !done) {
          done = true
          clearTimeout(timer)
          chrome.tabs.onUpdated.removeListener(onUpdated)
          resolve()
        }
      })
      .catch(() => {})
  })
}

async function waitForGeminiContentScript(tabId, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const resp = await chrome.tabs.sendMessage(tabId, { type: 'GEMINI_PING' })
      if (resp?.ready) return
    } catch {
      // content script not ready yet
    }
    await sleep(400)
  }
  throw new Error('未能连接到 gemini.google.com 页面脚本，请确认已登录并刷新 Gemini 页面')
}

function arrayBufferToDataUrl(buffer, mimeType) {
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode.apply(null, sub)
  }
  return `data:${mimeType || 'image/png'};base64,${btoa(binary)}`
}

function toHighResGoogleUrl(url) {
  if (!url || !url.includes('googleusercontent.com')) return null
  if (/=[sw]\d+[^/?#]*$/.test(url)) {
    return url.replace(/=[sw]\d+[^/?#]*$/, '=s0')
  }
  return null
}

async function fetchImageAsDataUrl(imageUrl, fallbackDataUrl) {
  if (imageUrl && imageUrl.startsWith('data:image/')) {
    return imageUrl
  }

  const candidates = []
  const hiRes = toHighResGoogleUrl(imageUrl)
  if (hiRes && hiRes !== imageUrl) candidates.push(hiRes)
  if (imageUrl && /^https?:\/\//.test(imageUrl)) candidates.push(imageUrl)

  for (const url of candidates) {
    try {
      const res = await fetch(url, { credentials: 'include' })
      if (!res.ok) continue
      const contentType = res.headers.get('content-type') || 'image/png'
      if (!contentType.startsWith('image/')) continue
      const buf = await res.arrayBuffer()
      if (buf.byteLength < 1024) continue
      return arrayBufferToDataUrl(buf, contentType.split(';')[0].trim())
    } catch {
      // try next candidate
    }
  }

  if (fallbackDataUrl && fallbackDataUrl.startsWith('data:image/')) {
    return fallbackDataUrl
  }

  throw new Error('已检测到 Gemini 生成图片，但拉取原图数据失败（请确认网络可访问 googleusercontent.com）')
}

function safePost(port, message) {
  try {
    port.postMessage(message)
  } catch {
    // gallery tab might be closed
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message) return false

  if (message.type === 'SYNC_CUSTOM_ORIGINS') {
    syncCustomOriginScripts()
      .then(async (customOrigins) => {
        if (typeof message.tabId === 'number') {
          await injectBridgeIntoTab(message.tabId, customOrigins)
        }
        sendResponse({ ok: true, origins: customOrigins })
      })
      .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }))
    return true
  }

  if (message.type === 'GEMINI_PROGRESS' && message.requestId) {
    const job = activeJobs.get(message.requestId)
    if (!job || job.cancelled) return false
    safePost(job.port, {
      type: 'PROGRESS',
      requestId: message.requestId,
      stage: message.stage || 'waiting_image',
      detail: message.detail || '',
    })
  }
  return false
})

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'gemini-generate') return

  let currentRequestId = null

  port.onDisconnect.addListener(() => {
    if (currentRequestId) {
      const job = activeJobs.get(currentRequestId)
      if (job) {
        job.cancelled = true
        if (typeof job.geminiTabId === 'number') {
          chrome.tabs
            .sendMessage(job.geminiTabId, { type: 'CANCEL_GEMINI_GENERATE', requestId: currentRequestId })
            .catch(() => {})
        }
        activeJobs.delete(currentRequestId)
      }
    }
  })

  port.onMessage.addListener(async (msg) => {
    if (!msg) return

    if (msg.type === 'CANCEL_GENERATE' && msg.requestId) {
      const job = activeJobs.get(msg.requestId)
      if (job) {
        job.cancelled = true
        if (typeof job.geminiTabId === 'number') {
          chrome.tabs
            .sendMessage(job.geminiTabId, { type: 'CANCEL_GEMINI_GENERATE', requestId: msg.requestId })
            .catch(() => {})
        }
        activeJobs.delete(msg.requestId)
      }
      return
    }

    if (msg.type !== 'START_GENERATE' || !msg.requestId) return

    const requestId = msg.requestId
    currentRequestId = requestId
    const galleryTabId = port.sender?.tab?.id
    const job = { port, galleryTabId, geminiTabId: undefined, cancelled: false }
    activeJobs.set(requestId, job)

    try {
      const settings = await getSettings()
      safePost(port, {
        type: 'PROGRESS',
        requestId,
        stage: 'opening_gemini',
        detail: settings.runInBackground
          ? '正在后台静默打开网页版 Gemini…'
          : '正在打开网页版 Gemini…',
      })

      const geminiTabId = await getOrCreateGeminiTab(settings.runInBackground)
      job.geminiTabId = geminiTabId
      if (job.cancelled) return

      await waitForTabComplete(geminiTabId, 30000)
      if (job.cancelled) return

      await waitForGeminiContentScript(geminiTabId, 20000)
      if (job.cancelled) return

      const genResult = await chrome.tabs.sendMessage(geminiTabId, {
        type: 'RUN_GEMINI_GENERATE',
        requestId,
        payload: msg.payload || {},
      })

      if (job.cancelled) return

      if (!genResult?.ok) {
        throw new Error(genResult?.error || 'Gemini 网页版未返回生成结果')
      }

      safePost(port, {
        type: 'PROGRESS',
        requestId,
        stage: 'downloading_image',
        detail: '正在拉取高清原图并回传工作台…',
      })

      const imageDataUrl = await fetchImageAsDataUrl(genResult.imageUrl, genResult.fallbackDataUrl)
      if (job.cancelled) return

      if (!settings.runInBackground && settings.autoReturnToGallery && typeof galleryTabId === 'number') {
        try {
          await chrome.tabs.update(galleryTabId, { active: true })
        } catch {
          // gallery tab might have been closed
        }
      }

      safePost(port, {
        type: 'RESULT',
        requestId,
        ok: true,
        imageDataUrl,
      })
    } catch (err) {
      if (!job.cancelled) {
        safePost(port, {
          type: 'RESULT',
          requestId,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        })
      }
    } finally {
      activeJobs.delete(requestId)
    }
  })
})
