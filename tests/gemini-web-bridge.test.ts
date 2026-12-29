import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  GALLERY_BRIDGE_SOURCE,
  GEMINI_WEB_BRIDGE_SOURCE,
  GEMINI_WEB_MODEL_LABEL,
  generateWithGeminiWebBridge,
  probeGeminiWebBridge,
} from '../src/services/geminiWebBridge'

interface MockEnv {
  posted: Array<{ data: any; origin: string }>
  restore: () => void
}

function setupMockWindow(options: {
  datasetVersion?: string
  onPost?: (data: any, dispatch: (reply: any) => void) => void
}): MockEnv {
  const prevWindow = (globalThis as any).window
  const prevDocument = (globalThis as any).document
  const listeners = new Map<string, Set<EventListener>>()
  const posted: Array<{ data: any; origin: string }> = []

  const dispatchMessage = (reply: any) => {
    const set = listeners.get('message')
    if (!set) return
    const event = { source: mockWindow, data: reply } as unknown as MessageEvent
    for (const fn of [...set]) fn(event)
  }

  const mockWindow = {
    location: { origin: 'https://example.workers.dev' },
    addEventListener(type: string, fn: EventListener) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(fn)
    },
    removeEventListener(type: string, fn: EventListener) {
      listeners.get(type)?.delete(fn)
    },
    dispatchEvent(event: Event) {
      const set = listeners.get(event.type)
      if (!set) return true
      for (const fn of [...set]) fn(event)
      return true
    },
    postMessage(data: any, origin: string) {
      posted.push({ data, origin })
      if (options.onPost) {
        queueMicrotask(() => options.onPost!(data, dispatchMessage))
      }
    },
  }

  const mockDocument = {
    documentElement: {
      dataset: options.datasetVersion
        ? { geminiWebBridgeVersion: options.datasetVersion }
        : {},
    },
  }

  ;(globalThis as any).window = mockWindow
  ;(globalThis as any).document = mockDocument

  return {
    posted,
    restore() {
      ;(globalThis as any).window = prevWindow
      ;(globalThis as any).document = prevDocument
    },
  }
}

test('probeGeminiWebBridge resolves available immediately when dataset marker exists', async () => {
  const env = setupMockWindow({ datasetVersion: '1.0.0' })
  try {
    const state = await probeGeminiWebBridge(200)
    assert.deepEqual(state, { available: true, version: '1.0.0' })
  } finally {
    env.restore()
  }
})

test('probeGeminiWebBridge responds to pong message', async () => {
  const env = setupMockWindow({
    onPost(data, dispatch) {
      if (data?.source === GALLERY_BRIDGE_SOURCE && data.type === 'GEMINI_BRIDGE_PING') {
        dispatch({ source: GEMINI_WEB_BRIDGE_SOURCE, type: 'GEMINI_BRIDGE_PONG', version: '1.0.0' })
      }
    },
  })
  try {
    const state = await probeGeminiWebBridge(500)
    assert.deepEqual(state, { available: true, version: '1.0.0' })
  } finally {
    env.restore()
  }
})

test('generateWithGeminiWebBridge throws clear guidance when extension is missing', async () => {
  const env = setupMockWindow({})
  try {
    await assert.rejects(
      () =>
        generateWithGeminiWebBridge({
          prompt: 'test',
          images: [],
          timeoutMs: 1000,
        }),
      /gemini_web_extension/
    )
  } finally {
    env.restore()
  }
})

test('generateWithGeminiWebBridge forwards progress and resolves returned image', async () => {
  const events: Array<{ stage: string; message: string }> = []
  const env = setupMockWindow({
    datasetVersion: '1.0.0',
    onPost(data, dispatch) {
      if (data?.source === GALLERY_BRIDGE_SOURCE && data.type === 'GEMINI_BRIDGE_GENERATE') {
        dispatch({
          source: GEMINI_WEB_BRIDGE_SOURCE,
          type: 'GEMINI_BRIDGE_PROGRESS',
          requestId: data.requestId,
          stage: 'attaching_images',
          detail: 'uploading 2 refs',
        })
        dispatch({
          source: GEMINI_WEB_BRIDGE_SOURCE,
          type: 'GEMINI_BRIDGE_RESULT',
          requestId: data.requestId,
          ok: true,
          imageDataUrl: 'data:image/png;base64,AAAA',
        })
      }
    },
  })
  try {
    const res = await generateWithGeminiWebBridge({
      prompt: 'draw character',
      images: [{ name: 'ref_1.png', dataUrl: 'data:image/png;base64,BBBB' }],
      aspectRatio: '3:4',
      onProgress: (p) => events.push({ stage: p.stage, message: p.message }),
    })
    assert.equal(res.providerUsed, 'gemini')
    assert.equal(res.modelUsed, GEMINI_WEB_MODEL_LABEL)
    assert.equal(res.imageUrl, 'data:image/png;base64,AAAA')
    assert.deepEqual(events, [
      { stage: 'check', message: '正在唤醒 Gemini 网页版插件…' },
      { stage: 'upload', message: 'uploading 2 refs' },
    ])
  } finally {
    env.restore()
  }
})

test('generateWithGeminiWebBridge sends cancel message on AbortSignal', async () => {
  const ctrl = new AbortController()
  const env = setupMockWindow({
    datasetVersion: '1.0.0',
    onPost(data) {
      if (data?.type === 'GEMINI_BRIDGE_GENERATE') {
        setTimeout(() => ctrl.abort(), 10)
      }
    },
  })
  try {
    await assert.rejects(
      () =>
        generateWithGeminiWebBridge({
          prompt: 'cancel me',
          images: [],
          signal: ctrl.signal,
        }),
      (err: unknown) => (err as Error)?.name === 'AbortError'
    )
    assert.ok(env.posted.some((p) => p.data?.type === 'GEMINI_BRIDGE_CANCEL'))
  } finally {
    env.restore()
  }
})
