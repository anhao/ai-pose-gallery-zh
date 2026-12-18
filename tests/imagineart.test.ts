import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_IMAGINEART_PARAMS, IMAGINEART_MODEL, IMAGINEART_TEXT_MODEL, generateWithImagineArt, imagineArtBaseUrl, imagineArtPayload, imagineArtSources, resumeImagineArtTask, ImagineArtRejectedError, ImagineArtTerminalError, ImagineArtUnknownError } from '../src/services/imagineart'
import { handleProxy } from '../functions/api/proxy'
import type { ApiConfig, RecipeState } from '../src/types/gallery'

const pngHeader = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
const nativeFetch = globalThis.fetch
const nativeReader = globalThis.FileReader
afterEach(() => { globalThis.fetch = nativeFetch; globalThis.FileReader = nativeReader })
const recipe = { portrait: { 原图: 'img/portrait/P-0001.webp' }, costume: { 预览图: 'img/costume/AUT-0001.webp', 原图: 'other-view' }, pose: { 原图: 'img/pose/pose-1.png' } } as RecipeState
const config = { providers: { imagineart: { baseUrl: 'https://api.imagine.art/v1', apiKey: 'test-secret', model: IMAGINEART_MODEL } }, imagineArtParams: DEFAULT_IMAGINEART_PARAMS, useProxy: true } as ApiConfig
const task = { provider: 'imagineart' as const, taskId: 'gen-1', model: IMAGINEART_MODEL, baseUrl: 'https://api.imagine.art/v1', submittedAt: 1, useProxy: true }
const json = (data: unknown, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers })
function reader() {
  globalThis.FileReader = class {
    result: string | null = null
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    readAsDataURL() { this.result = 'data:image/png;base64,AA=='; this.onload?.() }
  } as unknown as typeof FileReader
}

test('ordered references, catalog-only payload, and unsupported combinations rejected', () => {
  assert.deepEqual(imagineArtSources(recipe), ['img/portrait/P-0001.webp', 'img/costume/AUT-0001.webp', 'img/pose/pose-1.png'])
  const body = imagineArtPayload('three roles', DEFAULT_IMAGINEART_PARAMS, ['https://a.test/1.png', 'https://a.test/2.png'])
  assert.deepEqual(body, { model: IMAGINEART_MODEL, input: { prompt: 'three roles', aspect_ratio: '3:4', image_urls: ['https://a.test/1.png', 'https://a.test/2.png'] } })
  assert.throws(() => imagineArtSources({ ...recipe, extraImages: [{ id: 'x', name: 'extra', url: 'x' }] }), /三张/)
  assert.throws(() => imagineArtPayload('test', DEFAULT_IMAGINEART_PARAMS, []), /1–3/)
  assert.throws(() => imagineArtPayload('test', DEFAULT_IMAGINEART_PARAMS, ['https://a.test/1.png'], IMAGINEART_TEXT_MODEL), /不接受参考图/)
  assert.throws(() => imagineArtPayload('x'.repeat(2001), DEFAULT_IMAGINEART_PARAMS, ['https://a.test/1.png']), /2000/)
  assert.throws(() => imagineArtBaseUrl('https://attacker.test/v1'), /官方/)
  assert.throws(() => imagineArtPayload('a cat', { aspectRatio: 'auto' }, [], IMAGINEART_TEXT_MODEL), /自动比例/)
  const text = imagineArtPayload('a cat', { aspectRatio: '1:1' }, [], IMAGINEART_TEXT_MODEL)
  assert.equal(text.input.aspect_ratio, '1:1')
  assert.ok(!('image_urls' in text.input))
})

test('gallery references pass through as public URLs; submit, poll, download without key on the CDN', async () => {
  reader()
  const calls: string[] = []
  globalThis.fetch = (async (url, init) => {
    const target = new Headers(init?.headers).get('x-target-url')
    if (!target) {
      assert.equal(String(url), 'https://cdn.imagine.art/out.png?sig=1')
      assert.equal(new Headers(init?.headers).has('authorization'), false)
      calls.push('download')
      return new Response(pngHeader, { headers: { 'content-type': 'image/png' } })
    }
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer test-secret')
    if (target.endsWith('/image/generate')) {
      calls.push('submit')
      const payload = JSON.parse(String(init?.body))
      assert.equal(payload.model, IMAGINEART_MODEL)
      assert.deepEqual(payload.input.image_urls, [
        'https://ai-portrait-gallery.pages.dev/img/P-0001.png',
        'https://ai-costume-gallery.pages.dev/img/costume/AUT-0001.webp',
        'https://ai-pose-gallery.pages.dev/img/pose/pose-1.png',
      ])
      return json({ status: 'success', data: { id: 'gen-1', status: 'pending' } }, 202)
    }
    assert.ok(target.endsWith('/generations/gen-1/status'))
    calls.push('poll')
    return json({ status: 'success', data: { id: 'gen-1', status: 'completed', images: [{ url: 'https://cdn.imagine.art/out.png?sig=1' }] } })
  }) as typeof fetch
  const result = await generateWithImagineArt({ recipe, config, prompt: 'test', onSubmitting: async (prepared) => {
    calls.push('persist')
    assert.ok(!JSON.stringify(prepared).includes('test-secret'))
  } })
  assert.deepEqual(calls, ['persist', 'submit', 'poll', 'download'])
  assert.equal(result.providerUsed, 'imagineart')
  assert.equal(result.imageUrl, 'data:image/png;base64,AA==')
})

test('local uploads go through asset upload; signed PUT never receives the API key', async () => {
  reader()
  const local = { portrait: { 原图: 'data:image/png;base64,AA==' }, costume: null, pose: null } as RecipeState
  const calls: string[] = []
  globalThis.fetch = (async (url, init) => {
    if (String(url).startsWith('data:')) return new Response(pngHeader, { headers: { 'content-type': 'image/png' } })
    if (String(url) === 'https://storage.test/signed-put') {
      assert.equal(init?.method, 'PUT')
      assert.equal(new Headers(init?.headers).has('authorization'), false)
      calls.push('put')
      return new Response(null, { status: 200 })
    }
    const target = new Headers(init?.headers).get('x-target-url')!
    if (target.endsWith('/assets/files/uploads')) {
      calls.push('create-upload')
      assert.deepEqual(JSON.parse(String(init?.body)), { content_type: 'image/png', content_length: pngHeader.byteLength })
      return json({ status: 'success', data: { id: 'asset-1', upload_url: 'https://storage.test/signed-put' } })
    }
    if (target.endsWith('/assets/files/asset-1/status')) { calls.push('asset-status'); return json({ status: 'success', data: { id: 'asset-1', status: 'finished' } }) }
    if (target.endsWith('/image/generate')) {
      calls.push('submit')
      assert.deepEqual(JSON.parse(String(init?.body)).input.image_urls, ['https://asset.imagine.art/processed/asset-1'])
      return json({ status: 'success', data: { id: 'gen-2', status: 'pending' } }, 202)
    }
    if (target.endsWith('/generations/gen-2/status')) return json({ status: 'success', data: { id: 'gen-2', status: 'failed', error: 'nope' } })
    throw new Error(`unexpected ${target}`)
  }) as typeof fetch
  await assert.rejects(generateWithImagineArt({ recipe: local, config, prompt: 'test' }), ImagineArtTerminalError)
  assert.deepEqual(calls, ['create-upload', 'put', 'asset-status', 'submit'])
})

test('ambiguous submit is never retried; a 400 is a clean rejection', async () => {
  let creates = 0
  globalThis.fetch = (async () => { creates++; throw new TypeError('connection lost') }) as typeof fetch
  await assert.rejects(generateWithImagineArt({ recipe, config, prompt: 'test' }), ImagineArtUnknownError)
  assert.equal(creates, 1)
  globalThis.fetch = (async () => json({ status: 'error', code: 1100, message: 'unknown field' }, 400)) as typeof fetch
  await assert.rejects(generateWithImagineArt({ recipe, config, prompt: 'test' }), ImagineArtRejectedError)
})

test('resume only queries the original task and reports terminal failure', async () => {
  globalThis.fetch = (async (_url, init) => {
    assert.equal(init?.method, undefined)
    assert.ok(new Headers(init?.headers).get('x-target-url')!.endsWith('/generations/gen-1/status'))
    return json({ status: 'success', data: { id: 'gen-1', status: 'failed', error: 'upstream' } })
  }) as typeof fetch
  await assert.rejects(resumeImagineArtTask({ task, apiKey: 'key' }), ImagineArtTerminalError)
  await assert.rejects(resumeImagineArtTask({ task: { ...task, baseUrl: 'https://attacker.test/v1' }, apiKey: 'key' }), /官方/)
})

test('proxy allows the ImagineArt origin and denies lookalike hosts', async () => {
  let count = 0
  globalThis.fetch = (async () => { count++; return json({ ok: true }) }) as typeof fetch
  const request = (url: string) => new Request('http://local/api/proxy', { headers: { 'x-target-url': url } })
  assert.equal((await handleProxy({ request: request('https://api.imagine.art/v1/generations/gen-1/status') })).status, 200)
  assert.equal((await handleProxy({ request: request('https://api.imagine.art.attacker.test/v1') })).status, 403)
  assert.equal(count, 1)
})

test('legacy config migrates with ImagineArt defaults; snapshots omit credentials', async () => {
  const { mergeStoredConfig, DEFAULT_API_CONFIG, shouldEnableProxyByDefault } = await import('../src/store/studioConfig')
  const { snapshotGeneration } = await import('../src/lib/generationSnapshot')
  const { taskHistoryId } = await import('../src/lib/generationTask')
  const old = structuredClone(DEFAULT_API_CONFIG) as Partial<ApiConfig>
  delete (old.providers as Partial<ApiConfig['providers']>).imagineart
  delete old.imagineArtParams
  const cfg = mergeStoredConfig(old)
  assert.equal(cfg.providers.imagineart.model, IMAGINEART_MODEL)
  assert.equal(cfg.imagineArtParams.aspectRatio, '3:4')
  assert.equal(shouldEnableProxyByDefault('imagineart'), true)
  assert.equal(taskHistoryId(task), 'imagineart:https://api.imagine.art/v1:gen-1')
  const withKey = mergeStoredConfig({ providers: { imagineart: { apiKey: 'secret-imagine', model: IMAGINEART_TEXT_MODEL } } })
  const snapshot = await snapshotGeneration({ portrait: null, costume: null, pose: null }, withKey, 'original prompt')
  assert.equal(snapshot.models.imagineart.model, IMAGINEART_TEXT_MODEL)
  assert.ok(!JSON.stringify(snapshot).includes('secret-'))
})
