import { createFileRoute, Link } from '@tanstack/react-router'
import {
  CheckIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  RotateCcwIcon,
  ScanSearchIcon,
  SparklesIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from '@/lib/notifications'
import { Field, Section } from '@/components/common/FormSection'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { detectComfyUi, PROVIDER_META } from '@/services/aiGenerator'
import { subscribeGeminiWebBridge, type GeminiWebBridgeState } from '@/services/geminiWebBridge'
import { useStudio } from '@/store/studioStore'
import type { GeminiParams, ImagePassMode, ImageProviderId } from '@/types/gallery'
import { ComfyConnectionStatus } from '@/components/studio/ComfyConnectionStatus'
import { COMFY_CONNECTION_LABELS } from '@/store/useComfyConnection'
import { t } from '@/i18n'

export const Route = createFileRoute('/settings')({
  staticData: { title: 'API 配置' },
  component: SettingsPage,
})

const PROVIDER_ORDER: ImageProviderId[] = ['gemini', 'gpt', 'qwen', 'doubao', 'pixai', 'comfyui']

function SettingsPage() {
  const { apiConfig, updateApiConfig, updateProviderConfig, updateGeminiParams, comfyConnection } = useStudio()
  const [showKey, setShowKey] = useState(false)
  const [testingComfy, setTestingComfy] = useState(false)
  const [geminiBridge, setGeminiBridge] = useState<GeminiWebBridgeState>({ available: false })
  useEffect(() => subscribeGeminiWebBridge(setGeminiBridge), [])

  const pid = apiConfig.activeProvider
  const meta = PROVIDER_META[pid]
  const pCfg = apiConfig.providers[pid]

  const handleDetectComfy = async () => {
    setTestingComfy(true)
    try {
      const found = await detectComfyUi(pCfg.baseUrl, pCfg.apiKey)
      if (!found) {
        toast.error(t('未找到可用的 ComfyUI（已尝试当前地址、127.0.0.1:8000、127.0.0.1:8188），请确认已启动并检查跨域设置'), {
          duration: 10000,
        })
        return
      }
      updateProviderConfig('comfyui', { baseUrl: found.baseUrl })
      toast.success(t('已识别：{info}（{url}）', { info: found.info, url: found.baseUrl }))
    } finally {
      setTestingComfy(false)
    }
  }

  return (
    <>
      <PageHeader
        title={t('API 接口配置')}
        actions={
          <Button size="sm" asChild>
            <Link to="/studio">
              <SparklesIcon className="size-4" />
              {t('返回合成台')}
            </Link>
          </Button>
        }
      />

      {/* 五大协议切换标签 */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {PROVIDER_ORDER.map((id) => {
          const itemMeta = PROVIDER_META[id]
          const isActive = pid === id
          const isWebBridge =
            id === 'gemini' && apiConfig.geminiParams.endpointMode === 'web_bridge'
          const hasKey =
            id === 'comfyui'
              ? Boolean(apiConfig.providers.comfyui.baseUrl.trim())
              : Boolean(apiConfig.providers[id].apiKey.trim())
          return (
            <button
              key={id}
              type="button"
              onClick={() => updateApiConfig({ activeProvider: id })}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                isActive
                  ? 'border-primary bg-primary/6 font-semibold shadow-xs'
                  : 'border-border/60 bg-card hover:bg-muted/40'
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm">{t(itemMeta.name)}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {id === 'comfyui'
                    ? t(COMFY_CONNECTION_LABELS[comfyConnection.status])
                    : isWebBridge
                      ? geminiBridge.available
                        ? t('网页版插件已连接')
                        : t('网页版插件')
                      : hasKey
                        ? t('已配置')
                        : t('未配置 Key')}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`size-2 shrink-0 rounded-full ${
                  (id === 'comfyui' && comfyConnection.status === 'connected') ||
                  (isWebBridge && geminiBridge.available)
                    ? 'bg-emerald-500'
                    : hasKey || isWebBridge
                      ? 'bg-amber-500'
                      : 'bg-muted-foreground/30'
                }`}
                title={
                  id === 'comfyui'
                    ? t(COMFY_CONNECTION_LABELS[comfyConnection.status])
                    : isWebBridge
                      ? geminiBridge.available
                        ? t('网页版插件已连接')
                        : t('未检测到 Gemini 插件')
                      : hasKey
                        ? t('已配置，尚未检测')
                        : t('未配置 Key')
                }
              />
            </button>
          )
        })}
      </div>

      {pid === 'comfyui' && <ComfyConnectionStatus />}

      {/* 当前厂商连接配置 */}
      <Section
        title={t('{name} 连接配置', { name: t(meta.name) })}
        actions={
          <div className="flex items-center gap-1.5">
            {pid === 'gemini' && apiConfig.geminiParams.endpointMode === 'web_bridge' && (
        <p className="text-sm text-muted-foreground">
          {geminiBridge.available
            ? t('已连接 Gemini Web Bridge 插件（v{version}），生成时将自动打开网页版 Gemini、上传参考图并回传结果，无需 API Key。', { version: geminiBridge.version || '1.0.0' })
            : t('未检测到浏览器插件。请在 Chrome/Edge 扩展页加载仓库中的 gemini_web_extension 目录并刷新页面。')}
        </p>
      )}
      {pid === 'comfyui' && (
              <>
                <Button variant="outline" size="sm" onClick={handleDetectComfy} disabled={testingComfy}>
                  <ScanSearchIcon className="size-3.5" />
                  {t('自动识别')}
                </Button>
              </>
            )}
            <Button variant="ghost" size="sm" asChild>
              <a href={meta.docUrl} target="_blank" rel="noreferrer">
                <ExternalLinkIcon className="size-3.5" />
                {t('文档')}
              </a>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                updateProviderConfig(pid, {
                  baseUrl: meta.defaultBaseUrl,
                  model: meta.models[0].value,
                })
                toast.success(t('已恢复默认'))
              }}
            >
              <RotateCcwIcon className="size-3.5" />
              {t('重置')}
            </Button>
          </div>
        }
      >
        {pid === 'gemini' && (
          <Field label={t('Gemini 接入方式')}>
            <Select
              value={apiConfig.geminiParams.endpointMode}
              onValueChange={(v) =>
                updateGeminiParams({ endpointMode: v as GeminiParams['endpointMode'] })
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="native">Native (:generateContent)</SelectItem>
                <SelectItem value="openai_chat">OpenAI Chat (/v1/chat/completions)</SelectItem>
                <SelectItem value="web_bridge">{t('网页版 Gemini（浏览器插件，免 Key）')}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )}

        <Field
          label={pid === 'comfyui' ? t('ComfyUI 地址 (Base URL)') : 'Base URL'}
          hint={
            pid === 'comfyui'
              ? t('本地运行本站时填 /comfy（同源代理，无需改跨域设置）；直连时 ComfyUI 需加启动参数 --enable-cors-header "{origin}"。Desktop 版默认端口 8000，便携版 8188', { origin: typeof window !== 'undefined' ? window.location.origin : '*' })
              : undefined
          }
        >
          <Input
            disabled={pid === 'pixai'}
            type={pid === 'comfyui' ? 'text' : 'url'}
            value={pCfg.baseUrl}
            onChange={(e) => updateProviderConfig(pid, { baseUrl: e.target.value })}
            placeholder={meta.defaultBaseUrl}
          />
        </Field>

        <Field label={pid === 'comfyui' ? t('API Key（可选，本地留空）') : 'API Key'}>
          <div className="relative">
            <Input
              type={showKey ? 'text' : 'password'}
              value={pCfg.apiKey}
              onChange={(e) => updateProviderConfig(pid, { apiKey: e.target.value })}
              placeholder={
                pid === 'comfyui'
                  ? t('本地 ComfyUI 无需填写，远程鉴权可填 Token')
                  : t('输入 API Key（仅保存在本地浏览器）')
              }
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showKey ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
            </button>
          </div>
        </Field>

        {pid !== 'comfyui' && (
          <Field label={t('默认模型 ID')}>
            <Select
              value={pCfg.model}
              onValueChange={(v) => updateProviderConfig(pid, { model: v })}
            >
              <SelectTrigger className="w-full font-mono text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {meta.models.map((m) => (
                  <SelectItem key={m.value} value={m.value} className="font-mono text-xs">
                    {t(m.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}

        {pid !== 'comfyui' && pCfg.model === 'custom' && (
          <Field label={t('自定义模型 ID')}>
            <Input
              value={pCfg.customModel}
              onChange={(e) => updateProviderConfig(pid, { customModel: e.target.value })}
              placeholder={pid === 'doubao' ? t('ep-2026xxxx 或模型 ID') : t('输入模型 ID')}
              className="font-mono text-xs"
            />
          </Field>
        )}
      </Section>

      {pid === 'gemini' && apiConfig.geminiParams.endpointMode === 'web_bridge' && (
        <p className="text-sm text-muted-foreground">
          {geminiBridge.available
            ? t('已连接 Gemini Web Bridge 插件（v{version}），生成时将自动打开网页版 Gemini、上传参考图并回传结果，无需 API Key。', { version: geminiBridge.version || '1.0.0' })
            : t('未检测到浏览器插件。请在 Chrome/Edge 扩展页加载仓库中的 gemini_web_extension 目录并刷新页面。')}
        </p>
      )}
      {pid === 'comfyui' && (
        <p className="text-sm text-muted-foreground">{t('模型由工作流决定。请返回合成台导入工作流，并设置人像、服装和姿势节点。')}</p>
      )}

      {/* 全局传输设置 */}
      {pid === 'pixai' && <p className="text-sm text-muted-foreground">{t('支持 Tsubaki.3 和 Tsubaki.3 Flash，每次输出一张。人像、服装、姿势各一图，按原始图片上传；默认启用本站代理。Key 随请求发送到本站代理与 PixAI，请仅在可信部署上使用。')}</p>}
      {pid !== 'comfyui' && (
        <Section title={t('全局请求选项')}>
          {pid !== 'pixai' && <Field label={t('参考图传参方式')}>
            <Select
              value={apiConfig.imagePassMode}
              onValueChange={(v) => updateApiConfig({ imagePassMode: v as ImagePassMode })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="url">{t('传递图片 URL（免上传文件，推荐）')}</SelectItem>
                <SelectItem value="base64">{t('转 Base64 编码传输')}</SelectItem>
              </SelectContent>
            </Select>
          </Field>}

          <Field
            label={t('服务端 CORS 代理 (/api/proxy)')}
            hint={t('默认关闭（浏览器直连）；切换到阿里云百炼 (Qwen)、火山方舟 (Doubao) 或 PixAI 时会自动开启。仅支持白名单域名（可通过服务端环境变量 PROXY_ALLOWED_ORIGINS 扩展）')}
          >
            <div className="flex h-9 items-center justify-between rounded-xl border bg-background px-3">
              <span className="text-xs text-muted-foreground">
                {apiConfig.useProxy ? t('已启用（解决跨域限制）') : t('已关闭（浏览器直连）')}
              </span>
              <Switch
                checked={apiConfig.useProxy}
                onCheckedChange={(v) => updateApiConfig({ useProxy: v })}
              />
            </div>
          </Field>
        </Section>
      )}

      <div className="flex justify-end">
        <Button size="sm" onClick={() => toast.success(t('配置已保存'))}>
          <CheckIcon className="size-4" />
          {t('保存配置')}
        </Button>
      </div>
    </>
  )
}
