import { createFileRoute } from '@tanstack/react-router'
import {
  ActivityIcon,
  CheckCircle2Icon,
  CopyIcon,
  LoaderCircleIcon,
  PlugIcon,
  TerminalIcon,
  XCircleIcon,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Section } from '@/components/common/FormSection'
import { PageHeader } from '@/components/common/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import { toast } from '@/lib/notifications'

export const Route = createFileRoute('/mcp-guide')({
  staticData: { title: 'MCP 接入' },
  component: McpGuidePage,
})

type ClientTab = 'codex' | 'claude-code' | 'antigravity' | 'workbuddy' | 'generic' | 'curl'

interface McpToolDoc {
  name: string
  desc: string
  params: string[]
}

const MCP_TOOL_DOCS: McpToolDoc[] = [
  {
    name: 'get_gallery_stats',
    desc: '获取四大图库数量、13 个角色卡分类、姿势体系/视角、服装来源与 51 款发型目录。',
    params: ['readOnly'],
  },
  {
    name: 'search_characters',
    desc: '中/英文检索 1,000 张 3:2 原创角色设定卡，返回原图链接、穿搭摘要与色卡，支持附带缩略图预览。',
    params: ['query', 'category', 'style', 'random', 'include_preview'],
  },
  {
    name: 'search_poses',
    desc: '检索 2,600 视角（7,800 张）自研原创姿势图，同时返回 3D人偶、1:1 线稿与 Depth 深度图链接（默认 SFW 安全模式）。',
    params: ['query', 'system', 'angle', 'mode', 'use_depth', 'include_nsfw', 'include_preview'],
  },
  {
    name: 'search_costumes',
    desc: '检索 3,224 套现实与二次元服装（ギア / Shisei / CharaDB），返回多视角原图与英文词条。',
    params: ['query', 'tier', 'source', 'category', 'include_nsfw'],
  },
  {
    name: 'search_portraits',
    desc: '检索 1,499 张 CC0 1.0 公共领域人像与 51 款细分发型，支持按发长/热门筛选。',
    params: ['query', 'hairstyle', 'hair_length', 'popular_only'],
  },
  {
    name: 'get_item_detail',
    desc: '按类型与 ID 拉取单条完整详情、同组全部视角链接，并默认附带 WebP 缩略图供模型直接看图。',
    params: ['type', 'id', 'mode', 'use_depth', 'include_image'],
  },
  {
    name: 'compose_character_recipe',
    desc: '一键拼齐「角色卡 + 姿势」或「人像 + 服装 + 姿势」有序参考图 URL 与多图生图 Prompt。',
    params: ['character_id', 'pose_id', 'pose_mode', 'use_depth', 'style_preset', 'lang', 'random'],
  },
  {
    name: 'build_character_sheet_prompt',
    desc: '按 4 套专业版式（outfit / lineup / studio / classic）生成 2K 角色三视图设定卡 Prompt。',
    params: ['template', 'lang', 'base_character_id', 'reference_count'],
  },
]

const MCP_RESOURCES = [
  'gallery://stats',
  'gallery://categories',
  'gallery://templates',
  'gallery://item/{type}/{id}',
]

const MCP_PROMPTS = ['compose-character-prompt', 'design-character-sheet']

const CLIENT_TABS: ClientTab[] = ['codex', 'claude-code', 'antigravity', 'workbuddy', 'generic', 'curl']

function McpGuidePage() {
  const endpointUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin.replace(/\/+$/, '')}/mcp`
    }
    return 'https://ai-pose-gallery.anhao.app/mcp'
  }, [])

  const [activeTab, setActiveTab] = useState<ClientTab>('codex')
  const [testing, setTesting] = useState(false)
  const [pingResult, setPingResult] = useState<
    | { ok: true; protocolVersion: string; toolCount: number; ms: number }
    | { ok: false; message: string }
    | null
  >(null)

  const snippets = useMemo<
    Record<ClientTab, { label: string; hint: string; code: string; secondaryLabel?: string; secondaryCode?: string }>
  >(
    () => ({
      codex: {
        label: 'Codex',
        hint: t('在 OpenAI Codex CLI / App / IDE 中，可直接执行 CLI 命令一键添加，或写入全局配置文件 ~/.codex/config.toml。'),
        code: `codex mcp add ai-pose-gallery --url ${endpointUrl}`,
        secondaryLabel: '~/.codex/config.toml',
        secondaryCode: `[mcp_servers.ai-pose-gallery]\nurl = "${endpointUrl}"`,
      },
      'claude-code': {
        label: 'Claude Code',
        hint: t('在终端执行下方命令即可将本站图库注册为 Claude Code 的 Remote MCP 服务（免 API Key）。'),
        code: `claude mcp add --transport http ai-pose-gallery ${endpointUrl}`,
      },
      antigravity: {
        label: 'Antigravity',
        hint: t('打开全局配置 ~/.gemini/config/mcp_config.json（或在界面点击右上角 … → MCP Servers），添加下方 Streamable HTTP 配置。'),
        code: JSON.stringify(
          {
            mcpServers: {
              'ai-pose-gallery': {
                url: endpointUrl,
              },
            },
          },
          null,
          2,
        ),
      },
      workbuddy: {
        label: 'WorkBuddy',
        hint: t('在 WorkBuddy 打开侧边栏「插件 / 连接器 → MCP 服务器 → 配置 MCP」，或写入 ~/.workbuddy/mcp.json（项目级为 .workbuddy/mcp.json）。'),
        code: JSON.stringify(
          {
            mcpServers: {
              'ai-pose-gallery': {
                type: 'streamableHttp',
                url: endpointUrl,
              },
            },
          },
          null,
          2,
        ),
      },
      generic: {
        label: t('Cursor / 通用 JSON'),
        hint: t('适用于 Cursor、Windsurf、Cherry Studio、Claude Desktop、OpenClaw 等支持 Streamable HTTP 的 MCP 客户端；Claude Desktop 可在 Settings → Connectors 直接粘贴上方 URL。'),
        code: JSON.stringify(
          {
            mcpServers: {
              'ai-pose-gallery': {
                url: endpointUrl,
              },
            },
          },
          null,
          2,
        ),
      },
      curl: {
        label: t('cURL 调试'),
        hint: t('可直接通过标准 JSON-RPC 2.0 POST 请求验证工具列表或检索角色卡、姿势与服装数据。'),
        code: `curl -s -X POST ${endpointUrl} \\\n  -H "Content-Type: application/json" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_characters","arguments":{"query":"旗袍","limit":3}}}'`,
      },
    }),
    [endpointUrl],
  )

  const copyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(msg)
    } catch {
      toast.error(t('复制失败，请手动选中复制'))
    }
  }

  const testConnection = async () => {
    setTesting(true)
    setPingResult(null)
    const start = performance.now()
    try {
      const initRes = await fetch('/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-03-26',
            capabilities: {},
            clientInfo: { name: 'ai-pose-gallery-web-check', version: '1.0.0' },
          },
        }),
      })
      if (!initRes.ok) throw new Error(`HTTP ${initRes.status}`)
      const initJson = (await initRes.json()) as { result?: { protocolVersion?: string }; error?: { message?: string } }
      if (initJson.error) throw new Error(initJson.error.message || 'MCP initialize error')

      const listRes = await fetch('/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
      })
      if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`)
      const listJson = (await listRes.json()) as { result?: { tools?: unknown[] } }
      const toolCount = Array.isArray(listJson.result?.tools) ? listJson.result.tools.length : 0
      const ms = Math.max(1, Math.round(performance.now() - start))
      setPingResult({
        ok: true,
        protocolVersion: initJson.result?.protocolVersion || '2025-03-26',
        toolCount,
        ms,
      })
      toast.success(t('MCP 服务连通正常（{n} 个工具，{ms} ms）', { n: toolCount, ms }))
    } catch (err) {
      const message = err instanceof Error ? err.message : t('连接失败')
      setPingResult({ ok: false, message })
      toast.error(t('MCP 测试失败：{msg}', { msg: message }))
    } finally {
      setTesting(false)
    }
  }

  const currentSnippet = snippets[activeTab]

  return (
    <>
      <PageHeader
        title={t('MCP 接入')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] leading-none font-bold tracking-wide text-white uppercase">
              NEW
            </span>
            <Button variant="outline" size="sm" onClick={() => void testConnection()} disabled={testing}>
              {testing ? <LoaderCircleIcon className="size-3.5 animate-spin" /> : <ActivityIcon className="size-3.5" />}
              {testing ? t('测试中…') : t('在线测试 /mcp')}
            </Button>
          </div>
        }
      />

      {/* 1. Remote MCP 端点地址 */}
      <Section
        title={t('1. Remote MCP 服务地址（零安装直连）')}
        desc={t('通过标准 Streamable HTTP MCP 协议连接本站 7,162+ 角色卡 / 姿势 / 服装 / 人像参考库，无需下载本地素材、无需 API Key，默认开启 SFW 安全模式。')}
        className="@lg/section:grid-cols-1"
      >
        <div className="space-y-3 rounded-2xl bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="font-mono text-[11px]">Streamable HTTP</Badge>
              <Badge variant="outline" className="font-mono text-[11px]">{t('免 API Key · 只读')}</Badge>
              <Badge variant="outline" className="font-mono text-[11px]">{t('默认 SFW 安全过滤')}</Badge>
            </div>
            {pingResult && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  pingResult.ok
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'bg-destructive/10 text-destructive'
                }`}
              >
                {pingResult.ok ? (
                  <>
                    <CheckCircle2Icon className="size-3.5" />
                    {t('服务在线 · {n} 工具 · {proto} · {ms}ms', {
                      n: pingResult.toolCount,
                      proto: pingResult.protocolVersion,
                      ms: pingResult.ms,
                    })}
                  </>
                ) : (
                  <>
                    <XCircleIcon className="size-3.5" />
                    {t('连接异常：{msg}', { msg: pingResult.message })}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border bg-muted/50 px-3 py-2 font-mono text-xs">
              <PlugIcon className="size-3.5 shrink-0 text-primary" />
              <code className="truncate select-all">{endpointUrl}</code>
            </div>
            <Button
              type="button"
              size="sm"
              className="shrink-0"
              onClick={() => void copyText(endpointUrl, t('已复制 MCP 服务地址'))}
            >
              <CopyIcon className="size-3.5" />
              {t('复制端点地址')}
            </Button>
          </div>
        </div>
      </Section>

      {/* 2. 主流 Agent 工具一键配置 */}
      <Section
        title={t('2. 选择你的 Agent 工具接入')}
        desc={t('支持 Codex、Claude Code、Antigravity、WorkBuddy、Cursor 等主流 AI 编程与对话工具，复制下方配置即可直接使用。')}
        className="@lg/section:grid-cols-1"
      >
        <div className="space-y-3 rounded-2xl bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {CLIENT_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === tab
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {snippets[tab].label}
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => void copyText(currentSnippet.code, t('已复制接入配置'))}
            >
              <CopyIcon className="size-3.5" />
              {t('复制配置')}
            </Button>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">{currentSnippet.hint}</p>

          <pre className="overflow-x-auto rounded-xl border bg-muted/60 p-3 font-mono text-xs leading-relaxed text-foreground">
            <code>{currentSnippet.code}</code>
          </pre>

          {currentSnippet.secondaryCode && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-muted-foreground">
                  {t('或手动写入 {file}：', { file: currentSnippet.secondaryLabel || '' })}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => void copyText(currentSnippet.secondaryCode!, t('已复制 TOML 配置'))}
                >
                  <CopyIcon className="size-3" />
                  {t('复制')}
                </Button>
              </div>
              <pre className="overflow-x-auto rounded-xl border bg-muted/60 p-3 font-mono text-xs leading-relaxed text-foreground">
                <code>{currentSnippet.secondaryCode}</code>
              </pre>
            </div>
          )}
        </div>
      </Section>

      {/* 3. 开放工具、Resources 与 Prompts */}
      <Section
        title={t('3. 开放能力速查（8 Tools · 4 Resources · 2 Prompts）')}
        desc={t('支持中/英双语关键词检索；传 include_preview=true 可返回 WebP 缩略图供模型直接看图。')}
        className="@lg/section:grid-cols-1"
      >
        <div className="space-y-3 rounded-2xl bg-background p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <TerminalIcon className="size-4 text-primary" />
            {t('开放工具列表（8 Tools）')}
          </h3>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {MCP_TOOL_DOCS.map((tool) => (
              <div key={tool.name} className="rounded-xl border border-border/70 bg-muted/35 p-3">
                <code className="text-xs font-semibold text-foreground">{tool.name}</code>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t(tool.desc)}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {tool.params.map((p) => (
                    <span
                      key={p}
                      className="rounded-md bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground ring-1 ring-border/60"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1 md:grid-cols-2">
            <div className="rounded-xl bg-muted/40 p-3">
              <div className="text-xs font-semibold">{t('Resources（只读资源）')}</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {MCP_RESOURCES.map((uri) => (
                  <code key={uri} className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    {uri}
                  </code>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-muted/40 p-3">
              <div className="text-xs font-semibold">{t('Prompts（内置快捷模板）')}</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {MCP_PROMPTS.map((name) => (
                  <code key={name} className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    {name}
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* 4. 对话示例 */}
      <Section title={t('4. 连接后的对话示例')} className="@lg/section:grid-cols-1">
        <div className="rounded-2xl bg-background p-4">
          <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-muted-foreground">
            <li>{t('「帮我找 3 张国风旗袍角色卡并附预览图，再配一个回眸站姿的 Depth 深度图，输出参考图链接和中文生图提示词。」')}</li>
            <li>{t('「随机抽一套现实穿搭 + 坐姿正面 + CC0 短发人像配方，给我英文生图 Prompt。」')}</li>
            <li>{t('「参考 char_001 的配色，按 studio 灰棚四格版式生成一份 2K 角色设定卡英文 Prompt。」')}</li>
          </ul>
        </div>
      </Section>
    </>
  )
}
