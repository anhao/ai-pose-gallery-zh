const DEFAULT_STUDIO_URL = 'https://ai-pose-gallery.anhao.app/studio'
const DEFAULT_SETTINGS = {
  runInBackground: true,
  autoReturnToGallery: true,
  studioUrl: '',
  lastStudioUrl: '',
}
const GEMINI_URL = 'https://gemini.google.com/app'
const BUILTIN_HOSTS = new Set([
  'ai-pose-gallery.anhao.app',
  'localhost',
  '127.0.0.1',
  'gemini.google.com',
])
const BUILTIN_ORIGIN_PATTERNS = new Set([
  'https://gemini.google.com/*',
  'https://*.googleusercontent.com/*',
  'https://ai-pose-gallery.anhao.app/*',
  'http://localhost/*',
  'http://127.0.0.1/*',
])

const runInBackgroundCheckbox = document.getElementById('runInBackground')
const autoReturnRow = document.getElementById('autoReturnRow')
const checkbox = document.getElementById('autoReturn')
const studioUrlInput = document.getElementById('studioUrl')
const authBox = document.getElementById('authBox')
const grantRow = document.getElementById('grantRow')
const authOrigin = document.getElementById('authOrigin')
const grantBtn = document.getElementById('grantBtn')
const authList = document.getElementById('authList')
const openStudioBtn = document.getElementById('openStudio')
const openGeminiBtn = document.getElementById('openGemini')

let lastStudioUrl = ''
let authorizedOrigin = ''
let currentTabId = null
let currentOriginPattern = ''

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

const isBuiltinPattern = (pattern) => {
  if (!pattern || BUILTIN_ORIGIN_PATTERNS.has(pattern)) return true
  return pattern.startsWith('http://localhost:') || pattern.startsWith('http://127.0.0.1:')
}

const resolveStudioUrl = () => {
  const custom = studioUrlInput.value.trim()
  if (custom && isValidHttpUrl(custom)) return custom
  if (authorizedOrigin && isValidHttpUrl(authorizedOrigin)) return `${authorizedOrigin}/studio`
  if (lastStudioUrl && isValidHttpUrl(lastStudioUrl)) return lastStudioUrl
  return DEFAULT_STUDIO_URL
}

async function getCustomOrigins() {
  try {
    const perms = await chrome.permissions.getAll()
    return (perms?.origins || []).filter((o) => !isBuiltinPattern(o))
  } catch {
    return []
  }
}

async function renderAuthSection() {
  const customOrigins = await getCustomOrigins()
  authorizedOrigin = customOrigins[0] ? customOrigins[0].replace(/\/\*$/, '') : ''

  let targetOrigin = ''
  let targetHost = ''
  let targetBuiltin = false

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (tab?.id && tab.url && isValidHttpUrl(tab.url)) {
      const parsed = new URL(tab.url)
      if (parsed.hostname !== 'gemini.google.com') {
        currentTabId = tab.id
        targetOrigin = parsed.origin
        targetHost = parsed.host
        targetBuiltin = BUILTIN_HOSTS.has(parsed.hostname)
      }
    }
  } catch {
    // ignore query failures
  }

  const needsGrant = Boolean(
    targetOrigin && !targetBuiltin && !customOrigins.includes(`${targetOrigin}/*`)
  )

  if (!needsGrant && customOrigins.length === 0) {
    currentOriginPattern = ''
    authBox.hidden = true
    return
  }

  authBox.hidden = false
  if (needsGrant) {
    currentOriginPattern = `${targetOrigin}/*`
    authOrigin.textContent = targetHost
    authOrigin.title = targetOrigin
    grantRow.hidden = false
  } else {
    currentOriginPattern = ''
    grantRow.hidden = true
  }

  authList.innerHTML = ''
  authList.hidden = customOrigins.length === 0
  for (const pattern of customOrigins) {
    const origin = pattern.replace(/\/\*$/, '')
    const row = document.createElement('div')
    row.className = 'auth-item'
    const label = document.createElement('span')
    label.textContent = origin
    label.title = origin
    const removeBtn = document.createElement('button')
    removeBtn.type = 'button'
    removeBtn.className = 'link-btn'
    removeBtn.textContent = '移除'
    removeBtn.addEventListener('click', async () => {
      await chrome.permissions.remove({ origins: [pattern] })
      if (lastStudioUrl && lastStudioUrl.startsWith(origin)) {
        lastStudioUrl = ''
        chrome.storage.local.set({ lastStudioUrl: '' })
      }
      await chrome.runtime.sendMessage({ type: 'SYNC_CUSTOM_ORIGINS' })
      await renderAuthSection()
    })
    row.appendChild(label)
    row.appendChild(removeBtn)
    authList.appendChild(row)
  }
}

grantBtn.addEventListener('click', async () => {
  if (!currentOriginPattern) return
  // 必须同步在点击回调中发起 request，避免异步 await 丢失用户手势
  const granted = await chrome.permissions.request({ origins: [currentOriginPattern] })
  if (!granted) return

  // 同时仅保留 1 个自定义授权站点，授权新站点后自动移除旧站点
  const all = await getCustomOrigins()
  const toRemove = all.filter((o) => o !== currentOriginPattern)
  if (toRemove.length > 0) {
    await chrome.permissions.remove({ origins: toRemove })
  }

  const nextOrigin = currentOriginPattern.replace(/\/\*$/, '')
  lastStudioUrl = `${nextOrigin}/studio`
  chrome.storage.local.set({ lastStudioUrl })

  await chrome.runtime.sendMessage({
    type: 'SYNC_CUSTOM_ORIGINS',
    tabId: currentTabId,
  })
  await renderAuthSection()
})

const syncAutoReturnState = () => {
  const silent = runInBackgroundCheckbox.checked
  checkbox.disabled = silent
  autoReturnRow.classList.toggle('disabled', silent)
}

chrome.storage.local.get(DEFAULT_SETTINGS, (res) => {
  runInBackgroundCheckbox.checked = res.runInBackground !== false
  checkbox.checked = Boolean(res.autoReturnToGallery)
  syncAutoReturnState()
  lastStudioUrl = typeof res.lastStudioUrl === 'string' ? res.lastStudioUrl : ''
  const custom = typeof res.studioUrl === 'string' ? res.studioUrl.trim() : ''
  studioUrlInput.value = custom
})

void renderAuthSection()

runInBackgroundCheckbox.addEventListener('change', () => {
  syncAutoReturnState()
  chrome.storage.local.set({ runInBackground: runInBackgroundCheckbox.checked })
})

checkbox.addEventListener('change', () => {
  chrome.storage.local.set({ autoReturnToGallery: checkbox.checked })
})

studioUrlInput.addEventListener('change', () => {
  const val = studioUrlInput.value.trim()
  if (!val) {
    chrome.storage.local.set({ studioUrl: '' })
    return
  }
  if (isValidHttpUrl(val)) {
    chrome.storage.local.set({ studioUrl: val })
  }
})

openStudioBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: resolveStudioUrl() })
})

openGeminiBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: GEMINI_URL })
})
