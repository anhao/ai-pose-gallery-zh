import { handleMcp } from './functions/api/mcp'
import { handleProxy, type ProxyEnv } from './functions/api/proxy'
import type { McpEnv } from './functions/mcp/types'

export interface Env extends ProxyEnv, McpEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>
  }
}

const STATIC_ASSET_PREFIXES = ['/img/', '/thumbs/', '/data/']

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

    // Prevent SPA fallback (not_found_handling = "single-page-application") from serving
    // index.html as 200 OK with 1-year immutable image cache headers when an asset is missing.
    if (STATIC_ASSET_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
      const assetRes = await env.ASSETS.fetch(request)
      const contentType = assetRes.headers.get('content-type')?.toLowerCase() || ''
      if (assetRes.status === 404 || (assetRes.status === 200 && contentType.includes('text/html'))) {
        return new Response(request.method === 'HEAD' ? null : 'Not Found', {
          status: 404,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        })
      }
      return assetRes
    }

    // Fallback to static assets binding
    return env.ASSETS.fetch(request)
  },
}
