import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GalleryRepository } from '../functions/mcp/galleryStore.ts'
import { handleMcpRequest } from '../functions/mcp/server.ts'

const ORIGIN = 'https://ai-pose-gallery.anhao.app'
const MAX_MCP_BODY_BYTES = 256 * 1024
const repo = new GalleryRepository({ async loadJson() { return [] } })

function postMcp(body, headers = {}) {
  return handleMcpRequest({
    request: new Request(`${ORIGIN}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body,
      ...(body instanceof ReadableStream ? { duplex: 'half' } : {}),
    }),
    repo,
    publicOrigin: ORIGIN,
  })
}

test('rejects multi-byte UTF-8 bodies over 256 KiB even when UTF-16 length is smaller', async () => {
  const payload = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { pad: '中'.repeat(100_000) } })
  assert.ok(payload.length < MAX_MCP_BODY_BYTES)
  assert.ok(Buffer.byteLength(payload, 'utf8') > MAX_MCP_BODY_BYTES)

  const res = await postMcp(payload)
  assert.equal(res.status, 413)
  const json = await res.json()
  assert.equal(json.error.code, -32600)
})

test('cancels chunked ReadableStream once received bytes exceed 256 KiB', async () => {
  let pulledBytes = 0
  let cancelled = false
  const chunk = new Uint8Array(64 * 1024).fill(97)
  const stream = new ReadableStream({
    pull(controller) {
      pulledBytes += chunk.byteLength
      controller.enqueue(chunk)
      if (pulledBytes >= 1024 * 1024) controller.close()
    },
    cancel() {
      cancelled = true
    },
  })

  const res = await postMcp(stream)
  assert.equal(res.status, 413)
  assert.equal(cancelled, true)
  assert.ok(pulledBytes < 1024 * 1024, `expected early cancel, pulled ${pulledBytes} bytes`)
})

test('enforces byte limit when Content-Length underreports actual bytes', async () => {
  let pulledBytes = 0
  let cancelled = false
  const chunk = new Uint8Array(64 * 1024).fill(97)
  const stream = new ReadableStream({
    pull(controller) {
      pulledBytes += chunk.byteLength
      controller.enqueue(chunk)
      if (pulledBytes >= 1024 * 1024) controller.close()
    },
    cancel() {
      cancelled = true
    },
  })
  const res = await postMcp(stream, { 'Content-Length': '10' })
  assert.equal(res.status, 413)
  assert.equal(cancelled, true)
  assert.ok(pulledBytes < 1024 * 1024, `expected early cancel, pulled ${pulledBytes} bytes`)
})

test('accepts multi-byte UTF-8 body split across chunks at exact 256 KiB byte limit', async () => {
  const prefix = '{"jsonrpc":"2.0","id":3,"method":"ping","params":{"pad":"'
  const suffix = '"}}'
  const padBytes = MAX_MCP_BODY_BYTES - prefix.length - suffix.length - 1
  const pad = '中'.repeat(Math.floor(padBytes / 3)) + 'a'.repeat(padBytes % 3 + 1)
  const bytes = new TextEncoder().encode(prefix + pad + suffix)
  assert.equal(bytes.byteLength, MAX_MCP_BODY_BYTES)

  const splitAt = prefix.length + 1 // split inside the first 3-byte UTF-8 character
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, splitAt))
      controller.enqueue(bytes.subarray(splitAt))
      controller.close()
    },
  })

  const res = await postMcp(stream)
  assert.equal(res.status, 200)
  const json = await res.json()
  assert.equal(json.id, 3)
  assert.deepEqual(json.result, {})
})

test('returns 400 parse error for empty POST body', async () => {
  const res = await postMcp(null)
  assert.equal(res.status, 400)
  const json = await res.json()
  assert.equal(json.error.code, -32700)
})
