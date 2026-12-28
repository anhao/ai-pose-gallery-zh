import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRightIcon,
  CircleAlertIcon,
  CopyIcon,
  DicesIcon,
  DownloadIcon,
  ImagePlusIcon,
  KeyRoundIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  ShirtIcon,
  SparklesIcon,
  Trash2Icon,
  UserRoundIcon,
  WandSparklesIcon,
  XIcon,
} from 'lucide-react'
import { type ChangeEvent, type DragEvent, useEffect, useMemo, useRef, useState } from 'react'
import { charactersQuery } from '@/api/gallery'
import { Field, Section } from '@/components/common/FormSection'
import { ImageViewer } from '@/components/common/ImageViewer'
import { PageHeader } from '@/components/common/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { characterName, costumeName, getLang, loadEnCharacterPromptData, portraitTitle, t } from '@/i18n'
import {
  BODY_TYPE_OPTIONS,
  buildCharacterSheetPrompt,
  CHARACTER_SHEET_PRESETS,
  CHARACTER_SHEET_TEMPLATES,
  type CharacterSheetDraft,
  type CharacterSheetPromptLang,
  type CharacterSheetStyle,
  type CharacterSheetTemplateId,
  draftFromCharacterCard,
  getDefaultDraft,
  getPresetDraft,
  getTemplateMeta,
} from '@/lib/characterSheetPrompt'
import { idbRead, idbWrite } from '@/lib/idbStorage'
import { toast } from '@/lib/notifications'
import { referenceImageUrl } from '@/lib/recipeImages'
import {
  type CharacterSheetProviderId,
  fileToDataUrl,
  generateCharacterSheetImage,
  PROVIDER_META,
} from '@/services/aiGenerator'
import { subscribeGeminiWebBridge, type GeminiWebBridgeState } from '@/services/geminiWebBridge'
import { useStudio } from '@/store/studioStore'
import type { CharacterCardItem } from '@/types/gallery'

export const Route = createFileRoute('/character-studio')({
  staticData: { title: '角色卡创作台' },
  component: CharacterStudioPage,
})

const MY_SHEETS_IDB_KEY = 'pose_atlas_my_character_sheets_v1'
const SUPPORTED_PROVIDERS: CharacterSheetProviderId[] = ['gpt', 'gemini', 'qwen', 'doubao']

interface RefImageItem {
  id: string
  name: string
  url: string
}

interface SavedCharacterSheet {
  id: string
  createdAt: number
  imageUrl: string
  template: CharacterSheetTemplateId
  model: string
  provider: CharacterSheetProviderId
  prompt: string
  draft: CharacterSheetDraft
}

function TemplateMiniDiagram({ id }: { id: CharacterSheetTemplateId }) {
  if (id === 'outfit') {
    return (
      <div className="grid h-10 w-15 shrink-0 grid-cols-12 gap-0.5 rounded-md border border-border/70 bg-muted/60 p-1">
        <div className="col-span-7 grid grid-cols-3 gap-0.5">
          <div className="rounded-[2px] bg-foreground/20" />
          <div className="rounded-[2px] bg-foreground/20" />
          <div className="rounded-[2px] bg-foreground/20" />
        </div>
        <div className="col-span-5 grid grid-cols-2 grid-rows-3 gap-0.5">
          <div className="rounded-[2px] bg-primary/35" />
          <div className="rounded-[2px] bg-primary/35" />
          <div className="rounded-[2px] bg-primary/25" />
          <div className="rounded-[2px] bg-primary/25" />
          <div className="col-span-2 rounded-[2px] bg-primary/45" />
        </div>
      </div>
    )
  }
  if (id === 'lineup') {
    return (
      <div className="grid h-10 w-15 shrink-0 grid-cols-6 gap-0.5 rounded-md border border-border/70 bg-muted/60 p-1">
        <div className="rounded-[2px] bg-foreground/20" />
        <div className="rounded-[2px] bg-foreground/20" />
        <div className="rounded-[2px] bg-foreground/20" />
        <div className="rounded-[2px] bg-primary/35" />
        <div className="rounded-[2px] bg-primary/35" />
        <div className="rounded-[2px] bg-primary/35" />
      </div>
    )
  }
  if (id === 'studio') {
    return (
      <div className="grid h-10 w-15 shrink-0 grid-cols-12 gap-0.5 rounded-md border border-border/70 bg-muted/60 p-1">
        <div className="col-span-5 rounded-[2px] bg-primary/40" />
        <div className="col-span-7 grid grid-cols-3 gap-0.5">
          <div className="rounded-[2px] bg-foreground/20" />
          <div className="rounded-[2px] bg-foreground/20" />
          <div className="rounded-[2px] bg-foreground/20" />
        </div>
      </div>
    )
  }
  return (
    <div className="grid h-10 w-15 shrink-0 grid-cols-12 gap-0.5 rounded-md border border-border/70 bg-muted/60 p-1">
      <div className="col-span-3 rounded-[2px] bg-primary/35" />
      <div className="col-span-6 grid grid-cols-3 gap-0.5">
        <div className="rounded-[2px] bg-foreground/20" />
        <div className="rounded-[2px] bg-foreground/20" />
        <div className="rounded-[2px] bg-foreground/20" />
      </div>
      <div className="col-span-3 grid grid-rows-3 gap-0.5">
        <div className="rounded-[2px] bg-primary/25" />
        <div className="rounded-[2px] bg-primary/25" />
        <div className="rounded-[2px] bg-primary/25" />
      </div>
    </div>
  )
}

function CharacterStudioPage() {
  const { apiConfig, recipe, setCharacter } = useStudio()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const defaultProvider: CharacterSheetProviderId = SUPPORTED_PROVIDERS.includes(
    apiConfig.activeProvider as CharacterSheetProviderId
  )
    ? (apiConfig.activeProvider as CharacterSheetProviderId)
    : 'gpt'

  const [provider, setProvider] = useState<CharacterSheetProviderId>(defaultProvider)
  const [draft, setDraft] = useState<CharacterSheetDraft>(() => getDefaultDraft(getLang() === 'en' ? 'en' : 'zh'))
  const [customPrompt, setCustomPrompt] = useState<string | null>(null)
  const [refs, setRefs] = useState<RefImageItem[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState('')
  const [currentSheet, setCurrentSheet] = useState<SavedCharacterSheet | null>(null)
  const [savedSheets, setSavedSheets] = useState<SavedCharacterSheet[]>([])
  const [zoomUrl, setZoomUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const seededCardRef = useRef<CharacterCardItem | null>(null)
  const seededPresetIdRef = useRef<string | null>(null)
  const isDefaultDraftRef = useRef(true)

  useEffect(() => {
    let active = true
    void idbRead<SavedCharacterSheet[]>(MY_SHEETS_IDB_KEY).then((list) => {
      if (active && Array.isArray(list)) {
        setSavedSheets(list)
        if (list[0]) setCurrentSheet(list[0])
      }
    })
    return () => {
      active = false
    }
  }, [])

  const persistSheets = (next: SavedCharacterSheet[]) => {
    setSavedSheets(next)
    void idbWrite(MY_SHEETS_IDB_KEY, next)
  }

  const templateMeta = getTemplateMeta(draft.template)
  const autoPrompt = useMemo(
    () => buildCharacterSheetPrompt(draft, refs.length),
    [draft, refs.length]
  )
  const prompt = customPrompt ?? autoPrompt

  const providerCfg = apiConfig.providers[provider]
  const providerMeta = PROVIDER_META[provider]
  const isGeminiWebBridge =
    provider === 'gemini' && apiConfig.geminiParams.endpointMode === 'web_bridge'
  const [geminiBridge, setGeminiBridge] = useState<GeminiWebBridgeState>({ available: false })
  useEffect(() => subscribeGeminiWebBridge(setGeminiBridge), [])
  const activeModel = isGeminiWebBridge
    ? 'gemini-web (Nano Banana)'
    : providerCfg.model === 'custom'
      ? providerCfg.customModel.trim()
      : providerCfg.model
  const hasApiKey = Boolean(providerCfg.apiKey.trim())

  const updateDraft = <K extends keyof CharacterSheetDraft>(key: K, value: CharacterSheetDraft[K]) => {
    if (key !== 'template' && key !== 'promptLang' && key !== 'notes') {
      seededCardRef.current = null
      seededPresetIdRef.current = null
      isDefaultDraftRef.current = false
    }
    setDraft((prev) => ({ ...prev, [key]: value }))
    setCustomPrompt(null)
  }

  const handlePromptLangChange = async (nextLang: CharacterSheetPromptLang) => {
    if (nextLang === draft.promptLang) return
    if (seededCardRef.current) {
      const card = seededCardRef.current
      const enData = nextLang === 'en' ? await loadEnCharacterPromptData() : null
      setDraft((cur) =>
        draftFromCharacterCard(
          card,
          { ...cur, promptLang: nextLang },
          enData ? { character: enData.characters[card.id], terms: enData.terms } : undefined,
        ),
      )
      setCustomPrompt(null)
      return
    }
    if (seededPresetIdRef.current) {
      const preset = CHARACTER_SHEET_PRESETS.find((p) => p.id === seededPresetIdRef.current)
      if (preset) {
        setDraft((cur) => ({ ...cur, ...getPresetDraft(preset, nextLang), promptLang: nextLang }))
        setCustomPrompt(null)
        return
      }
    }
    if (isDefaultDraftRef.current) {
      setDraft((cur) => ({ ...getDefaultDraft(nextLang), template: cur.template, notes: cur.notes }))
      setCustomPrompt(null)
      return
    }
    setDraft((prev) => ({ ...prev, promptLang: nextLang }))
    setCustomPrompt(null)
  }

  const processFiles = async (files: File[]) => {
    const imgFiles = files.filter((f) => f.type.startsWith('image/')).slice(0, Math.max(0, 4 - refs.length))
    if (!imgFiles.length) return
    try {
      const added: RefImageItem[] = []
      for (const file of imgFiles) {
        const url = await fileToDataUrl(file)
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 18) || t('参考图'),
          url,
        })
      }
      setRefs((prev) => [...prev, ...added].slice(0, 4))
      setCustomPrompt(null)
      toast.success(t('已添加 {n} 张参考图', { n: added.length }))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('图片读取失败'))
    }
  }

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      const files = Array.from(e.clipboardData?.items || [])
        .filter((it) => it.type.startsWith('image/'))
        .map((it) => it.getAsFile())
        .filter(Boolean) as File[]
      if (files.length > 0) {
        e.preventDefault()
        void processFiles(files)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    await processFiles(Array.from(e.target.files || []))
    e.target.value = ''
  }

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    await processFiles(Array.from(e.dataTransfer.files || []))
  }

  const addRefFromUrl = (name: string, rawPath: string) => {
    const url = referenceImageUrl(rawPath)
    if (refs.some((r) => r.url === url)) {
      toast.info(t('该参考图已在列表中'))
      return
    }
    if (refs.length >= 4) {
      toast.error(t('最多支持添加 4 张参考图'))
      return
    }
    setRefs((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, url }])
    setCustomPrompt(null)
    toast.success(t('已带入参考图：{name}', { name }))
  }

  const handleRandomInspiration = async () => {
    try {
      const isEnPrompt = draft.promptLang === 'en'
      const [list, enData] = await Promise.all([
        qc.ensureQueryData(charactersQuery),
        isEnPrompt ? loadEnCharacterPromptData() : Promise.resolve(null),
      ])
      const picked = list[Math.floor(Math.random() * list.length)]
      if (picked) {
        seededCardRef.current = picked
        seededPresetIdRef.current = null
        isDefaultDraftRef.current = false
        setDraft((cur) =>
          draftFromCharacterCard(
            picked,
            cur,
            enData ? { character: enData.characters[picked.id], terms: enData.terms } : undefined,
          ),
        )
        setCustomPrompt(null)
        toast.success(t('已填入随机角色灵感：{name}', { name: characterName(picked) }))
      }
    } catch {
      const fallback = CHARACTER_SHEET_PRESETS[Math.floor(Math.random() * CHARACTER_SHEET_PRESETS.length)]
      seededCardRef.current = null
      seededPresetIdRef.current = fallback.id
      isDefaultDraftRef.current = false
      setDraft((cur) => ({ ...cur, ...getPresetDraft(fallback, cur.promptLang) }))
      setCustomPrompt(null)
    }
  }

  const handleGenerate = async () => {
    if (!hasApiKey && !isGeminiWebBridge) {
      toast.error(t('请先前往 API 接口配置填写 {name} 的 API Key', { name: providerMeta.shortName }))
      return
    }
    setIsGenerating(true)
    setError('')
    try {
      const res = await generateCharacterSheetImage({
        provider,
        prompt,
        referenceUrls: refs.map((r) => r.url),
        aspectRatio: templateMeta.aspectRatio,
        gptSize: templateMeta.gptSize,
        config: apiConfig,
      })
      const record: SavedCharacterSheet = {
        id: `my_char_${Date.now()}`,
        createdAt: Date.now(),
        imageUrl: res.imageUrl,
        template: draft.template,
        model: res.modelUsed,
        provider,
        prompt,
        draft: { ...draft },
      }
      setCurrentSheet(record)
      persistSheets([record, ...savedSheets].slice(0, 30))
      toast.success(t('角色卡生成完成，已保存到「我的角色卡」'))
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('生成失败')
      setError(msg)
      toast.error(msg)
    } finally {
      setIsGenerating(false)
    }
  }

  const sendToStudio = (sheet: SavedCharacterSheet) => {
    const item: CharacterCardItem = {
      source: 'upload',
      id: sheet.id,
      姓名: sheet.draft.name || t('自创角色'),
      性别: sheet.draft.gender,
      年龄: sheet.draft.age || '23',
      身高: sheet.draft.height || '167 cm',
      画风: sheet.draft.style,
      分类: t('我的角色卡'),
      发型: sheet.draft.appearance.slice(0, 24),
      标题: sheet.draft.outfit.slice(0, 36) || t('原创角色设定卡'),
      标签: [],
      穿搭摘要: sheet.draft.outfit,
      色卡: [],
      宽: 1536,
      高: 1024,
      字节数: 0,
      缩略图: sheet.imageUrl,
      原图: sheet.imageUrl,
      检索: `${sheet.draft.name} ${sheet.draft.outfit}`,
    }
    setCharacter(item)
    toast.success(t('已载入合成台「角色卡模式」，挑个姿势就能出图！'))
    void navigate({ to: '/studio' })
  }

  const removeSheet = (id: string) => {
    const next = savedSheets.filter((s) => s.id !== id)
    persistSheets(next)
    if (currentSheet?.id === id) setCurrentSheet(next[0] ?? null)
  }

  return (
    <>
      <PageHeader
        title={t('角色卡创作台')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] leading-none font-bold tracking-wide text-white uppercase">
              NEW
            </span>
            <Button variant="outline" size="sm" asChild>
              <Link to="/characters">
                <SparklesIcon className="size-3.5" />
                {t('浏览 1,000 张角色卡库')}
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to="/settings">
                <KeyRoundIcon className="size-3.5" />
                {hasApiKey ? t('{name} 已配置', { name: providerMeta.shortName }) : t('配置 API Key')}
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
        {/* 左栏：模板、参考图、设定表单、Prompt 与吸底生成按钮 */}
        <div
          className="flex min-w-0 flex-col gap-4 lg:col-span-7"
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {/* 1. 版式模板 */}
          <Section title={t('1. 选择角色卡版式')} className="@lg/section:grid-cols-1">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CHARACTER_SHEET_TEMPLATES.map((tpl) => {
                const active = draft.template === tpl.id
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => updateDraft('template', tpl.id)}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-border/70 bg-background hover:border-foreground/30'
                    }`}
                  >
                    <TemplateMiniDiagram id={tpl.id} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold">{t(tpl.label)}</span>
                        <Badge variant="secondary" className="h-4 px-1.5 font-mono text-[10px]">
                          {tpl.aspectRatio}
                        </Badge>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                        {t(tpl.summary)}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </Section>

          {/* 2. 可选参考图（0张=纯原创，1~4张=参考图转三视图角色卡） */}
          <Section
            title={t('2. 参考图（可选 · 不传即纯文字原创）')}
            className="@lg/section:grid-cols-1"
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                {recipe.portrait && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-[11px]"
                    onClick={() =>
                      addRefFromUrl(
                        `${t('人像')} · ${portraitTitle(recipe.portrait!)}`,
                        recipe.portrait!.原图 || recipe.portrait!.缩略图
                      )
                    }
                  >
                    <UserRoundIcon className="size-3" />
                    {t('带入配方人像')}
                  </Button>
                )}
                {recipe.costume && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-[11px]"
                    onClick={() =>
                      addRefFromUrl(
                        `${t('服装')} · ${costumeName(recipe.costume!)}`,
                        recipe.costume!.预览图 || recipe.costume!.原图 || recipe.costume!.缩略图
                      )
                    }
                  >
                    <ShirtIcon className="size-3" />
                    {t('带入配方服装')}
                  </Button>
                )}
              </div>
            }
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <div
              className={`rounded-xl border border-dashed p-3 transition ${
                isDragging ? 'border-primary bg-primary/5' : 'border-border/80 bg-background'
              }`}
            >
              {refs.length > 0 && (
                <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {refs.map((item) => (
                    <div key={item.id} className="group relative overflow-hidden rounded-lg border bg-muted/40">
                      <img
                        src={item.url}
                        alt={item.name}
                        className="aspect-3/4 w-full cursor-zoom-in object-cover"
                        onClick={() => setZoomUrl(item.url)}
                      />
                      <button
                        type="button"
                        aria-label={t('移除参考图')}
                        onClick={() => {
                          setRefs((prev) => prev.filter((x) => x.id !== item.id))
                          setCustomPrompt(null)
                        }}
                        className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-destructive"
                      >
                        <XIcon className="size-3" />
                      </button>
                      <div className="truncate px-1.5 py-1 text-[10px] text-muted-foreground">{item.name}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {refs.length === 0
                    ? t('当前为纯文生图原创模式；也可上传照片 / OC 图或直接 Ctrl+V / ⌘V 粘贴，将人物一键转为三视图设定卡（最多 4 张）。')
                    : t('已添加 {n} / 4 张参考图：生成时将优先锁定参考图人物五官、发型与可见穿搭。', { n: refs.length })}
                </p>
                {refs.length < 4 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlusIcon className="size-3.5" />
                    {t('上传参考图')}
                  </Button>
                )}
              </div>
            </div>
          </Section>

          {/* 3. 角色与穿搭设定 */}
          <Section
            title={t('3. 角色与穿搭设定')}
            className="@lg/section:grid-cols-1"
            actions={
              <div className="flex items-center gap-1.5">
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={handleRandomInspiration}>
                  <DicesIcon className="size-3.5" />
                  {t('随机灵感')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => {
                    seededCardRef.current = null
                    seededPresetIdRef.current = null
                    isDefaultDraftRef.current = true
                    setDraft((cur) => ({ ...getDefaultDraft(cur.promptLang), template: cur.template }))
                    setCustomPrompt(null)
                  }}
                >
                  <RotateCcwIcon className="size-3.5" />
                  {t('重置')}
                </Button>
              </div>
            }
          >
            {/* 快捷风格预设药丸 */}
            <div className="flex flex-wrap gap-1.5">
              {CHARACTER_SHEET_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    seededCardRef.current = null
                    seededPresetIdRef.current = preset.id
                    isDefaultDraftRef.current = false
                    setDraft((cur) => ({ ...cur, ...getPresetDraft(preset, cur.promptLang) }))
                    setCustomPrompt(null)
                    toast.success(t('已套用「{name}」设定模板', { name: t(preset.label) }))
                  }}
                  className="rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground ring-1 ring-border/70 transition hover:bg-primary hover:text-primary-foreground hover:ring-primary"
                >
                  {t(preset.label)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label={t('画面风格')}>
                <Select
                  value={draft.style}
                  onValueChange={(v) => updateDraft('style', v as CharacterSheetStyle)}
                >
                  <SelectTrigger className="w-full max-w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="写实">{t('写实摄影')}</SelectItem>
                    <SelectItem value="二次元">{t('二次元立绘')}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t('性别')}>
                <Select
                  value={draft.gender}
                  onValueChange={(v) => updateDraft('gender', v as '女' | '男')}
                >
                  <SelectTrigger className="w-full max-w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="女">{t('女性')}</SelectItem>
                    <SelectItem value="男">{t('男性')}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t('年龄（成年）')}>
                <Input
                  value={draft.age}
                  onChange={(e) => updateDraft('age', e.target.value)}
                  placeholder="23"
                  className="bg-background"
                />
              </Field>

              <Field label={t('身高')}>
                <Input
                  value={draft.height}
                  onChange={(e) => updateDraft('height', e.target.value)}
                  placeholder="168 cm"
                  className="bg-background"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={t('角色姓名')}>
                <Input
                  value={draft.name}
                  onChange={(e) => updateDraft('name', e.target.value)}
                  placeholder={t('例如：苏晚星')}
                  className="bg-background"
                />
              </Field>

              <Field label={t('身材比例')}>
                <Select value={draft.bodyType} onValueChange={(v) => updateDraft('bodyType', v)}>
                  <SelectTrigger className="w-full max-w-full bg-background [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BODY_TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {t(opt)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field label={t('外貌气质与妆发')}>
              <Textarea
                value={draft.appearance}
                onChange={(e) => updateDraft('appearance', e.target.value)}
                rows={2}
                placeholder={t('描述肤色、脸型、眼型、发型发色与妆容…')}
                className="bg-background text-xs leading-relaxed"
              />
            </Field>

            <Field label={t('完整套装穿搭（上装 / 下装 / 袜饰 / 鞋履 / 配饰）')}>
              <Textarea
                value={draft.outfit}
                onChange={(e) => updateDraft('outfit', e.target.value)}
                rows={3}
                placeholder={t('详细描述整套服装款式、材质、鞋袜与配饰…')}
                className="bg-background text-xs leading-relaxed"
              />
            </Field>

            {draft.template === 'outfit' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label={t('右侧拆解模块（顿号分隔）')}>
                  <Input
                    value={draft.modules}
                    onChange={(e) => updateDraft('modules', e.target.value)}
                    className="bg-background text-xs"
                  />
                </Field>
                <Field label={t('5 色配色色卡参考')}>
                  <Input
                    value={draft.palette}
                    onChange={(e) => updateDraft('palette', e.target.value)}
                    className="bg-background text-xs"
                  />
                </Field>
              </div>
            )}

            {draft.template === 'classic' && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label={t('地区')}>
                  <Input value={draft.region} onChange={(e) => updateDraft('region', e.target.value)} className="bg-background text-xs" />
                </Field>
                <Field label={t('职业')}>
                  <Input value={draft.occupation} onChange={(e) => updateDraft('occupation', e.target.value)} className="bg-background text-xs" />
                </Field>
                <Field label={t('爱好')}>
                  <Input value={draft.hobbies} onChange={(e) => updateDraft('hobbies', e.target.value)} className="bg-background text-xs" />
                </Field>
                <Field label={t('性格')}>
                  <Input value={draft.personality} onChange={(e) => updateDraft('personality', e.target.value)} className="bg-background text-xs" />
                </Field>
              </div>
            )}

            <Field label={t('补充要求（可选）')}>
              <Input
                value={draft.notes}
                onChange={(e) => updateDraft('notes', e.target.value)}
                placeholder={t('例如：保持轻盈发丝、加强丝缎光泽、偏冷白棚拍光…')}
                className="bg-background text-xs"
              />
            </Field>
          </Section>

          {/* 4. 模型与实时 Prompt */}
          <Section
            title={t('4. 生图接口与提示词 (Prompt)')}
            className="@lg/section:grid-cols-1"
            actions={
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg border bg-background p-0.5 text-[11px]">
                  {(['zh', 'en'] as CharacterSheetPromptLang[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => void handlePromptLangChange(l)}
                      className={`rounded-md px-2 py-0.5 font-medium transition ${
                        draft.promptLang === l
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {l === 'zh' ? '中文' : 'EN'}
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => {
                    void navigator.clipboard.writeText(prompt)
                    toast.success(t('已复制角色卡提示词'))
                  }}
                >
                  <CopyIcon className="size-3.5" />
                  {t('复制')}
                </Button>
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={t('生图协议（复用接口配置）')}>
                <Select value={provider} onValueChange={(v) => setProvider(v as CharacterSheetProviderId)}>
                  <SelectTrigger className="w-full max-w-full bg-background [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_PROVIDERS.map((pid) => (
                      <SelectItem key={pid} value={pid}>
                        {t(PROVIDER_META[pid].name)}
                        {pid === 'gemini' && apiConfig.geminiParams.endpointMode === 'web_bridge'
                          ? ` (${t('网页版插件')})`
                          : apiConfig.providers[pid].apiKey.trim()
                            ? ''
                            : ` (${t('未配 Key')})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t('当前模型 & 目标画幅')}>
                <div className="flex h-9 items-center justify-between gap-2 rounded-xl border bg-background px-3 text-xs">
                  <span className="truncate font-mono">{activeModel || t('未设置模型')}</span>
                  <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
                    {templateMeta.aspectRatio}
                  </Badge>
                </div>
              </Field>
            </div>

            <Textarea
              value={prompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              rows={7}
              className="bg-background font-mono text-xs leading-relaxed"
            />
          </Section>

          {/* 吸底悬浮生成栏 */}
          <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-lg backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={isGenerating}
                className="h-11 flex-1 text-sm font-semibold"
              >
                {isGenerating ? (
                  <LoaderCircleIcon className="size-4 animate-spin" />
                ) : (
                  <WandSparklesIcon className="size-4" />
                )}
                {isGenerating
                  ? t('正在生成角色设定卡…')
                  : t('生成{tpl}（{ratio}）', { tpl: t(templateMeta.label), ratio: templateMeta.aspectRatio })}
              </Button>
              {!hasApiKey && !isGeminiWebBridge && (
                <Button variant="outline" className="h-11" asChild>
                  <Link to="/settings">
                    <KeyRoundIcon className="size-4" />
                    {t('去配 Key')}
                  </Link>
                </Button>
              )}
              {isGeminiWebBridge && !geminiBridge.available && (
                <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                  {t('未检测到 Gemini 插件')}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* 右栏：生成结果与「我的角色卡」本地历史库 */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-16 lg:col-span-5 lg:self-start">
          <Section
            title={t('角色卡预览')}
            className="@lg/section:grid-cols-1"
            actions={
              currentSheet && !isGenerating ? (
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={currentSheet.imageUrl}
                    download={`${currentSheet.draft.name || 'character_sheet'}.png`}
                  >
                    <DownloadIcon className="size-3.5" />
                    {t('下载高清图')}
                  </a>
                </Button>
              ) : null
            }
          >
            <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden rounded-2xl bg-background p-3 sm:min-h-[340px]">
              {isGenerating ? (
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <LoaderCircleIcon className="size-6 animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-semibold">{t('正在绘制高清角色设定卡…')}</div>
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {activeModel} · {templateMeta.aspectRatio}
                    </Badge>
                    <p className="text-xs text-muted-foreground">
                      {t('推荐使用 GPT Image（如 gpt-image-2.6-cf）或 Gemini，约 15~30 秒出图')}
                    </p>
                  </div>
                </div>
              ) : error ? (
                <div className="flex max-w-sm flex-col items-center gap-2 text-center">
                  <CircleAlertIcon className="size-7 text-destructive" />
                  <div className="text-sm font-semibold text-destructive">{t('生成失败')}</div>
                  <p className="text-xs break-all text-muted-foreground">{error}</p>
                </div>
              ) : currentSheet ? (
                <img
                  src={currentSheet.imageUrl}
                  alt={currentSheet.draft.name}
                  onClick={() => setZoomUrl(currentSheet.imageUrl)}
                  className="max-h-[420px] w-full cursor-zoom-in rounded-xl object-contain"
                />
              ) : (
                <div className="flex max-w-xs flex-col items-center gap-2 text-center text-muted-foreground">
                  <WandSparklesIcon className="size-8 opacity-40" />
                  <p className="text-xs leading-relaxed">
                    {t('在左侧选择版式与角色穿搭设定，点击下方「生成」即可创作专属 3:2 角色设定卡；也可直接复制提示词到外部生图工具使用。')}
                  </p>
                </div>
              )}
            </div>

            {currentSheet && !isGenerating && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button className="h-10 flex-1 font-semibold" onClick={() => sendToStudio(currentSheet)}>
                  <SparklesIcon className="size-4" />
                  {t('送去合成台摆姿势')}
                  <ArrowRightIcon className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  className="h-10"
                  onClick={() => {
                    seededCardRef.current = null
                    seededPresetIdRef.current = null
                    isDefaultDraftRef.current = false
                    setDraft(currentSheet.draft)
                    setCustomPrompt(null)
                    toast.success(t('已将该角色卡设定填回左侧表单'))
                  }}
                >
                  {t('复用设定')}
                </Button>
              </div>
            )}
          </Section>

          {/* 我的角色卡本地历史库 */}
          <Section
            title={t('我的角色卡 ({n})', { n: savedSheets.length })}
            className="@lg/section:grid-cols-1"
            actions={
              savedSheets.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    persistSheets([])
                    setCurrentSheet(null)
                    toast.success(t('已清空本地角色卡记录'))
                  }}
                >
                  <Trash2Icon className="size-3.5" />
                  {t('清空')}
                </Button>
              ) : null
            }
          >
            {savedSheets.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                {t('生成的角色卡会自动保存在本地浏览器中，随时可一键送去合成台配姿势。')}
              </p>
            ) : (
              <div className="grid max-h-[340px] grid-cols-2 gap-2 overflow-y-auto pr-1">
                {savedSheets.map((item) => {
                  const active = currentSheet?.id === item.id
                  return (
                    <div
                      key={item.id}
                      onClick={() => setCurrentSheet(item)}
                      className={`group relative cursor-pointer overflow-hidden rounded-xl border bg-background p-1.5 transition ${
                        active ? 'border-primary ring-1 ring-primary' : 'border-border/70 hover:border-foreground/30'
                      }`}
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.draft.name}
                        className="aspect-3/2 w-full rounded-lg object-cover"
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                        <span className="truncate text-[11px] font-semibold">
                          {item.draft.name || t('未命名角色')}
                        </span>
                        <button
                          type="button"
                          aria-label={t('删除角色卡')}
                          onClick={(e) => {
                            e.stopPropagation()
                            removeSheet(item.id)
                          }}
                          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2Icon className="size-3" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Section>
        </div>
      </div>

      <ImageViewer
        open={Boolean(zoomUrl)}
        onOpenChange={(o) => !o && setZoomUrl(null)}
        imageUrl={zoomUrl || ''}
        title={currentSheet?.draft.name || t('角色设定卡')}
      />
    </>
  )
}
