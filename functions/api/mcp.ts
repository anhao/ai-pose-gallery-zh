// Cloudflare Worker / Pages Function: /mcp & /api/mcp
// 提供只读、无状态 Streamable HTTP MCP 服务，让外部 AI 客户端零安装检索全站 7,162+ 角色/姿势/穿搭/人像参考数据。

import { GalleryRepository } from '../mcp/galleryStore.ts'
import { handleMcpRequest } from '../mcp/server.ts'
import type { AssetLoader, McpEnv } from '../mcp/types.ts'

const ALLOWED_LOCAL_PREFIXES = ['data/', 'thumbs/', 'img/']

const repoByAssets = new WeakMap<object, GalleryRepository>()

function inferMimeType(path: string): string {
  const lower = path.toLowerCase()
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.avif')) return 'image/avif'
  return 'application/octet-stream'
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
      if (!res.ok) {
        throw new Error(`Failed to load ${clean}: HTTP ${res.status}`)
      }
      return (await res.json()) as T
    },
    async loadAssetBytes(assetPath: string) {
      const clean = assetPath.replace(/^\/+/, '')
      if (!isSafeAssetPath(clean)) return null
      const res = await assets.fetch(new Request(`${cleanOrigin}/${clean}`))
      if (!res.ok) return null
      const buf = new Uint8Array(await res.arrayBuffer())
      // Guard against accidental huge image payloads in MCP responses
      if (buf.byteLength > 256 * 1024) return null
      const mimeType = res.headers.get('content-type')?.split(';')[0]?.trim() || inferMimeType(clean)
      return { bytes: buf, mimeType }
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
