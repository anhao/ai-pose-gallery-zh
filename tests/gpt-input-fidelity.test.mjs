import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null },
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
})
after(() => server.close())
const { generateCharacterImage } = await server.ssrLoadModule('/src/services/aiGenerator.ts')
const { DEFAULT_API_CONFIG, mergeStoredConfig } = await server.ssrLoadModule('/src/store/studioConfig.ts')
const { handleProxy } = await server.ssrLoadModule('/functions/api/proxy.ts')
const reference = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ioAAAAASUVORK5CYII='

async function captureRequest(model, endpointMode, inputFidelity = 'high', useProxy = false, customModel = '', baseUrl = 'https://api.openai.com/v1', provider = 'gpt') {
  const originalFetch = globalThis.fetch
  const requests = []
  globalThis.fetch = async (url, init) => {
    const payload = init.body instanceof FormData ? Object.fromEntries(init.body) : JSON.parse(init.body)
    requests.push({ url, headers: new Headers(init.headers), payload })
    return Response.json({ data: [{ b64_json: reference.split(',')[1] }] })
  }
  try {
    const result = await generateCharacterImage({
      recipe: { extraImages: [{ url: reference, name: 'reference' }] },
      prompt: 'Draw a blue circle.',
      config: {
        ...DEFAULT_API_CONFIG,
        activeProvider: provider, providers: { ...DEFAULT_API_CONFIG.providers, [provider]: { model, customModel, baseUrl, apiKey: 'test-key' } },
        imagePassMode: 'url', sendStitchedSheet: false, useProxy,
        [provider === 'linkmodel' ? 'linkmodelParams' : 'gptParams']: { endpointMode, inputFidelity, size: '1024x1024', quality: 'low', background: 'auto', outputFormat: 'png', moderation: 'auto' },
      },
    })
    assert.equal(result.imageUrl, reference)
    assert.equal(result.providerUsed, provider)
    assert.equal(requests.length, 1, 'must not retry a generation')
    return requests[0]
  } finally {
    globalThis.fetch = originalFetch
  }
}

const endpoints = ['images_edits_json', 'images_edits', 'responses']
for (const endpoint of endpoints) {
  for (const model of ['gpt-image-2', 'gpt-image-2-2026-04-21', 'gpt-image-2.5', 'gpt-image-2.5-sunburst', 'gpt-image-2.5-flare-2026-09-08', 'gpt-image-2.6-flare', 'gpt-image-2.6-sunburst', 'chatgpt-image-latest', 'custom-alias']) {
    test(`${endpoint}: ${model} omits input_fidelity even with saved high/low settings`, async () => {
      for (const setting of ['high', 'low']) {
        const { payload } = await captureRequest(model, endpoint, setting)
        const options = endpoint === 'responses' ? payload.tools[0] : payload
        assert.equal(Object.hasOwn(options, 'input_fidelity'), false)
        assert.equal(options.quality, 'low')
        assert.equal(options.output_format, 'png')
      }
    })
  }
  for (const model of ['gpt-image-1', 'gpt-image-1.5', 'gpt-image-1.5-2025-12-16']) {
    test(`${endpoint}: ${model} preserves supported high/low settings`, async () => {
      for (const setting of ['high', 'low']) {
        const { payload } = await captureRequest(model, endpoint, setting)
        assert.equal((endpoint === 'responses' ? payload.tools[0] : payload).input_fidelity, setting)
      }
    })
  }
  test(`${endpoint}: mini never receives unsupported high fidelity`, async () => {
    for (const setting of ['high', 'low']) {
      const { payload } = await captureRequest('gpt-image-1-mini', endpoint, setting)
      assert.equal((endpoint === 'responses' ? payload.tools[0] : payload).input_fidelity, setting === 'low' ? 'low' : undefined)
    }
  })
}

test('custom GPT model uses the resolved model ID through the proxy', async () => {
  const { url, payload, headers } = await captureRequest('custom', 'images_edits_json', 'high', true, 'gpt-image-2.5-sunburst')
  assert.equal(url, '/api/proxy')
  assert.equal(headers.get('x-target-url'), 'https://api.openai.com/v1/images/edits')
  assert.equal(payload.model, 'gpt-image-2.5-sunburst')
  assert.equal(Object.hasOwn(payload, 'input_fidelity'), false)
  assert.equal(payload.images.length, 1)
})

test('chat compatibility endpoint remains unchanged', async () => {
  const { url, payload } = await captureRequest('gpt-image-2.5-sunburst', 'chat')
  assert.equal(url, 'https://api.openai.com/v1/chat/completions')
  assert.equal(Object.hasOwn(payload, 'input_fidelity'), false)
  assert.deepEqual(payload.modalities, ['text', 'image'])
})


test('legacy config gains an independent LinkModel provider without changing OpenAI', () => {
  const previous = structuredClone(DEFAULT_API_CONFIG)
  delete previous.providers.linkmodel
  delete previous.linkmodelParams
  previous.providers.gpt.apiKey = 'existing-openai-key'
  previous.providers.gpt.model = 'custom'
  previous.providers.gpt.customModel = 'existing-model'
  previous.gptParams.endpointMode = 'responses'
  const config = mergeStoredConfig(previous)
  assert.equal(config.activeProvider, previous.activeProvider)
  assert.equal(config.providers.linkmodel.baseUrl, 'https://api.linkmodel.ai/openai/v1')
  assert.equal(config.providers.linkmodel.apiKey, '')
  assert.equal(config.providers.linkmodel.model, 'gpt-image-2')
  assert.equal(config.linkmodelParams.endpointMode, 'images_edits_json')
  assert.deepEqual(config.providers.gpt, previous.providers.gpt)
  assert.deepEqual(config.gptParams, previous.gptParams)
})

test('LinkModel and OpenAI credentials, models and advanced parameters persist independently', () => {
  const config = structuredClone(DEFAULT_API_CONFIG)
  config.activeProvider = 'linkmodel'
  config.providers.gpt.apiKey = 'openai-key'
  config.providers.linkmodel.apiKey = 'linkmodel-key'
  config.providers.linkmodel.model = 'custom'
  config.providers.linkmodel.customModel = 'custom-linkmodel-image'
  config.gptParams.quality = 'low'
  config.linkmodelParams.quality = 'high'
  config.gptParams.endpointMode = 'responses'
  config.linkmodelParams.endpointMode = 'images_edits_json'
  const restored = mergeStoredConfig(JSON.parse(JSON.stringify(config)))
  assert.deepEqual(restored, config)
  assert.notEqual(restored.providers.gpt.apiKey, restored.providers.linkmodel.apiKey)
  assert.notEqual(restored.gptParams, restored.linkmodelParams)
  restored.linkmodelParams.quality = 'medium'
  assert.equal(restored.gptParams.quality, 'low')
})

test('generation snapshots identify LinkModel and omit both services’ credentials', async () => {
  const { snapshotGeneration } = await server.ssrLoadModule('/src/lib/generationSnapshot.ts')
  const config = structuredClone(DEFAULT_API_CONFIG)
  config.activeProvider = 'linkmodel'
  config.providers.gpt.apiKey = 'secret-openai'
  config.providers.linkmodel.apiKey = 'secret-linkmodel'
  const snapshot = await snapshotGeneration({ extraImages: [] }, config, 'prompt')
  assert.equal(snapshot.settings.activeProvider, 'linkmodel')
  assert.equal(snapshot.models.linkmodel.model, 'gpt-image-2')
  assert.ok(!JSON.stringify(snapshot).includes('secret-'))
  assert.ok(!JSON.stringify(snapshot).includes('apiKey'))
})

for (const useProxy of [false, true]) {
  test(`LinkModel preserves the /openai/v1 prefix and Bearer auth (proxy=${useProxy})`, async () => {
    const { url, headers, payload } = await captureRequest('gpt-image-2', 'images_edits_json', 'high', useProxy, '', 'https://api.linkmodel.ai/openai/v1/', 'linkmodel')
    const endpoint = 'https://api.linkmodel.ai/openai/v1/images/edits'
    assert.equal(url, useProxy ? '/api/proxy' : endpoint)
    assert.equal(headers.get('authorization'), 'Bearer test-key')
    if (useProxy) assert.equal(headers.get('x-target-url'), endpoint)
    assert.equal(payload.model, 'gpt-image-2')
    assert.equal(payload.images.length, 1)
  })
}

test('LinkModel uses its own endpoint mode and custom model through the shared protocol', async () => {
  const { url, payload } = await captureRequest('custom', 'chat', 'high', false, 'linkmodel-custom-image', 'https://api.linkmodel.ai/openai/v1', 'linkmodel')
  assert.equal(url, 'https://api.linkmodel.ai/openai/v1/chat/completions')
  assert.equal(payload.model, 'linkmodel-custom-image')
})

test('proxy permits only the exact HTTPS LinkModel origin and forwards auth and body', async () => {
  const originalFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async (url, init) => {
    calls++
    assert.equal(url, 'https://api.linkmodel.ai/openai/v1/images/edits')
    assert.equal(init.headers.get('authorization'), 'Bearer test-key')
    assert.equal(await new Response(init.body).text(), 'test-payload')
    return Response.json({ data: [] })
  }
  const request = (url) => new Request('http://local/api/proxy', {
    method: 'POST', headers: { 'x-target-url': url, authorization: 'Bearer test-key', 'content-type': 'application/json' }, body: 'test-payload',
  })
  try {
    assert.equal((await handleProxy({ request: request('https://api.linkmodel.ai/openai/v1/images/edits') })).status, 200)
    for (const url of ['http://api.linkmodel.ai/openai/v1/images/edits', 'https://api.linkmodel.ai.attacker.test/v1', 'https://other.linkmodel.ai/v1', 'https://api.linkmodel.ai:444/v1', 'https://user:pass@api.linkmodel.ai/v1']) {
      assert.equal((await handleProxy({ request: request(url) })).status, 403)
    }
    assert.equal(calls, 1)
  } finally {
    globalThis.fetch = originalFetch
  }
})
