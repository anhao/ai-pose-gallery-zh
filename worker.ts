import { handleMcp } from './functions/api/mcp'
import { handleProxy, type ProxyEnv } from './functions/api/proxy'
import type { McpEnv } from './functions/mcp/types'

export interface Env extends ProxyEnv, McpEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>
  }
}

const STATIC_ASSET_PREFIXES = ['/img/', '/thumbs/', '/data/', '/assets/']

function isStaticAssetPath(pathname: string): boolean {
  if (pathname === '/index.html') {
    return false
  }
  if (STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return true
  }
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1)
  return lastSegment.includes('.')
}

function notFoundResponse(method: string): Response {
  return new Response(method === 'HEAD' ? null : 'Not Found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    // Handle Streamable HTTP MCP server at /mcp and /api/mcp
    if (url.pathname === '/mcp' || url.pathname === '/api/mcp') {
      return handleMcp({ request, env })
    }

    // Handle /api/proxy CORS forwarding for DashScope (Qwen) & Volcengine Ark (Doubao)
    if (url.pathname === '/api/proxy') {
      if (request.method === 'POST' || request.method === 'GET') {
        return handleProxy({ request, env })
      }
      return new Response(JSON.stringify({ error: { message: 'Method Not Allowed' } }), {
        status: 405,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      })
    }

    // Unknown /api/* endpoints should return 404 instead of SPA index.html
    if (url.pathname.startsWith('/api/')) {
      return notFoundResponse(request.method)
    }

    // In production, existing static files (/img/*, /thumbs/*, /data/*, /assets/*, /, etc.)
    // are served directly by Cloudflare Static Assets at zero Worker invocations because
    // not_found_handling = "none" and those paths are NOT in run_worker_first.
    // Only missing static files fall through here — return 404 no-store instead of SPA HTML (#74).
    if (isStaticAssetPath(url.pathname)) {
      const assetRes = await env.ASSETS.fetch(request)
      const contentType = assetRes.headers.get('content-type')?.toLowerCase() || ''
      if (assetRes.status === 404 || (assetRes.status === 200 && contentType.includes('text/html'))) {
        return notFoundResponse(request.method)
      }
      return assetRes
    }

    // Fallback to static assets first; for missing SPA routes (e.g. /poses, /character-studio)
    // serve the SPA shell on GET/HEAD so client-side routing works with not_found_handling = "none".
    // Fetch '/' first because Cloudflare's default html_handling ("auto-trailing-slash") serves
    // /dist/index.html with 200 at '/' while redirecting '/index.html' with 307 -> '/'.
    const assetRes = await env.ASSETS.fetch(request)
    if (assetRes.status !== 404) {
      return assetRes
    }
    if (request.method === 'GET' || request.method === 'HEAD') {
      const rootRes = await env.ASSETS.fetch(
        new Request(new URL('/', request.url), {
          method: request.method,
          headers: request.headers,
        }),
      )
      if (rootRes.status !== 404) {
        return rootRes
      }
      return env.ASSETS.fetch(
        new Request(new URL('/index.html', request.url), {
          method: request.method,
          headers: request.headers,
        }),
      )
    }
    return notFoundResponse(request.method)
  },
}
