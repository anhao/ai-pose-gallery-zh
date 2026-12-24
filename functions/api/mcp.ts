// Cloudflare Worker / Pages Function: /mcp & /api/mcp
// 提供只读、无状态 Streamable HTTP MCP 服务，让外部 AI 客户端零安装检索全站 7,162+ 角色/姿势/穿搭/人像参考数据。

import { GalleryRepository } from '../mcp/galleryStore.ts'
import { handleMcpRequest } from '../mcp/server.ts'
import type { AssetLoader, McpEnv } from '../mcp/types.ts'

const ALLOWED_LOCAL_PREFIXES = ['data/', 'thumbs/', 'img/']

const repoByAssets = new WeakMap<object, GalleryRepository>()

function detectImageMime(buf: Uint8Array): string | null {
  if (buf.byteLength < 12) return null
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return 'image/webp'
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return 'image/png'
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg'
  }
  // GIF: GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return 'image/gif'
  }
  // AVIF: ....ftypavif / ftypavis
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    const brand = String.fromCharCode(buf[8], buf[9], buf[10], buf[11])
    if (brand === 'avif' || brand === 'avis') return 'image/avif'
  }
  return null
}

function isSafeAssetPath(clean: string): boolean {
  if (!ALLOWED_LOCAL_PREFIXES.some((p) => clean.startsWith(p))) return false
  return !clean.split('/').some((seg) => seg === '..' || seg === '.')
}

function createAssetsLoader(assets: NonNullable<McpEnv['ASSETS']>, baseOrigin: string): AssetLoader {
  const cleanOrigin = baseOrigin.replace(/\/+$/, '')
  return {
    async loadJson<T>(assetPath: string): Promise<T> {
      const clean = assetPath.replace(/^\/+/, '')
      if (!isSafeAssetPath(clean)) {
        throw new Error(`Disallowed asset path: ${assetPath}`)
      }
      const res = await assets.fetch(new Request(`${cleanOrigin}/${clean}`))
      const ct = res.headers.get('content-type')?.toLowerCase() || ''
      if (!res.ok || ct.includes('text/html')) {
        throw new Error(`Failed to load ${clean}: HTTP ${res.ok ? 404 : res.status}`)
      }
      return (await res.json()) as T
    },
    async loadAssetBytes(assetPath: string) {
      const clean = assetPath.replace(/^\/+/, '')
      if (!isSafeAssetPath(clean)) return null
      const res = await assets.fetch(new Request(`${cleanOrigin}/${clean}`))
      if (!res.ok) return null
      const headerMime = res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() || ''
      if (headerMime && !headerMime.startsWith('image/')) return null
      const buf = new Uint8Array(await res.arrayBuffer())
      // Guard against accidental huge image payloads or SPA HTML fallback in MCP responses
      if (buf.byteLength === 0 || buf.byteLength > 256 * 1024) return null
      const detectedMime = detectImageMime(buf)
      if (!detectedMime) return null
      return { bytes: buf, mimeType: detectedMime }
    },
  }
}

export function getOrCreateAssetsRepo(assets: NonNullable<McpEnv['ASSETS']>, baseOrigin: string): GalleryRepository {
  let repo = repoByAssets.get(assets)
  if (!repo) {
    repo = new GalleryRepository(createAssetsLoader(assets, baseOrigin))
    repoByAssets.set(assets, repo)
  }
  return repo
}

export const handleMcp = async (context: { request: Request; env?: McpEnv }): Promise<Response> => {
  const { request, env } = context
  if (!env?.ASSETS) {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32603, message: 'Static ASSETS binding is not available on this worker environment.' },
      }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
        },
      },
    )
  }

  const reqOrigin = new URL(request.url).origin
  const repo = getOrCreateAssetsRepo(env.ASSETS, reqOrigin)
  return handleMcpRequest({
    request,
    repo,
    publicOrigin: env.MCP_PUBLIC_ORIGIN || reqOrigin,
  })
}

export const onRequestPost = handleMcp
export const onRequestGet = handleMcp
export const onRequestOptions = handleMcp
export const onRequestDelete = handleMcp
