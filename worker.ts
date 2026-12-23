import { handleMcp } from './functions/api/mcp'
import { handleProxy, type ProxyEnv } from './functions/api/proxy'
import type { McpEnv } from './functions/mcp/types'

export interface Env extends ProxyEnv, McpEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>
  }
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

    // Fallback to static assets binding
    return env.ASSETS.fetch(request)
  },
}
