import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { test } from 'node:test'
import worker, { type Env } from '../worker'

const ROOT = resolve(import.meta.dirname, '..')
const PUBLIC_ORIGIN = 'https://ai-pose-gallery.anhao.app'

const MIME: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
}

function createDiskEnv(): Env {
  return {
    ASSETS: {
      async fetch(request: Request): Promise<Response> {
        const pathname = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '')
        const full = resolve(ROOT, pathname)
        if (!full.startsWith(ROOT + '/') || !existsSync(full)) {
          return new Response('Not Found', { status: 404 })
        }
        const bytes = readFileSync(full)
        return new Response(bytes, {
          status: 200,
          headers: { 'Content-Type': MIME[extname(full).toLowerCase()] || 'application/octet-stream' },
        })
      },
    },
  }
}

const sharedEnv = createDiskEnv()

async function rpc(
  body: unknown,
  opts?: { path?: string; headers?: Record<string, string>; env?: Env },
): Promise<{ status: number; headers: Headers; json: any }> {
  const path = opts?.path || '/mcp'
  const res = await worker.fetch(
    new Request(`${PUBLIC_ORIGIN}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...(opts?.headers || {}),
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    opts?.env || sharedEnv,
  )
  const text = await res.text()
  return {
    status: res.status,
    headers: res.headers,
    json: text ? JSON.parse(text) : null,
  }
}

async function callTool(name: string, args: Record<string, unknown> = {}) {
  const res = await rpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name, arguments: args },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.error, undefined)
  return res.json.result as {
    isError?: boolean
    content: Array<{ type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }>
  }
}

test('MCP Streamable HTTP methods: OPTIONS, GET discovery, GET SSE 405, DELETE, invalid JSON & oversized body', async () => {
  const optRes = await worker.fetch(new Request(`${PUBLIC_ORIGIN}/mcp`, { method: 'OPTIONS' }), sharedEnv)
  assert.equal(optRes.status, 204)
  assert.equal(optRes.headers.get('access-control-allow-origin'), '*')

  const delRes = await worker.fetch(new Request(`${PUBLIC_ORIGIN}/mcp`, { method: 'DELETE' }), sharedEnv)
  assert.equal(delRes.status, 204)

  const sseRes = await worker.fetch(
    new Request(`${PUBLIC_ORIGIN}/mcp`, { method: 'GET', headers: { Accept: 'text/event-stream' } }),
    sharedEnv,
  )
  assert.equal(sseRes.status, 405)
  assert.match(sseRes.headers.get('allow') || '', /POST/)

  const infoRes = await worker.fetch(
    new Request(`${PUBLIC_ORIGIN}/api/mcp`, { method: 'GET', headers: { Accept: 'application/json' } }),
    sharedEnv,
  )
  assert.equal(infoRes.status, 200)
  const info = (await infoRes.json()) as any
  assert.equal(info.name, 'ai-pose-gallery-mcp')
  assert.equal(info.endpoint, `${PUBLIC_ORIGIN}/mcp`)
  assert.equal(info.tools.length, 8)

  const badJson = await rpc('{broken json')
  assert.equal(badJson.status, 400)
  assert.equal(badJson.json.error.code, -32700)

  const huge = await rpc('a'.repeat(300 * 1024))
  assert.equal(huge.status, 413)
})

test('MCP handshake, protocol version negotiation, notifications, ping, batch, and tool/resource/prompt listing', async () => {
  const init = await rpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '0.1' } },
  })
  assert.equal(init.status, 200)
  assert.equal(init.json.result.protocolVersion, '2025-11-25')
  assert.equal(init.headers.get('mcp-protocol-version'), '2025-11-25')
  assert.equal(init.json.result.serverInfo.name, 'ai-pose-gallery-mcp')

  const notif = await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })
  assert.equal(notif.status, 202)
  assert.equal(notif.json, null)

  const batch = await rpc([
    { jsonrpc: '2.0', id: 'a', method: 'ping' },
    { jsonrpc: '2.0', id: 'b', method: 'tools/list' },
    { jsonrpc: '2.0', id: 'c', method: 'unknown/method' },
  ])
  assert.equal(batch.status, 200)
  assert.equal(batch.json.length, 3)
  assert.deepEqual(batch.json[0].result, {})
  assert.equal(batch.json[1].result.tools.length, 8)
  assert.equal(batch.json[1].result.tools[0].annotations.readOnlyHint, true)
  assert.equal(batch.json[2].error.code, -32601)
})

test('get_gallery_stats returns accurate counts across all 4 galleries', async () => {
  const result = await callTool('get_gallery_stats')
  assert.equal(result.isError, undefined)
  const data = JSON.parse((result.content[0] as { type: 'text'; text: string }).text)
  assert.equal(data.totals.characters, 1000)
  assert.equal(data.totals.poses_total, 2600)
  assert.equal(data.totals.poses_sfw, 2100)
  assert.equal(data.totals.costumes_total, 3224)
  assert.equal(data.totals.portraits, 1499)
  assert.equal(data.sfw_default, true)
  assert.ok(data.character_categories.length >= 13)
  assert.ok(data.totals.costumes_sfw < data.totals.costumes_total)
})

test('search_characters supports bilingual search, filters, limit clamp, and visual WebP thumbnail previews', async () => {
  const zhRes = await callTool('search_characters', { query: '旗袍', limit: 3 })
  const zhData = JSON.parse((zhRes.content[0] as { type: 'text'; text: string }).text)
  assert.ok(zhData.total_matched > 0)
  assert.ok(zhData.returned <= 3)
  assert.match(zhData.items[0].image_url, /^https:\/\/ai-pose-gallery\.anhao\.app\/img\/character\//)

  const enRes = await callTool('search_characters', { query: 'swimsuit', limit: 10, include_preview: true })
  const enData = JSON.parse((enRes.content[0] as { type: 'text'; text: string }).text)
  assert.ok(enData.total_matched > 0)
  // Visual preview blocks must be capped at 4 even when limit=10
  const images = enRes.content.filter((c) => c.type === 'image')
  assert.ok(images.length >= 1 && images.length <= 4)
  assert.equal(images[0].type, 'image')
  assert.equal((images[0] as { mimeType: string }).mimeType, 'image/webp')
})

test('search_poses supports English queries and 3D / lineart / depth modes across all 5 original systems', async () => {
  const depthRes = await callTool('search_poses', { query: 'sitting', use_depth: true, limit: 10 })
  const depthData = JSON.parse((depthRes.content[0] as { type: 'text'; text: string }).text)
  assert.equal(depthData.sfw_filtered, true)
  assert.ok(depthData.total_matched > 0)
  assert.ok(depthData.items.every((p: any) => p.is_nsfw === false))
  assert.match(depthData.items[0].image_url, /\/img\/depth\/pose\/.+\.webp$/)
  assert.match(depthData.items[0].lineart_url, /\/img\/lineart\/pose\/.+\.webp$/)
  assert.match(depthData.items[0].model_3d_url, /\/img\/pose\/.+\.webp$/)
  assert.equal(depthData.items[0].mode, 'depth')

  const lineartRes = await callTool('search_poses', { system: '双人互动', mode: 'lineart', limit: 3 })
  const lineartData = JSON.parse((lineartRes.content[0] as { type: 'text'; text: string }).text)
  assert.ok(lineartData.total_matched > 0)
  assert.equal(lineartData.items[0].mode, 'lineart')
  assert.match(lineartData.items[0].image_url, /\/img\/lineart\/pose\/.+\.webp$/)

  const nsfwRes = await callTool('search_poses', { system: '双人亲密・浪漫张力', include_nsfw: true, mode: '3d', limit: 2 })
  const nsfwData = JSON.parse((nsfwRes.content[0] as { type: 'text'; text: string }).text)
  assert.equal(nsfwData.sfw_filtered, false)
  assert.equal(nsfwData.total_matched, 250)
  assert.equal(nsfwData.items[0].is_nsfw, true)
})

test('search_costumes and search_portraits enforce SFW, filter sources, and include attribution', async () => {
  const shiseiRes = await callTool('search_costumes', { source: 'shisei', limit: 3 })
  const shiseiData = JSON.parse((shiseiRes.content[0] as { type: 'text'; text: string }).text)
  assert.equal(shiseiData.sfw_filtered, true)
  assert.equal(shiseiData.total_matched, 57)
  assert.ok(Array.isArray(shiseiData.items[0].views) && shiseiData.items[0].views.length >= 2)
  assert.match(shiseiData.items[0].license, /CC0/)

  const animeRes = await callTool('search_costumes', { tier: 'anime', query: 'sailor', limit: 5 })
  const animeData = JSON.parse((animeRes.content[0] as { type: 'text'; text: string }).text)
  assert.ok(animeData.total_matched > 0)
  assert.ok(animeData.items.every((c: any) => c.tier === '二次元' && !c.is_nsfw))

  const portraitRes = await callTool('search_portraits', { query: '短发', popular_only: true, limit: 3 })
  const portraitData = JSON.parse((portraitRes.content[0] as { type: 'text'; text: string }).text)
  assert.ok(portraitData.total_matched > 0)
  assert.equal(portraitData.items[0].popular, true)
  assert.match(portraitData.items[0].license, /CC0/)
})

test('get_item_detail returns full record, sibling angles, visual image block, and clean not-found error', async () => {
  const charDetail = await callTool('get_item_detail', { type: 'character', id: 'char_001', include_image: true })
  assert.equal(charDetail.isError, undefined)
  const charData = JSON.parse((charDetail.content[0] as { type: 'text'; text: string }).text)
  assert.equal(charData.id, 'char_001')
  assert.equal(charData.name, '林清禾')
  assert.equal(charDetail.content.filter((c) => c.type === 'image').length, 1)

  const poseDetail = await callTool('get_item_detail', { type: 'pose', id: 'full_single_P001_front', mode: 'lineart', include_image: false })
  const poseData = JSON.parse((poseDetail.content[0] as { type: 'text'; text: string }).text)
  assert.ok(Array.isArray(poseData.all_angles) && poseData.all_angles.length === 5)
  assert.equal(poseData.mode, 'lineart')
  assert.match(poseData.image_url, /\/img\/lineart\/pose\/full_single_P001_front\.webp$/)
  assert.match(poseData.all_angles[0].lineart_url, /\/img\/lineart\/pose\//)
  assert.equal(poseDetail.content.filter((c) => c.type === 'image').length, 0)

  const missing = await callTool('get_item_detail', { type: 'character', id: 'char_999999' })
  assert.equal(missing.isError, true)
})

test('compose_character_recipe and build_character_sheet_prompt produce ready-to-use URLs and prompts', async () => {
  const cardRecipe = await callTool('compose_character_recipe', {
    character_id: 'char_001',
    pose_id: 'full_single_P001_front',
    use_depth: true,
    style_preset: 'fashion',
    lang: 'zh',
  })
  const cardData = JSON.parse((cardRecipe.content[0] as { type: 'text'; text: string }).text)
  assert.equal(cardData.mode, 'character')
  assert.equal(cardData.reference_images.length, 2)
  assert.equal(cardData.reference_images[0].role, 'character_sheet')
  assert.match(cardData.reference_images[1].image_url, /\/img\/depth\//)
  assert.match(cardData.prompt, /林清禾/)

  const randomMix = await callTool('compose_character_recipe', {
    mode: 'mix',
    random: true,
    lang: 'en',
  })
  const mixData = JSON.parse((randomMix.content[0] as { type: 'text'; text: string }).text)
  assert.equal(mixData.mode, 'mix')
  assert.equal(mixData.reference_images.length, 3)
  assert.match(mixData.prompt, /Generate one cohesive/)

  const sheetPrompt = await callTool('build_character_sheet_prompt', {
    template: 'outfit',
    lang: 'en',
    base_character_id: 'char_001',
    reference_count: 1,
  })
  const sheetData = JSON.parse((sheetPrompt.content[0] as { type: 'text'; text: string }).text)
  assert.equal(sheetData.template.aspect_ratio, '3:2')
  assert.match(sheetData.prompt, /1 reference image\(s\) attached/)
  assert.match(sheetData.prompt, /ghost-mannequin/i)
})

test('MCP resources and prompts endpoints return valid specs and content', async () => {
  const resList = await rpc({ jsonrpc: '2.0', id: 10, method: 'resources/list' })
  assert.equal(resList.json.result.resources.length, 3)

  const tplList = await rpc({ jsonrpc: '2.0', id: 11, method: 'resources/templates/list' })
  assert.equal(tplList.json.result.resourceTemplates[0].uriTemplate, 'gallery://item/{type}/{id}')

  const itemRead = await rpc({
    jsonrpc: '2.0',
    id: 12,
    method: 'resources/read',
    params: { uri: 'gallery://item/character/char_001' },
  })
  const parsed = JSON.parse(itemRead.json.result.contents[0].text)
  assert.equal(parsed.id, 'char_001')

  const missingRead = await rpc({
    jsonrpc: '2.0',
    id: 13,
    method: 'resources/read',
    params: { uri: 'gallery://item/character/nope' },
  })
  assert.equal(missingRead.json.error.code, -32002)

  const promptList = await rpc({ jsonrpc: '2.0', id: 14, method: 'prompts/list' })
  assert.equal(promptList.json.result.prompts.length, 2)

  const promptGet = await rpc({
    jsonrpc: '2.0',
    id: 15,
    method: 'prompts/get',
    params: { name: 'design-character-sheet', arguments: { concept: 'red silk qipao', template: 'classic', lang: 'en' } },
  })
  assert.match(promptGet.json.result.messages[0].content.text, /red silk qipao/)
})

test('local data path safety check exists on disk', () => {
  assert.equal(existsSync(join(ROOT, 'data/character-zh.json')), true)
})
