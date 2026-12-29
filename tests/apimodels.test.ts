import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleProxy } from '../functions/api/proxy'
import { DEFAULT_API_CONFIG, mergeStoredConfig, shouldEnableProxyByDefault } from '../src/store/studioConfig'
import { PROVIDER_META } from '../src/services/aiShared'

test('APIMODELS provider config defaults and proxy auto-enable', () => {
  assert.equal(PROVIDER_META.apimodels.defaultBaseUrl, 'https://api.apimodels.app/v1')
  assert.equal(shouldEnableProxyByDefault('apimodels'), true)
  const merged = mergeStoredConfig({ activeProvider: 'apimodels', providers: { apimodels: { apiKey: 'sk-test' } } })
  assert.equal(merged.activeProvider, 'apimodels')
  assert.equal(merged.providers.apimodels.apiKey, 'sk-test')
  assert.equal(merged.providers.apimodels.model, DEFAULT_API_CONFIG.providers.apimodels.model)
  assert.equal(merged.apimodelsParams.aspectRatio, '3:4')
  assert.equal(merged.apimodelsParams.resolution, '2K')
})

test('proxy allows APIMODELS origins and rejects lookalike domains', async () => {
  const originalFetch = globalThis.fetch
  const seen: string[] = []
  globalThis.fetch = (async (input: string | URL | Request) => {
    seen.push(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url)
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch

  try {
    for (const url of [
      'https://api.apimodels.app/v1/images/generations',
      'https://apimodels.app/v1/images/generations',
      'https://cn.apimodels.app/v1/images/generations',
    ]) {
      const res = await handleProxy({
        request: new Request('http://local/api/proxy', {
          method: 'POST',
          headers: { 'x-target-url': url, 'content-type': 'application/json' },
          body: JSON.stringify({ model: 'doubao-seedream-5-5', prompt: 'test' }),
        }),
      })
      assert.equal(res.status, 200)
    }
    assert.equal(seen.length, 3)

    const blocked = await handleProxy({
      request: new Request('http://local/api/proxy', {
        method: 'POST',
        headers: { 'x-target-url': 'https://api.apimodels.app.attacker.test/v1/images/generations' },
        body: '{}',
      }),
    })
    assert.equal(blocked.status, 403)
  } finally {
    globalThis.fetch = originalFetch
  }
})
