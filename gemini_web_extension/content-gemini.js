(() => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  /** @type {Set<string>} */
  const cancelledIds = new Set()

  const emitProgress = (requestId, stage, detail) => {
    try {
      chrome.runtime.sendMessage({
        type: 'GEMINI_PROGRESS',
        requestId,
        stage,
        detail,
      })
    } catch {
      // ignore if background not listening
    }
  }

  function findEditor() {
    const selectors = [
      'rich-textarea .ql-editor[role="textbox"][contenteditable="true"]',
      'rich-textarea .ql-editor[contenteditable="true"]',
      'input-area-v2 .ql-editor[contenteditable="true"]',
      'div.ql-editor[role="textbox"]',
      '[role="textbox"][contenteditable="true"]',
    ]
    let fallback = null
    for (const sel of selectors) {
      const el = document.querySelector(sel)
      if (!el) continue
      if (el.getBoundingClientRect().height > 0) return el
      if (!fallback) fallback = el
    }
    return fallback
  }

  function findImageFileInput() {
    const inputs = [...document.querySelectorAll('input[type="file"]')]
    // 优先匹配实测到的 image/*,video/* 多图上传控件
    const exact = inputs.find((el) => {
      const accept = (el.getAttribute('accept') || '').toLowerCase()
      return accept.includes('image/')
    })
    return exact || null
  }

  function findSendButton() {
    const selectors = [
      'button[aria-label*="发送" i]',
      'button[aria-label*="Send" i]',
      'button[aria-label*="Submit" i]',
      'button.send-button',
      'input-area-v2 button.submit',
    ]
    for (const sel of selectors) {
      const el = document.querySelector(sel)
      if (el) return el
    }
    return null
  }

  function isGenerating() {
    const stopSelectors = [
      'button[aria-label*="停止" i]',
      'button[aria-label*="Stop" i]',
      'button.stop-button',
    ]
    for (const sel of stopSelectors) {
      const el = document.querySelector(sel)
      if (!el) continue
      const style = window.getComputedStyle(el)
      if (style.display !== 'none' && style.visibility !== 'hidden') return true
    }
    return false
  }

  function isSignedOut() {
    const text = (document.body?.innerText || '').slice(0, 1000)
    if (document.querySelector('a[href*="accounts.google.com/ServiceLogin"]')) return true
    if (/\bSign in\b/.test(text) && !findEditor()) return true
    return false
  }

  function dataUrlToFile(dataUrl, name) {
    const [head, b64] = dataUrl.split(',')
    const mimeMatch = head.match(/:(.*?);/)
    const mime = mimeMatch ? mimeMatch[1] : 'image/png'
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i)
    }
    return new File([bytes], name || 'reference.png', { type: mime })
  }

  function countComposerThumbnails() {
    const inputArea = document.querySelector('input-area-v2, input-container, .input-area-container') || document
    return inputArea.querySelectorAll(
      'img[src^="blob:"], img[src^="data:image/"], uploader-file-preview, .file-preview-chip, [data-test-id*="file-preview"]'
    ).length
  }

  function waitForComposerUploads(expectedMin, timeoutMs = 15000) {
    return new Promise((resolve) => {
      const deadline = Date.now() + timeoutMs
      const check = () => {
        const count = countComposerThumbnails()
        const spinner = document.querySelector('input-area-v2 mat-spinner, input-area-v2 .loading-spinner, input-area-v2 [role="progressbar"]')
        if (count >= expectedMin && !spinner) {
          resolve(true)
          return
        }
        if (Date.now() >= deadline) {
          resolve(false)
          return
        }
        setTimeout(check, 250)
      }
      check()
    })
  }

  async function attachImages(editor, images, requestId) {
    if (!images || !images.length) return
    const files = images.map((img, i) => dataUrlToFile(img.dataUrl, img.name || `ref_${i + 1}.png`))
    const beforeCount = countComposerThumbnails()
    const fileInput = findImageFileInput()

    if (fileInput) {
      emitProgress(requestId, 'attaching_images', `正在上传 ${files.length} 张参考图…`)
      try {
        const dt = new DataTransfer()
        files.forEach((f) => dt.items.add(f))
        fileInput.files = dt.files
        fileInput.dispatchEvent(new Event('change', { bubbles: true }))
        const attached = await waitForComposerUploads(beforeCount + files.length, 15000)
        if (attached || countComposerThumbnails() > beforeCount) {
          await sleep(600)
          return
        }
      } catch {
        // fall through to paste fallback
      }
    }

    // 备选方案：模拟粘贴到 Quill 编辑器
    for (let i = 0; i < files.length; i++) {
      if (cancelledIds.has(requestId)) return
      emitProgress(requestId, 'attaching_images', `正在粘贴参考图 (${i + 1}/${files.length})…`)
      editor.focus()
      const dt = new DataTransfer()
      dt.items.add(files[i])
      const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      })
      editor.dispatchEvent(pasteEvent)
      await waitForComposerUploads(beforeCount + i + 1, 8000)
      await sleep(350)
    }
    await sleep(500)
  }

  async function fillPrompt(editor, rawPrompt, aspectRatio) {
    let text = String(rawPrompt || '').trim()
    if (!/直接生成|generate an? image|create an? image/i.test(text)) {
      const ratioHint = aspectRatio ? `（输出比例：${aspectRatio}）` : ''
      text = `${text}\n\n请直接生成一张图片${ratioHint}，不要只输出文字描述。`
    }

    let ok = false
    // 仅在前台获得焦点时使用 execCommand；后台标签页直接写入 Quill DOM 并派发输入事件
    if (document.hasFocus()) {
      editor.focus()
      const sel = window.getSelection()
      if (sel) {
        const range = document.createRange()
        range.selectNodeContents(editor)
        sel.removeAllRanges()
        sel.addRange(range)
      }
      try {
        ok = document.execCommand('insertText', false, text)
      } catch {
        ok = false
      }
    }

    if (!ok || !editor.innerText.trim()) {
      editor.classList.remove('ql-blank')
      editor.innerHTML = ''
      for (const line of text.split('\n')) {
        const p = document.createElement('p')
        if (line) p.textContent = line
        else p.appendChild(document.createElement('br'))
        editor.appendChild(p)
      }
      try {
        editor.dispatchEvent(
          new InputEvent('beforeinput', {
            bubbles: true,
            cancelable: true,
            inputType: 'insertText',
            data: text,
          })
        )
      } catch {
        // ignore if InputEvent constructor options unsupported
      }
      editor.dispatchEvent(
        new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text })
      )
      editor.dispatchEvent(new Event('change', { bubbles: true }))
    }
    await sleep(400)
  }

  function snapshotResponseImages() {
    const urls = new Set()
    document.querySelectorAll('img').forEach((img) => {
      if (img.currentSrc) urls.add(img.currentSrc)
      if (img.src) urls.add(img.src)
    })
    return urls
  }

  function isLikelyGeneratedImage(img, seenUrls, allowHiddenUnloaded = false) {
    const src = img.currentSrc || img.src || ''
    if (!src || seenUrls.has(src)) return false
    if (!/^(https?:|data:image\/|blob:)/.test(src)) return false
    if (/avatar|profile|favicon|emoji|gstatic\.com\/images\/branding/i.test(src)) return false
    // 排除输入区与用户消息里的参考图缩略图
    if (img.closest('input-area-v2, input-container, user-query, .user-query-container, side-navigation-content')) {
      return false
    }
    const inGenerated = Boolean(img.closest('generated-image, single-image'))
    const inModel =
      inGenerated ||
      Boolean(
        img.closest('model-response, message-content, .model-response-text, .response-container')
      )
    if (!inModel && !src.includes('googleusercontent.com')) return false

    // 后台标签页可能延迟解码懒加载图片，主动触发加载
    if (img.loading === 'lazy' || !img.complete || img.naturalWidth === 0) {
      img.loading = 'eager'
      if (typeof img.decode === 'function') img.decode().catch(() => {})
      if (allowHiddenUnloaded && document.hidden && (inGenerated || src.includes('googleusercontent.com'))) {
        return true
      }
      return false
    }

    return img.naturalWidth >= 256 && img.naturalHeight >= 256
  }

  function tryCaptureCanvasDataUrl(img) {
    try {
      const w = img.naturalWidth
      const h = img.naturalHeight
      if (!w || !h) return null
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) return null
      ctx.drawImage(img, 0, 0, w, h)
      return canvas.toDataURL('image/png')
    } catch {
      return null
    }
  }

  function getLatestModelText() {
    const nodes = document.querySelectorAll('model-response message-content, model-response .markdown, model-response')
    if (!nodes.length) return ''
    const last = nodes[nodes.length - 1]
    return (last.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 220)
  }

  async function waitForGeneratedImage(seenUrls, requestId, timeoutMs = 180000) {
    const startedAt = Date.now()
    let sawGenerating = false
    let finishedAt = 0
    let candidate = null
    let candidateSince = 0

    return new Promise((resolve, reject) => {
      let done = false

      const finish = (err, val) => {
        if (done) return
        done = true
        observer.disconnect()
        clearInterval(timer)
        if (err) reject(err)
        else resolve(val)
      }

      const scan = () => {
        if (done) return
        if (cancelledIds.has(requestId)) {
          finish(new Error('已取消生成'))
          return
        }
        if (Date.now() - startedAt > timeoutMs) {
          finish(new Error('等待 Gemini 网页版出图超时（180 秒），请查看 Gemini 页面状态后重试'))
          return
        }

        const generatingNow = isGenerating()
        if (generatingNow) {
          sawGenerating = true
          finishedAt = 0
        } else if (sawGenerating && !finishedAt) {
          finishedAt = Date.now()
        }

        const imgs = [...document.querySelectorAll('img')].filter((img) =>
          isLikelyGeneratedImage(img, seenUrls, document.hidden && !generatingNow)
        )
        if (imgs.length > 0) {
          const latest = imgs[imgs.length - 1]
          const src = latest.currentSrc || latest.src
          if (!candidate || candidate.src !== src) {
            candidate = { img: latest, src }
            candidateSince = Date.now()
            emitProgress(requestId, 'waiting_image', '检测到新生成图片，等待高清图稳定…')
          } else if (!generatingNow && Date.now() - candidateSince >= (document.hidden ? 2000 : 1500)) {
            finish(null, {
              imageUrl: candidate.src,
              fallbackDataUrl: tryCaptureCanvasDataUrl(candidate.img),
            })
            return
          } else if (Date.now() - candidateSince >= 6000) {
            finish(null, {
              imageUrl: candidate.src,
              fallbackDataUrl: tryCaptureCanvasDataUrl(candidate.img),
            })
            return
          }
          return
        }

        // 如果回复已结束且稳定超过 5 秒仍无图片，说明可能只返回了文字或被安全策略拦截
        if (sawGenerating && !generatingNow && finishedAt && Date.now() - finishedAt >= 5000) {
          const text = getLatestModelText()
          finish(
            new Error(
              text
                ? `Gemini 网页版未返回图片（可能只回复了文字或触发拦截）：${text}`
                : 'Gemini 网页版未返回图片，请查看 Gemini 页面提示后重试'
            )
          )
        }
      }

      const observer = new MutationObserver(() => scan())
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] })
      const timer = setInterval(scan, 1000)
      scan()
    })
  }

  async function runGenerate(requestId, payload) {
    cancelledIds.delete(requestId)
    emitProgress(requestId, 'opening_gemini', '正在检查 Gemini 网页版登录状态…')

    let editor = null
    const editorDeadline = Date.now() + 18000
    while (Date.now() < editorDeadline) {
      if (cancelledIds.has(requestId)) return { ok: false, error: '已取消生成' }
      editor = findEditor()
      if (editor) break
      if (isSignedOut()) {
        return { ok: false, error: '请先在当前浏览器登录 https://gemini.google.com 后重试' }
      }
      await sleep(400)
    }
    if (!editor) {
      return { ok: false, error: '未找到 Gemini 输入框，请确认已登录并可正常访问 https://gemini.google.com/app' }
    }

    const images = Array.isArray(payload.images) ? payload.images : []
    if (images.length > 0) {
      await attachImages(editor, images, requestId)
      if (cancelledIds.has(requestId)) return { ok: false, error: '已取消生成' }
    }

    emitProgress(requestId, 'submitting', '正在填入提示词并发送…')
    await fillPrompt(editor, payload.prompt, payload.aspectRatio)
    if (cancelledIds.has(requestId)) return { ok: false, error: '已取消生成' }

    const seenUrls = snapshotResponseImages()

    let sendBtn = null
    const sendDeadline = Date.now() + 8000
    while (Date.now() < sendDeadline) {
      const candidate = findSendButton()
      if (candidate && !candidate.disabled && candidate.getAttribute('aria-disabled') !== 'true') {
        sendBtn = candidate
        break
      }
      await sleep(250)
    }

    if (sendBtn) {
      sendBtn.click()
    } else {
      editor.focus()
      editor.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })
      )
    }

    emitProgress(requestId, 'waiting_image', '已提交至 Gemini 网页版，等待 Nano Banana 出图…')
    const result = await waitForGeneratedImage(seenUrls, requestId, payload.timeoutMs || 180000)
    return { ok: true, ...result }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message) return false

    if (message.type === 'GEMINI_PING') {
      sendResponse({ ready: true })
      return false
    }

    if (message.type === 'CANCEL_GEMINI_GENERATE' && message.requestId) {
      cancelledIds.add(message.requestId)
      sendResponse({ ok: true })
      return false
    }

    if (message.type === 'RUN_GEMINI_GENERATE' && message.requestId) {
      runGenerate(message.requestId, message.payload || {})
        .then((res) => sendResponse(res))
        .catch((err) =>
          sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) })
        )
        .finally(() => cancelledIds.delete(message.requestId))
      return true
    }

    return false
  })
})()
