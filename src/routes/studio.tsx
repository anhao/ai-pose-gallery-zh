import { PIXAI_FLASH_MODEL } from '@/services/pixai'
import { ReferenceComparisonDialog } from '@/components/common/ReferenceComparisonDialog'
import { ImageViewer } from '@/components/common/ImageViewer'
import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ChevronDownIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  ChevronUpIcon,
  CodeXmlIcon,
  CopyIcon,
  DicesIcon,
  DownloadIcon,
  FileUpIcon,
  IdCardIcon,
  ImagePlusIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  LinkIcon,
  LoaderCircleIcon,
  PersonStandingIcon,
  ScanSearchIcon,
  RotateCcwIcon,
  ShirtIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  Trash2Icon,
  UserRoundIcon,
  XIcon,
} from 'lucide-react'
import { type ChangeEvent, type DragEvent, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@/lib/notifications'
import { charactersQuery, costumesQuery, portraitsQuery, posesQuery } from '@/api/gallery'
import { Field, Section } from '@/components/common/FormSection'
import { GenerationControls } from '@/components/studio/GenerationControls'
import { ComfyConnectionStatus } from '@/components/studio/ComfyConnectionStatus'
import { GptSizeFields } from '@/components/studio/GptSizeFields'
import { WorkflowParameters } from '@/components/studio/WorkflowParameters'
import { applyWorkflowOverrides, validateReferenceCombinations, workflowIdentity } from '@/lib/comfyWorkflowParameters'
import { PageHeader } from '@/components/common/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  autoDetectComfyMappings,
  buildRecipePrompt,
  type ComfyCheckResult,
  type ComfyPresetId,
  checkComfyWorkflow,
  COMFYUI_WORKFLOW_TEMPLATES,
  detectComfyUi,
  effectiveRecipe,
  fileToDataUrl,
  fetchComfyObjectInfo,
  parseComfyWorkflowNodes,
  PROVIDER_META,
  stitchRecipeCanvas,
  STYLE_PRESETS,
} from '@/services/aiGenerator'
import { poseImagePath, poseThumbPath, referenceImageUrl, uploadedReferences } from '@/lib/recipeImages'
import { useStudio } from '@/store/studioStore'
import { getGptInputFidelity } from '@/lib/gptImageCapabilities'
import type { RandomScope, ReferenceSlot } from '@/lib/randomRecipe'
import { selectCostumeView } from '@/lib/costumeSources'
import type {
  ComfyUiParams,
  DoubaoParams,
  GeminiParams,
  GenerationHistoryItem,
  GptParams,
  ImagePassMode,
  ImageProviderId,
  ModelScopeParams,
  QwenParams,
  PixAiParams,
} from '@/types/gallery'
import { characterName, characterTitle, costumeName, portraitStyle, portraitTitle, poseName, t, term } from '@/i18n'

export const Route = createFileRoute('/studio')({
  staticData: { title: 'AI 合成台' },
  component: StudioPage,
})

const PROVIDER_LIST: ImageProviderId[] = ['gemini', 'gpt', 'qwen', 'doubao', 'modelscope', 'pixai', 'comfyui']

function StudioPage() {
  const {
    hydrated, activeTask, resumeGeneration, stopTracking, abandonTask, recoverPixAiTask,
    recipe,
    apiConfig,
    history,
    customPrompt,
    setCustomPrompt,
    previewUrl,
    isGenerating,
    generatingModel,
    generationProgress,
    generationError,
    startGeneration,
    setRecipeMode,
    setCharacter,
    setPortrait,
    setCostume,
    setPose,
    toggleRecipePoseDepth,
    addExtraImage,
    removeExtraImage,
    updateExtraImageName,
    updateApiConfig,
    updateProviderConfig,
    updatePixAiParams,
    updateGptParams,
    updateGeminiParams,
    updateQwenParams,
    updateDoubaoParams,
    updateModelScopeParams,
    updateComfyUiParams,
    randomizeRecipe,
    randomizeSlot,
    removeHistoryItem,
    clearHistory,
  } = useStudio()
  const [comparisonResult, setComparisonResult] = useState<GenerationHistoryItem | null>(null)
  const previewResult = history.find((item) => item.imageUrl === previewUrl)
  const qc = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const comfyFileInputRef = useRef<HTMLInputElement | null>(null)
  const slotInputRef = useRef<HTMLInputElement | null>(null)
  const uploadSlotRef = useRef<'portrait' | 'costume' | 'pose' | 'character'>('portrait')
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null)
  const [randomizingSlot, setRandomizingSlot] = useState<ReferenceSlot | 'character' | null>(null)
  const [randomScopes, setRandomScopes] = useState<Record<ReferenceSlot, RandomScope>>({ portrait: 'similar', costume: 'similar', pose: 'similar' })
  const costumeViews = recipe.costume?.views?.filter((view) => view.原图 && view.缩略图) || []
  const [showReferenceErrors, setShowReferenceErrors] = useState(false)
  const referenceErrorsRef = useRef<HTMLDivElement | null>(null)

  const activeProvider = apiConfig.activeProvider
  const providerMeta = PROVIDER_META[activeProvider]
  const providerCfg = apiConfig.providers[activeProvider]
  const gptCfg = apiConfig.providers.gpt
  const gptModel = gptCfg.model === 'custom' ? gptCfg.customModel.trim() : gptCfg.model
  const supportsInputFidelity = Boolean(getGptInputFidelity(gptModel, 'high') || getGptInputFidelity(gptModel, 'low'))

  const activeWorkflowImages = activeProvider === 'comfyui' && recipe.workflowImagesIdentity === workflowIdentity(apiConfig.comfyuiParams.workflowJson) ? Object.values(recipe.workflowImages || {}) : []
  const defaultPrompt = buildRecipePrompt(activeProvider === 'pixai' ? { ...recipe, extraImages: [] } : recipe, apiConfig.stylePreset, activeWorkflowImages)
  const prompt = customPrompt ?? defaultPrompt
  const [recoveryTaskId, setRecoveryTaskId] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [extraUrlInput, setExtraUrlInput] = useState('')
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [stitchModalUrl, setStitchModalUrl] = useState<string | null>(null)
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null)
  const [showComfyJsonModal, setShowComfyJsonModal] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [comfyCheck, setComfyCheck] = useState<(ComfyCheckResult & { info?: string }) | null>(null)
  const [checkingComfy, setCheckingComfy] = useState(false)

  const parsedComfyNodes = useMemo(
    () => parseComfyWorkflowNodes(apiConfig.comfyuiParams.workflowJson),
    [apiConfig.comfyuiParams.workflowJson]
  )

  const handleSelectComfyPreset = (preset: ComfyUiParams['workflowPreset']) => {
    setComfyCheck(null)
    if (preset === 'custom') {
      updateComfyUiParams({ workflowPreset: 'custom' })
      return
    }
    const tpl = COMFYUI_WORKFLOW_TEMPLATES[preset]
    updateComfyUiParams({
      workflowPreset: preset,
      workflowJson: JSON.stringify(tpl.workflow, null, 2),
      ...tpl.defaults,
    })
    toast.success(t('已切换为：{label}', { label: t(tpl.label) }))
  }

  // 自动识别 ComfyUI 地址 + 检测工作流所需节点/模型是否在本机存在
  const handleCheckComfy = async () => {
    setCheckingComfy(true)
    setComfyCheck(null)
    try {
      const cfg = apiConfig.providers.comfyui
      const found = await detectComfyUi(cfg.baseUrl, cfg.apiKey)
      if (!found) {
        setComfyCheck({
          ok: false,
          errors: [
            t('未找到可用的 ComfyUI 服务（已尝试：{url}、127.0.0.1:8000、127.0.0.1:8188）。请确认 ComfyUI 已启动，并检查跨域 (CORS) 设置。', { url: cfg.baseUrl || t('默认地址') }),
          ],
          warnings: [],
          fixes: [],
        })
        return
      }
      if (found.baseUrl !== cfg.baseUrl.trim().replace(/\/+$/, '')) {
        updateProviderConfig('comfyui', { baseUrl: found.baseUrl })
        toast.success(t('已自动识别 ComfyUI 地址：{url}', { url: found.baseUrl }))
      }
      const cp = apiConfig.comfyuiParams
      const result = await checkComfyWorkflow(found.baseUrl, cfg.apiKey, cp.workflowJson, [
        cp.portraitNodeId,
        cp.costumeNodeId,
        cp.poseNodeId,
        cp.stitchedNodeId,
      ])
      // 自动修复仅用于提交副本，保留导入的原始 API。
      setComfyCheck({ ...result, info: `${found.info}（${found.baseUrl}）` })
    } catch (e) {
      setComfyCheck({ ok: false, errors: [e instanceof Error ? e.message : t('检测失败')], warnings: [], fixes: [] })
    } finally {
      setCheckingComfy(false)
    }
  }

  const handleComfyFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const info = parseComfyWorkflowNodes(text)
      if (!info.valid) {
        toast.error(t(info.error || '工作流 JSON 无效'))
        return
      }
      const detected = autoDetectComfyMappings(text)
      setComfyCheck(null)
      updateComfyUiParams({
        workflowPreset: 'custom',
        workflowJson: text,
        ...detected,
      })
      setShowAdvanced(true)
      toast.success(
        t('已导入工作流：识别到 {images} 个图片节点、{prompts} 个提示词节点', { images: info.imageNodes.length, prompts: info.promptNodes.length })
      )
    } catch {
      toast.error(t('读取 JSON 文件失败'))
    }
  }

  const handleExportComfyJson = async (original = false) => {
    try {
      const cp = apiConfig.comfyuiParams
      const schemas = !original && cp.parameterOverrides?.workflowId === workflowIdentity(cp.workflowJson) ? await fetchComfyObjectInfo(providerCfg.baseUrl, providerCfg.apiKey, cp.workflowJson) : undefined
      const wf = JSON.parse(original ? cp.workflowJson : applyWorkflowOverrides(cp.workflowJson, cp.parameterOverrides, schemas))
      if (!original && cp.promptNodeId && cp.promptNodeId !== 'none' && wf[cp.promptNodeId]?.inputs) {
        const inputs = wf[cp.promptNodeId].inputs
        for (const field of ['prompt', 'text', 'string', 'positive']) {
          if (typeof inputs[field] === 'string') {
            inputs[field] = prompt
            break
          }
        }
      }
      const blob = new Blob([JSON.stringify(wf, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `comfyui-workflow-${Date.now()}.api.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(t('已导出 ComfyUI API 工作流 JSON'))
    } catch {
      toast.error(t('当前工作流 JSON 格式有误，无法导出'))
    }
  }

  const handleSlotUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const slot = uploadSlotRef.current
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error(t('请选择图片文件'))
      return
    }
    setUploadingSlot(slot)
    try {
      const url = await fileToDataUrl(file)
      const image = new Image()
      image.src = url
      await image.decode()
      const name = file.name.replace(/\.[^.]+$/, '') || '上传图片'
      const items = uploadedReferences(name, url, image.width, image.height, file.size)
      if (slot === 'character') setCharacter(items.character)
      if (slot === 'portrait') setPortrait(items.portrait)
      if (slot === 'costume') setCostume(items.costume)
      if (slot === 'pose') setPose(items.pose)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('图片读取失败'))
    } finally {
      setUploadingSlot(null)
    }
  }

  const isCharacterMode = recipe.mode === 'character'
  const missingReferences = activeProvider === 'comfyui' ? [
    { label: isCharacterMode ? '角色卡' : '人像', node: apiConfig.comfyuiParams.portraitNodeId, image: isCharacterMode ? recipe.character : recipe.portrait },
    { label: '服装', node: apiConfig.comfyuiParams.costumeNodeId, image: isCharacterMode ? null : recipe.costume },
    { label: '姿势', node: apiConfig.comfyuiParams.poseNodeId, image: recipe.pose },
  ].filter((slot) => slot.node && slot.node !== 'none' && parsedComfyNodes.imageNodes.some((node) => node.id === slot.node && node.emptyValue === undefined) && !slot.image).map((slot) => slot.label) : activeProvider === 'pixai' ? (isCharacterMode ? [['角色卡', recipe.character], ['姿势', recipe.pose]] : [['人像', recipe.portrait], ['服装', recipe.costume], ['姿势', recipe.pose]]).filter(([, image]) => !image).map(([label]) => String(label)) : []

  const extraImages = recipe.extraImages || []
  const hasStitchRefs = Boolean((isCharacterMode ? recipe.character : (recipe.portrait || recipe.costume)) || recipe.pose || extraImages.length > 0)
  const hasAnyRef = hasStitchRefs || activeWorkflowImages.length > 0

  const processFiles = async (files: File[]) => {
    if (activeProvider === 'pixai') { toast.error(t('PixAI 仅支持三张独立参考图，请使用各槽位的上传按钮')); return }
    const imgFiles = files.filter((f) => f.type.startsWith('image/'))
    if (!imgFiles.length) return
    try {
      for (const file of imgFiles) {
        const dataUrl = await fileToDataUrl(file)
        const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, 16)
        addExtraImage({ name: baseName || '附加图', url: dataUrl })
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('图片读取失败'))
    }
  }

  // 支持在合成台直接 Cmd+V / Ctrl+V 粘贴剪贴板图片作为附加参考图
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      const items = Array.from(e.clipboardData?.items || [])
      const files = items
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

  const handleRandomCharacter = async () => {
    setRandomizingSlot('character')
    try {
      const list = await qc.ensureQueryData(charactersQuery)
      const pool = list.filter((c) => c.id !== recipe.character?.id)
      const picked = (pool.length ? pool : list)[Math.floor(Math.random() * (pool.length || list.length))]
      if (picked) {
        setCharacter(picked)
        toast.success(t('已随机切换角色卡：{name}', { name: characterName(picked) }))
      }
    } catch {
      toast.error(t('角色卡库加载失败，请稍后重试'))
    } finally {
      setRandomizingSlot(null)
    }
  }

  const handleRandom = async () => {
    if (isCharacterMode) {
      const [chars, posesRes] = await Promise.all([
        qc.ensureQueryData(charactersQuery),
        qc.ensureQueryData(posesQuery),
      ])
      const charPool = chars.filter((c) => c.id !== recipe.character?.id)
      const pickedChar = (charPool.length ? charPool : chars)[Math.floor(Math.random() * (charPool.length || chars.length))]
      if (pickedChar) setCharacter(pickedChar)
      randomizeRecipe({ poses: posesRes.items })
      return
    }
    const [posesRes, costumes, portraits] = await Promise.all([
      qc.ensureQueryData(posesQuery),
      qc.ensureQueryData(costumesQuery),
      qc.ensureQueryData(portraitsQuery),
    ])
    randomizeRecipe({
      poses: posesRes.items,
      costumes,
      portraits,
    })
  }

  const handleRandomSlot = async (slot: ReferenceSlot) => {
    const expectedId = recipe[slot]?.id ?? null
    setRandomizingSlot(slot)
    try {
      const pools = slot === 'portrait' ? { portraits: await qc.ensureQueryData(portraitsQuery) }
        : slot === 'costume' ? { costumes: await qc.ensureQueryData(costumesQuery) }
        : { poses: (await qc.ensureQueryData(posesQuery)).items }
      randomizeSlot(slot, randomScopes[slot], pools, expectedId)
    } catch {
      toast.error(t('素材库加载失败，请稍后重试'))
    } finally {
      setRandomizingSlot(null)
    }
  }

  const randomControls = (slot: ReferenceSlot, label: string) => <div className="flex basis-full flex-wrap items-center gap-2 border-t pt-2">
    <Select value={randomScopes[slot]} onValueChange={(value) => setRandomScopes((current) => ({ ...current, [slot]: value as RandomScope }))}>
      <SelectTrigger aria-label={t('{label}换样范围', { label: t(label) })} className="min-h-11 w-24"><SelectValue /></SelectTrigger>
      <SelectContent><SelectItem value="similar">{t('同类')}</SelectItem><SelectItem value="all">{t('全部')}</SelectItem></SelectContent>
    </Select>
    <Button type="button" variant="outline" className="min-h-11" disabled={uploadingSlot !== null || randomizingSlot !== null} onClick={() => void handleRandomSlot(slot)} aria-label={t('{label}换一个', { label: t(label) })}>
      {randomizingSlot === slot ? <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" /> : <DicesIcon className="size-4" />}{t('换一个')}
    </Button>
  </div>

  const handleUploadFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    await processFiles(files)
    e.target.value = ''
  }

  const handleDropFiles = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer.files || [])
    await processFiles(files)
  }

  const handleAddUrl = () => {
    const trimmed = extraUrlInput.trim()
    if (!trimmed) return
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('data:image/')) {
      toast.error(t('请输入有效的 http(s):// 图片链接'))
      return
    }
    addExtraImage({ name: '外部参考图', url: trimmed })
    setExtraUrlInput('')
    setShowUrlInput(false)
  }

  const handleOpenStitchModal = async () => {
    try {
      const url = await stitchRecipeCanvas(recipe)
      setStitchModalUrl(url)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('拼图失败'))
    }
  }

  const handleGenerate = () => {
    if (activeProvider === 'comfyui') {
      const cp = apiConfig.comfyuiParams
      const active = effectiveRecipe(recipe)
      const workflowImages = active.workflowImagesIdentity === workflowIdentity(cp.workflowJson) ? active.workflowImages || {} : {}
      const selected = [(active.character || active.portrait) ? cp.portraitNodeId : '', active.costume ? cp.costumeNodeId : '', active.pose ? cp.poseNodeId : '', ...Object.keys(workflowImages)].filter((id) => id && id !== 'none')
      const combinationError = validateReferenceCombinations(cp.workflowJson, selected)
      if (combinationError) { toast.error(combinationError); setShowAdvanced(true); return }
    }
    if (missingReferences.length) {
      setShowReferenceErrors(true)
      requestAnimationFrame(() => referenceErrorsRef.current?.focus())
      return
    }
    void startGeneration(prompt)
  }

  return (
    <>
      <PageHeader
        title={t('AI 角色合成台')}
        actions={
          activeProvider === 'comfyui' ? <ComfyConnectionStatus compact /> : <Button variant="outline" size="sm" asChild>
            <Link to="/settings">
              <KeyRoundIcon className="size-4" />
              {providerCfg.apiKey.trim() ? t('{name} 已配置', { name: providerMeta.shortName }) : t('配置 API Key')}
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
        {/* 左栏：参考图、模型参数与 Prompt */}
        <div
          className="flex min-w-0 flex-col gap-4 lg:col-span-7"
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDropFiles}
        >
          {/* 1. 参考图组合 */}
          <Section
            title={t('1. 参考图组合')}
            className="@lg/section:grid-cols-1"
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleUploadFiles}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs"
                  onClick={handleRandom}
                >
                  <DicesIcon className="size-3.5" />
                  {t('随机')}
                </Button>
                {hasAnyRef && hasStitchRefs && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    onClick={handleOpenStitchModal}
                  >
                    <LayoutGridIcon className="size-3.5" />
                    {t('参考拼图')}
                  </Button>
                )}
              </div>
            }
          >

            <input ref={slotInputRef} type="file" accept="image/*" className="hidden" onChange={handleSlotUpload} />

            {/* 模式切换：自由组合 vs 角色卡模式 */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label={t('参考组合模式')}
                className="inline-flex rounded-xl bg-background p-1 shadow-xs ring-1 ring-border/60"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isCharacterMode}
                  onClick={() => setRecipeMode('mix')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    !isCharacterMode
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <UserRoundIcon className="size-3.5" />
                  {t('自由组合（人像+服装+姿势）')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isCharacterMode}
                  onClick={() => setRecipeMode('character')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    isCharacterMode
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <IdCardIcon className="size-3.5" />
                  {t('角色卡模式（角色卡+姿势）')}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-wide uppercase ${
                      isCharacterMode ? 'bg-white/20 text-primary-foreground' : 'bg-rose-500 text-white'
                    }`}
                  >
                    NEW
                  </span>
                </button>
              </div>
            </div>

            {showReferenceErrors && missingReferences.length > 0 && (
              <div id="reference-errors" ref={referenceErrorsRef} role="alert" tabIndex={-1} className="rounded-lg border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive focus-visible:outline-2">
                {t('请先选择或上传：{list}。这些槽位已绑定工作流节点。', { list: missingReferences.map((label) => t(label)).join(t('、')) })}
              </div>
            )}
            {/* 核心图库槽位 */}
            <div className="grid min-w-0 grid-cols-1 gap-2 @min-[42rem]/section:grid-cols-3">
              {isCharacterMode ? (
                /* 角色卡主槽（占 2 列，3:2 横版展示） */
                <div className={`relative flex min-w-0 flex-col justify-between gap-2.5 rounded-xl bg-background p-2.5 @min-[42rem]/section:col-span-2 ${showReferenceErrors && missingReferences.includes('角色卡') ? 'ring-1 ring-destructive' : ''}`}>
                  {recipe.character ? (
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        aria-label={t('放大角色设定卡')}
                        className="shrink-0 cursor-zoom-in overflow-hidden rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-ring"
                        onClick={() => {
                          const item = recipe.character
                          if (item) setZoomImageUrl(referenceImageUrl(item.原图 || item.缩略图))
                        }}
                      >
                        <img
                          src={referenceImageUrl(recipe.character.缩略图)}
                          alt={characterName(recipe.character)}
                          className="h-20 w-30 shrink-0 rounded-lg object-cover"
                        />
                      </button>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-muted-foreground">{t('角色设定卡')}</span>
                            {recipe.character.分类 && (
                              <Badge variant="secondary" className="h-4 px-1.5 text-[10px] font-normal">
                                {term(recipe.character.分类)}
                              </Badge>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={t('清除角色设定卡')}
                            onClick={() => setCharacter(null)}
                            className="-mr-0.5 -mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            <XIcon className="size-3.5" />
                          </button>
                        </div>
                        <div className="truncate text-sm font-semibold">{characterName(recipe.character)}</div>
                        <div className="line-clamp-2 text-xs text-muted-foreground">{characterTitle(recipe.character)}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex min-h-20 items-center gap-2">
                      <Link
                        to="/characters"
                        className="flex min-h-14 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <IdCardIcon className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-foreground">{t('+ 选原创角色卡（1,000 张）')}</div>
                          <div className="truncate text-[11px] text-muted-foreground">{t('自带三视图与全套服装拆解，多姿势一致性更高')}</div>
                        </div>
                      </Link>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={t('上传自定义角色卡')}
                        aria-busy={uploadingSlot === 'character'}
                        disabled={uploadingSlot !== null || randomizingSlot !== null}
                        className="h-12 shrink-0 border-l px-2.5 text-xs"
                        onClick={() => {
                          uploadSlotRef.current = 'character'
                          slotInputRef.current?.click()
                        }}
                      >
                        {uploadingSlot === 'character' ? <LoaderCircleIcon className="size-3.5 animate-spin motion-reduce:animate-none" /> : <ImagePlusIcon className="size-3.5" />}
                        {uploadingSlot === 'character' ? t('处理中') : t('上传')}
                      </Button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 border-t pt-2">
                    <Button type="button" variant="outline" size="sm" className="min-h-9 text-xs" asChild>
                      <Link to="/characters">
                        <IdCardIcon className="size-3.5" />
                        {recipe.character ? t('更换角色卡') : t('浏览角色卡库')}
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-9 text-xs"
                      disabled={uploadingSlot !== null || randomizingSlot !== null}
                      onClick={() => void handleRandomCharacter()}
                    >
                      {randomizingSlot === 'character' ? <LoaderCircleIcon className="size-3.5 animate-spin motion-reduce:animate-none" /> : <DicesIcon className="size-3.5" />}
                      {t('随机换一张')}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
              {/* 人像槽 */}
              <div className={`relative flex min-w-0 flex-wrap items-start gap-2.5 rounded-xl bg-background p-2.5 ${showReferenceErrors && missingReferences.includes('人像') ? 'ring-1 ring-destructive' : ''}`}>
                {recipe.portrait ? (
                  <>
                    <button type="button" aria-label={t('放大人像参考图')} className="shrink-0 cursor-zoom-in overflow-hidden rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-ring" onClick={() => {
                      const item = recipe.portrait
                      if (item) setZoomImageUrl(referenceImageUrl(item.原图 || item.缩略图))
                    }}>
                      <img
                        src={referenceImageUrl(recipe.portrait.缩略图)}
                        alt={portraitTitle(recipe.portrait)}
                        className="h-12 w-10 shrink-0 rounded-lg object-cover"
                      />
                    </button>
                    <div className="flex min-h-12 min-w-0 flex-1 flex-col justify-between gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="shrink-0 text-[11px] text-muted-foreground">{t('人像')}</span>
                        <button
                          type="button"
                          aria-label={t('清除人像参考图')}
                          onClick={() => setPortrait(null)}
                          className="-mr-0.5 -mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <XIcon className="size-3.5" />
                        </button>
                      </div>
                      <div className="line-clamp-2 text-xs font-medium leading-snug" title={portraitStyle(recipe.portrait)}>
                        {portraitStyle(recipe.portrait)}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <Link
                      to="/portraits"
                      className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <div className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <UserRoundIcon className="size-4" />
                      </div>
                      <span className="truncate text-xs">{t('+ 选人像')}</span>
                    </Link>
                    <Button type="button" variant="ghost" size="sm" aria-label={t('上传人像参考图')} aria-describedby={showReferenceErrors && missingReferences.includes('人像') ? 'reference-errors' : undefined} aria-busy={uploadingSlot === 'portrait'} disabled={uploadingSlot !== null || randomizingSlot !== null} className="h-12 shrink-0 border-l px-2 text-xs" onClick={() => { uploadSlotRef.current = 'portrait'; slotInputRef.current?.click() }}>
                      {uploadingSlot === 'portrait' ? <LoaderCircleIcon className="size-3.5 animate-spin motion-reduce:animate-none" /> : <ImagePlusIcon className="size-3.5" />}
                      {uploadingSlot === 'portrait' ? t('处理中') : t('上传')}
                    </Button>
                  </>
                )}
                {randomControls('portrait', '人像')}
              </div>

              {/* 服装槽 */}
              <div className={`relative flex min-w-0 flex-wrap items-start gap-2.5 rounded-xl bg-background p-2.5 ${showReferenceErrors && missingReferences.includes('服装') ? 'ring-1 ring-destructive' : ''}`}>
                {recipe.costume ? (
                  <>
                    <button type="button" aria-label={t('放大服装参考图')} className="shrink-0 cursor-zoom-in overflow-hidden rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-ring" onClick={() => {
                      const item = recipe.costume
                      if (item) setZoomImageUrl(referenceImageUrl(item.预览图 || item.原图 || item.缩略图))
                    }}>
                      <img
                        src={referenceImageUrl(recipe.costume.缩略图)}
                        alt={costumeName(recipe.costume)}
                        className="h-12 w-10 shrink-0 rounded-lg object-cover"
                      />
                    </button>
                    <div className="flex min-h-12 min-w-0 flex-1 flex-col justify-between gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="shrink-0 text-[11px] text-muted-foreground">{t('服装')}</span>
                        <button
                          type="button"
                          aria-label={t('清除服装参考图')}
                          onClick={() => setCostume(null)}
                          className="-mr-0.5 -mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <XIcon className="size-3.5" />
                        </button>
                      </div>
                      <div className="line-clamp-2 text-xs font-medium leading-snug" title={costumeName(recipe.costume)}>
                        {costumeName(recipe.costume)}
                      </div>
                      {costumeViews.length > 0 && <Select
                        value={costumeViews.find((view) => view.id === recipe.costume?.selectedView)?.id || costumeViews.find((view) => view.id === 'front')?.id || costumeViews[0].id}
                        disabled={uploadingSlot !== null || randomizingSlot !== null}
                        onValueChange={(value) => {
                          if (recipe.costume && uploadingSlot === null && randomizingSlot === null) setCostume(selectCostumeView(recipe.costume, value))
                        }}
                      >
                        <SelectTrigger aria-label={t('已选服装视角')} className="h-8 w-full text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>{costumeViews.map((view) => <SelectItem key={view.id} value={view.id}>{term(view.label)}</SelectItem>)}</SelectContent>
                      </Select>}
                    </div>
                  </>
                ) : (
                  <>
                    <Link
                      to="/costumes"
                      className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <div className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <ShirtIcon className="size-4" />
                      </div>
                      <span className="truncate text-xs">{t('+ 选服装')}</span>
                    </Link>
                    <Button type="button" variant="ghost" size="sm" aria-label={t('上传服装参考图')} aria-describedby={showReferenceErrors && missingReferences.includes('服装') ? 'reference-errors' : undefined} aria-busy={uploadingSlot === 'costume'} disabled={uploadingSlot !== null || randomizingSlot !== null} className="h-12 shrink-0 border-l px-2 text-xs" onClick={() => { uploadSlotRef.current = 'costume'; slotInputRef.current?.click() }}>
                      {uploadingSlot === 'costume' ? <LoaderCircleIcon className="size-3.5 animate-spin motion-reduce:animate-none" /> : <ImagePlusIcon className="size-3.5" />}
                      {uploadingSlot === 'costume' ? t('处理中') : t('上传')}
                    </Button>
                  </>
                )}
                {randomControls('costume', '服装')}
              </div>
                </>
              )}

              {/* 姿势槽 */}
              <div className={`relative flex min-w-0 flex-wrap items-start gap-2.5 rounded-xl bg-background p-2.5 ${showReferenceErrors && missingReferences.includes('姿势') ? 'ring-1 ring-destructive' : ''}`}>
                {recipe.pose ? (
                  <>
                    <button type="button" aria-label={t('放大姿势参考图')} className="shrink-0 cursor-zoom-in overflow-hidden rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-ring" onClick={() => {
                      const item = recipe.pose
                      if (item) setZoomImageUrl(referenceImageUrl(poseImagePath(item)))
                    }}>
                      <img
                        src={referenceImageUrl(poseThumbPath(recipe.pose))}
                        alt={poseName(recipe.pose)}
                        className="h-12 w-10 shrink-0 rounded-lg object-cover"
                      />
                    </button>
                    <div className="flex min-h-12 min-w-0 flex-1 flex-col justify-between gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span className="shrink-0 text-[11px] text-muted-foreground">{t('姿势')}</span>
                          {recipe.pose.source !== 'upload' && (
                            <div
                              role="group"
                              aria-label={t('切换素体白模或深度图')}
                              className="inline-flex shrink-0 items-center rounded-md border border-border/70 bg-muted/70 p-0.5 text-[10px] leading-none"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  if (recipe.pose?.useDepth) toggleRecipePoseDepth()
                                }}
                                className={`rounded px-1.5 py-0.5 font-medium transition ${
                                  !recipe.pose.useDepth
                                    ? 'bg-background text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground'
                                }`}
                              >
                                {t('白模')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!recipe.pose?.useDepth) toggleRecipePoseDepth()
                                }}
                                className={`rounded px-1.5 py-0.5 font-medium transition ${
                                  recipe.pose.useDepth
                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground'
                                }`}
                              >
                                {t('深度')}
                              </button>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label={t('清除姿势参考图')}
                          onClick={() => setPose(null)}
                          className="-mr-0.5 -mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <XIcon className="size-3.5" />
                        </button>
                      </div>
                      <div
                        className="line-clamp-2 text-xs font-medium leading-snug"
                        title={recipe.pose.角度 ? `${poseName(recipe.pose)} · ${term(recipe.pose.角度)}` : poseName(recipe.pose)}
                      >
                        {recipe.pose.角度 ? `${poseName(recipe.pose)} · ${term(recipe.pose.角度)}` : poseName(recipe.pose)}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <Link
                      to="/poses"
                      className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <div className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <PersonStandingIcon className="size-4" />
                      </div>
                      <span className="truncate text-xs">{t('+ 选姿势')}</span>
                    </Link>
                    <Button type="button" variant="ghost" size="sm" aria-label={t('上传姿势参考图')} aria-describedby={showReferenceErrors && missingReferences.includes('姿势') ? 'reference-errors' : undefined} aria-busy={uploadingSlot === 'pose'} disabled={uploadingSlot !== null || randomizingSlot !== null} className="h-12 shrink-0 border-l px-2 text-xs" onClick={() => { uploadSlotRef.current = 'pose'; slotInputRef.current?.click() }}>
                      {uploadingSlot === 'pose' ? <LoaderCircleIcon className="size-3.5 animate-spin motion-reduce:animate-none" /> : <ImagePlusIcon className="size-3.5" />}
                      {uploadingSlot === 'pose' ? t('处理中') : t('上传')}
                    </Button>
                  </>
                )}
                {randomControls('pose', '姿势')}
              </div>
            </div>

            {/* 附加参考图列表 + 可视化拖拽/粘贴上传框 */}
            <div className="space-y-2 pt-1">
              {extraImages.length > 0 && (
                <div className="grid min-w-0 grid-cols-1 gap-2 @min-[42rem]/section:grid-cols-3">
                  {extraImages.map((img, idx) => (
                    <div
                      key={img.id}
                      className="flex items-center gap-2 rounded-xl border border-border/60 bg-background p-1.5"
                    >
                      <img
                        src={img.url}
                        alt={img.name}
                        className="h-11 w-9 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] text-muted-foreground">{t('附图 #')}{idx + 1}</div>
                        <input
                          type="text"
                          value={img.name}
                          onChange={(e) => updateExtraImageName(img.id, e.target.value)}
                          placeholder={t('备注(如:配饰/背景)')}
                          className="w-full truncate bg-transparent text-xs font-medium outline-none focus:underline"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeExtraImage(img.id)}
                        className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {activeProvider === 'pixai' && <p className="text-xs text-muted-foreground">{isCharacterMode ? t('PixAI 角色卡模式需要角色卡与姿势各一张，按此顺序上传，不发送拼图。') : t('PixAI 需要人像、服装、姿势各一张，按此顺序上传，不发送拼图。')}{extraImages.length > 0 ? t('请先移除上方附加图后生成。') : t('附加图已禁用，请使用各槽位的上传按钮。')}</p>}
              {/* 显式虚线上传/拖拽/粘贴提示区 */}
              {activeProvider !== 'pixai' && <>
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-3 py-2.5 text-center transition sm:flex-row sm:justify-between ${
                  isDragging
                    ? 'border-primary bg-primary/8 text-primary'
                    : 'border-border bg-background/60 text-muted-foreground hover:border-primary/50 hover:bg-background hover:text-foreground'
                }`}
              >
                <div className="flex items-center gap-2 text-xs">
                  <ImagePlusIcon className="size-4 shrink-0" />
                  <span>
                    {isDragging
                      ? t('松开鼠标添加附加参考图')
                      : t('添加附加参考图：点击上传、拖拽图片至此，或直接按 Ctrl+V / ⌘V 粘贴')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowUrlInput((s) => !s)
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
                >
                  <LinkIcon className="size-3" />
                  {t('输入图片 URL')}
                </button>
              </div>

              {showUrlInput && (
                <div className="flex items-center gap-2">
                  <Input
                    value={extraUrlInput}
                    onChange={(e) => setExtraUrlInput(e.target.value)}
                    placeholder={t('粘贴 https://... 图片地址')}
                    className="bg-background text-xs"
                    onKeyDown={(e) => e.key === 'Enter' && handleAddUrl()}
                  />
                  <Button size="sm" onClick={handleAddUrl}>
                    {t('添加')}
                  </Button>
                </div>
              )}
              </>}
            </div>
          </Section>

          {/* 2. 协议、模型与可折叠高级参数 */}
          <Section
            title={t('2. 模型与参数')}
            actions={
              <Button variant="ghost" size="sm" onClick={() => setShowAdvanced((v) => !v)}>
                <SlidersHorizontalIcon className="size-3.5" />
                {t('高级参数')}
                {showAdvanced ? (
                  <ChevronUpIcon className="size-3.5" />
                ) : (
                  <ChevronDownIcon className="size-3.5" />
                )}
              </Button>
            }
          >
            <Field label={t('接口协议')}>
              <Select
                value={activeProvider}
                onValueChange={(v) => updateApiConfig({ activeProvider: v as ImageProviderId })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROVIDER_LIST.map((pid) => (
                    <SelectItem key={pid} value={pid}>
                      {t(PROVIDER_META[pid].name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {activeProvider === 'comfyui' ? (
              <Field label={t('工作流模板 (API 格式)')}>
                <div className="space-y-2">
                  <Select
                    value={apiConfig.comfyuiParams.workflowPreset}
                    onValueChange={(v) =>
                      handleSelectComfyPreset(v as ComfyUiParams['workflowPreset'])
                    }
                  >
                    <SelectTrigger className="w-full text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(COMFYUI_WORKFLOW_TEMPLATES) as ComfyPresetId[]).map((key) => (
                        <SelectItem key={key} value={key} className="text-xs">
                          {t(COMFYUI_WORKFLOW_TEMPLATES[key].label)}
                        </SelectItem>
                      ))}
                      <SelectItem value="custom" className="text-xs">
                        {t('自定义工作流 (已导入 JSON)')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      ref={comfyFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleComfyFileUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => comfyFileInputRef.current?.click()}
                    >
                      <FileUpIcon className="size-3.5" />
                      {t('导入 .json')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => setShowComfyJsonModal(true)}
                    >
                      <CodeXmlIcon className="size-3.5" />
                      {t('编辑 JSON')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => void handleExportComfyJson()}
                    >
                      <DownloadIcon className="size-3.5" />
                      {t('导出 .json')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={handleCheckComfy}
                      disabled={checkingComfy}
                    >
                      {checkingComfy ? (
                        <LoaderCircleIcon className="size-3.5 animate-spin" />
                      ) : (
                        <ScanSearchIcon className="size-3.5" />
                      )}
                      {t('检测本机模型')}
                    </Button>
                  </div>
                  {comfyCheck && (
                    <div
                      className={`space-y-1 rounded-xl border px-3 py-2 text-[11px] leading-relaxed ${
                        comfyCheck.ok
                          ? 'border-emerald-500/40 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300'
                          : 'border-destructive/40 bg-destructive/10 text-destructive'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold">
                        {comfyCheck.ok ? (
                          <CircleCheckIcon className="size-3.5" />
                        ) : (
                          <CircleAlertIcon className="size-3.5" />
                        )}
                        {comfyCheck.ok ? t('工作流与本机模型/节点匹配，可以生成') : t('检测未通过')}
                      </div>
                      {comfyCheck.info && <div className="opacity-80">{comfyCheck.info}</div>}
                      {comfyCheck.errors.map((m, i) => (
                        <div key={`e${i}`} className="whitespace-pre-wrap break-all">
                          • {m}
                        </div>
                      ))}
                      {comfyCheck.fixes.map((m, i) => (
                        <div key={`f${i}`} className="break-all">
                          ✓ {m}
                        </div>
                      ))}
                      {comfyCheck.warnings.map((m, i) => (
                        <div key={`w${i}`} className="break-all opacity-80">
                          ! {m}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Field>
            ) : (
              <>
                <Field label={t('模型 ID')}>
                  <Select
                    value={providerCfg.model}
                    onValueChange={(v) => updateProviderConfig(activeProvider, { model: v })}
                  >
                    <SelectTrigger className="w-full font-mono text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {providerMeta.models.map((m) => (
                        <SelectItem key={m.value} value={m.value} className="font-mono text-xs">
                          {t(m.label)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                {providerCfg.model === 'custom' && (
                  <Field label={t('自定义模型 ID')}>
                    <Input
                      value={providerCfg.customModel}
                      onChange={(e) =>
                        updateProviderConfig(activeProvider, { customModel: e.target.value })
                      }
                      placeholder={t('输入模型 ID')}
                      className="bg-background font-mono text-xs"
                    />
                  </Field>
                )}
              </>
            )}

            {activeProvider === 'pixai' && <>
              <Field label={t('输出比例')}>
                <Select value={apiConfig.pixaiParams.aspectRatio} onValueChange={(value) => updatePixAiParams({ aspectRatio: value as PixAiParams['aspectRatio'] })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{['1:1', '2:3', '3:2', '3:4', '4:3', '3:5', '5:3', '9:16', '16:9', '1:3', '3:1'].map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label={t('分辨率')}>
                <Select value={apiConfig.pixaiParams.size} onValueChange={(value) => updatePixAiParams({ size: value as PixAiParams['size'] })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{['1k', '1.5k'].map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label={t('生成模式')} hint={t('可用模式取决于模型和账号，不支持时会显示接口错误')}>
                <Select value={apiConfig.pixaiParams.mode} onValueChange={(value) => updatePixAiParams({ mode: value as PixAiParams['mode'] })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{(providerCfg.model === PIXAI_FLASH_MODEL ? ['default'] : ['default', 'pro', 'ultra']).map((value) => <SelectItem key={value} value={value}>{value === 'default' ? t('模型默认') : value}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              {showAdvanced && <>
                {providerCfg.model !== PIXAI_FLASH_MODEL ? <Field label={t('负向提示词')}><Textarea value={apiConfig.pixaiParams.negativePrompt} onChange={(e) => updatePixAiParams({ negativePrompt: e.target.value })} /></Field> : <p className="text-xs text-muted-foreground">{t('Flash 不使用负向提示词。')}</p>}
                <Field label={t('Seed（留空为随机）')}><Input type="number" step="1" value={apiConfig.pixaiParams.seed ?? ''} onChange={(e) => updatePixAiParams({ seed: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
              </>}
            </>}

            {activeProvider === 'modelscope' && <>
              <Field label={t('输出尺寸 (size)')}>
                <Select value={apiConfig.modelscopeParams.size} onValueChange={(value) => updateModelScopeParams({ size: value as ModelScopeParams['size'] })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1328x1328">1328x1328（1:1）</SelectItem>
                    <SelectItem value="1584x1056">1584x1056（3:2）</SelectItem>
                    <SelectItem value="1056x1584">1056x1584（2:3）</SelectItem>
                    <SelectItem value="1472x1140">1472x1140（4:3）</SelectItem>
                    <SelectItem value="1140x1472">1140x1472（3:4）</SelectItem>
                    <SelectItem value="1664x928">1664x928（16:9）</SelectItem>
                    <SelectItem value="928x1664">928x1664（9:16）</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              {showAdvanced && <>
                <Field label={t('生成数量 (n)')} hint={t('每次任务返回的图片数量')}>
                  <Select value={String(apiConfig.modelscopeParams.n || 1)} onValueChange={(value) => updateModelScopeParams({ n: Number(value) })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>{[1, 2, 3, 4].map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field label={t('负向提示词')}><Textarea value={apiConfig.modelscopeParams.negativePrompt} onChange={(e) => updateModelScopeParams({ negativePrompt: e.target.value })} /></Field>
                <Field label={t('Seed（留空为随机）')}><Input type="number" step="1" value={apiConfig.modelscopeParams.seed ?? ''} onChange={(e) => updateModelScopeParams({ seed: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
              </>}
            </>}

            <Field label={t('画风预设')}>
              <Select
                value={apiConfig.stylePreset}
                onValueChange={(v) => updateApiConfig({ stylePreset: v })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STYLE_PRESETS).map(([key, info]) => (
                    <SelectItem key={key} value={key}>
                      {t(info.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {activeProvider === 'comfyui' && (
              <>
                {!parsedComfyNodes.valid && (
                  <div className="col-span-full rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {parsedComfyNodes.error}
                  </div>
                )}

                <Field label={t('人像图节点 (LoadImage)')}>
                  <Select
                    value={apiConfig.comfyuiParams.portraitNodeId}
                    onValueChange={(v) => updateComfyUiParams({ portraitNodeId: v })}
                  >
                    <SelectTrigger className="w-full text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('不绑定')}</SelectItem>
                      {parsedComfyNodes.imageNodes.map((n) => (
                        <SelectItem key={n.id} value={n.id} className="text-xs">
                          #{n.id} {n.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label={t('服装图节点 (LoadImage)')}>
                  <Select
                    value={apiConfig.comfyuiParams.costumeNodeId}
                    onValueChange={(v) => updateComfyUiParams({ costumeNodeId: v })}
                  >
                    <SelectTrigger className="w-full text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('不绑定')}</SelectItem>
                      {parsedComfyNodes.imageNodes.map((n) => (
                        <SelectItem key={n.id} value={n.id} className="text-xs">
                          #{n.id} {n.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label={t('姿势图节点 (LoadImage)')}>
                  <Select
                    value={apiConfig.comfyuiParams.poseNodeId}
                    onValueChange={(v) => updateComfyUiParams({ poseNodeId: v })}
                  >
                    <SelectTrigger className="w-full text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('不绑定')}</SelectItem>
                      {parsedComfyNodes.imageNodes.map((n) => (
                        <SelectItem key={n.id} value={n.id} className="text-xs">
                          #{n.id} {n.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label={t('正向提示词节点 (Prompt)')}>
                  <Select
                    value={apiConfig.comfyuiParams.promptNodeId}
                    onValueChange={(v) => updateComfyUiParams({ promptNodeId: v })}
                  >
                    <SelectTrigger className="w-full text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('保留工作流原提示词')}</SelectItem>
                      {parsedComfyNodes.promptNodes.map((n) => (
                        <SelectItem key={n.id} value={n.id} className="text-xs">
                          #{n.id} {n.title} ({n.field})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </>
            )}

            {activeProvider === 'comfyui' && showAdvanced && <WorkflowParameters onPreview={setZoomImageUrl} onUploadingChange={setUploadingSlot} />}

            {/* 展开的高级协议专属参数 */}
            {showAdvanced && (
              <>
                {activeProvider === 'gemini' && (
                  <>
                    <Field label={t('Gemini 协议模式')}>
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
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('宽高比 (aspectRatio)')}>
                      <Select
                        value={apiConfig.geminiParams.aspectRatio}
                        onValueChange={(v) =>
                          updateGeminiParams({ aspectRatio: v as GeminiParams['aspectRatio'] })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="3:4">3:4</SelectItem>
                          <SelectItem value="9:16">9:16</SelectItem>
                          <SelectItem value="1:1">1:1</SelectItem>
                          <SelectItem value="4:3">4:3</SelectItem>
                          <SelectItem value="16:9">16:9</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('分辨率 (imageSize)')}>
                      <Select
                        value={apiConfig.geminiParams.imageSize}
                        onValueChange={(v) =>
                          updateGeminiParams({ imageSize: v as GeminiParams['imageSize'] })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1K">1K</SelectItem>
                          <SelectItem value="2K">2K</SelectItem>
                          <SelectItem value="4K">4K</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                  </>
                )}

                {activeProvider === 'gpt' && (
                  <>
                    <Field label={t('调用端点 (endpointMode)')}>
                      <Select
                        value={apiConfig.gptParams.endpointMode}
                        onValueChange={(v) =>
                          updateGptParams({ endpointMode: v as GptParams['endpointMode'] })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="images_edits_json">/v1/images/edits (JSON)</SelectItem>
                          <SelectItem value="responses">/v1/responses</SelectItem>
                          <SelectItem value="chat">/v1/chat/completions</SelectItem>
                          <SelectItem value="images_edits">/v1/images/edits (Multipart)</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    {apiConfig.gptParams.endpointMode !== 'chat' && (
                      <GptSizeFields model={gptModel} size={apiConfig.gptParams.size} onChange={size => updateGptParams({ size })} />
                    )}
                    <Field label={t('渲染质量 (quality)')}>
                      <Select
                        value={apiConfig.gptParams.quality}
                        onValueChange={(v) => updateGptParams({ quality: v as GptParams['quality'] })}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="high">high</SelectItem>
                          <SelectItem value="xhigh">xhigh</SelectItem>
                          <SelectItem value="max">max</SelectItem>
                          <SelectItem value="medium">medium</SelectItem>
                          <SelectItem value="low">low</SelectItem>
                          <SelectItem value="auto">auto</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('参考还原度 (input_fidelity)')} hint={supportsInputFidelity ? undefined : t('当前模型使用默认参考还原度，无需设置此参数。')}>
                      <Select
                        disabled={!supportsInputFidelity}
                        value={apiConfig.gptParams.inputFidelity}
                        onValueChange={(v) =>
                          updateGptParams({ inputFidelity: v as GptParams['inputFidelity'] })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="high">high</SelectItem>
                          <SelectItem value="low">low</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('背景模式 (background)')}>
                      <Select
                        value={apiConfig.gptParams.background}
                        onValueChange={(v) =>
                          updateGptParams({ background: v as GptParams['background'] })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">auto</SelectItem>
                          <SelectItem value="transparent">transparent</SelectItem>
                          <SelectItem value="opaque">opaque</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('图片格式 (output_format)')}>
                      <Select
                        value={apiConfig.gptParams.outputFormat}
                        onValueChange={(v) =>
                          updateGptParams({ outputFormat: v as GptParams['outputFormat'] })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="png">png</SelectItem>
                          <SelectItem value="webp">webp</SelectItem>
                          <SelectItem value="jpeg">jpeg</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                  </>
                )}

                {activeProvider === 'qwen' && (
                  <>
                    <Field label={t('输出尺寸 (size)')}>
                      <Select
                        value={apiConfig.qwenParams.size}
                        onValueChange={(v) => updateQwenParams({ size: v as QwenParams['size'] })}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1024*1536">1024*1536</SelectItem>
                          <SelectItem value="928*1664">928*1664</SelectItem>
                          <SelectItem value="1328*1328">1328*1328</SelectItem>
                          <SelectItem value="1664*928">1664*928</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('提示词扩写 (prompt_extend)')}>
                      <div className="flex h-9 items-center justify-between rounded-xl border bg-background px-3">
                        <span className="text-xs text-muted-foreground">
                          {apiConfig.qwenParams.promptExtend ? t('开启') : t('关闭')}
                        </span>
                        <Switch
                          checked={apiConfig.qwenParams.promptExtend}
                          onCheckedChange={(v) => updateQwenParams({ promptExtend: v })}
                        />
                      </div>
                    </Field>
                    <Field label={t('反向提示词 (negative_prompt)')}>
                      <Input
                        value={apiConfig.qwenParams.negativePrompt}
                        onChange={(e) => updateQwenParams({ negativePrompt: e.target.value })}
                        placeholder={t('低分辨率，多余手指，扭曲')}
                        className="bg-background text-xs"
                      />
                    </Field>
                  </>
                )}

                {activeProvider === 'doubao' && (
                  <>
                    <Field label={t('输出尺寸 (size)')}>
                      <Select
                        value={apiConfig.doubaoParams.size}
                        onValueChange={(v) =>
                          updateDoubaoParams({ size: v as DoubaoParams['size'] })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1728x2304">1728x2304</SelectItem>
                          <SelectItem value="2K">2K</SelectItem>
                          <SelectItem value="4K">4K</SelectItem>
                          <SelectItem value="1440x2560">1440x2560</SelectItem>
                          <SelectItem value="2048x2048">2048x2048</SelectItem>
                          <SelectItem value="2560x1440">2560x1440</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('组图模式 (sequential)')}>
                      <Select
                        value={apiConfig.doubaoParams.sequentialImageGeneration}
                        onValueChange={(v) =>
                          updateDoubaoParams({
                            sequentialImageGeneration:
                              v as DoubaoParams['sequentialImageGeneration'],
                          })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="disabled">{t('disabled (单张)')}</SelectItem>
                          <SelectItem value="auto">{t('auto (组图)')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('返回格式 (response_format)')}>
                      <Select
                        value={apiConfig.doubaoParams.responseFormat}
                        onValueChange={(v) =>
                          updateDoubaoParams({
                            responseFormat: v as DoubaoParams['responseFormat'],
                          })
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="b64_json">b64_json</SelectItem>
                          <SelectItem value="url">url</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                  </>
                )}

                {activeProvider === 'comfyui' && (
                  <>
                    <Field label={t('三合一拼图节点 (可选)')}>
                      <Select
                        value={apiConfig.comfyuiParams.stitchedNodeId}
                        onValueChange={(v) => updateComfyUiParams({ stitchedNodeId: v })}
                      >
                        <SelectTrigger className="w-full text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{t('不绑定')}</SelectItem>
                          {parsedComfyNodes.imageNodes.map((n) => (
                            <SelectItem key={n.id} value={n.id} className="text-xs">
                              #{n.id} {n.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={t('最长等待时间（秒）')}>
                      <Input
                        type="number"
                        min={60}
                        step={60}
                        value={apiConfig.comfyuiParams.timeoutSec}
                        onChange={(e) =>
                          updateComfyUiParams({ timeoutSec: Math.max(60, Number(e.target.value) || 600) })
                        }
                        className="bg-background text-xs"
                      />
                    </Field>
                    <Field label={t('随机种子 (seed)')}>
                      <div className="flex h-9 items-center justify-between rounded-xl border bg-background px-3">
                        <span className="text-xs text-muted-foreground">
                          {apiConfig.comfyuiParams.randomizeSeed ? t('每次随机种子') : t('固定工作流种子')}
                        </span>
                        <Switch
                          checked={apiConfig.comfyuiParams.randomizeSeed}
                          onCheckedChange={(v) => updateComfyUiParams({ randomizeSeed: v })}
                        />
                      </div>
                    </Field>
                  </>
                )}

                {activeProvider !== 'comfyui' && activeProvider !== 'pixai' && (
                  <>
                    <Field label={t('图片传参方式')}>
                      <Select
                        value={apiConfig.imagePassMode}
                        onValueChange={(v) => updateApiConfig({ imagePassMode: v as ImagePassMode })}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="url">URL</SelectItem>
                          <SelectItem value="base64">Base64</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field label={t('附带合成拼图')}>
                      <div className="flex h-9 items-center justify-between rounded-xl border bg-background px-3">
                        <span className="text-xs text-muted-foreground">
                          {apiConfig.sendStitchedSheet ? t('同时发送拼图') : t('仅发单图序列')}
                        </span>
                        <Switch
                          checked={apiConfig.sendStitchedSheet}
                          onCheckedChange={(v) => updateApiConfig({ sendStitchedSheet: v })}
                        />
                      </div>
                    </Field>
                  </>
                )}
              </>
            )}
          </Section>

          {/* 3. 提示词与生成按钮 */}
          <Section
            title={t('3. 提示词 (Prompt)')}
            className="@lg/section:grid-cols-1"
            actions={
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => setCustomPrompt(null)}>
                  <RotateCcwIcon className="size-3.5" />
                  {t('重置')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void navigator.clipboard.writeText(prompt)
                    toast.success(t('已复制'))
                  }}
                >
                  <CopyIcon className="size-3.5" />
                  {t('复制')}
                </Button>
              </div>
            }
          >
            <Textarea
              value={prompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              rows={5}
              className="bg-background font-mono text-xs leading-relaxed"
            />
          </Section>

          {/* 吸底悬浮生成操作栏：无论滚动到哪一步都能一键点击生成 */}
          <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-lg backdrop-blur-md">
            <GenerationControls
              onGenerate={handleGenerate}
              disabled={!hydrated || !!activeTask || isGenerating || uploadingSlot !== null}
            />
          </div>
        </div>

        {/* 右栏：专注展示 AI 生成结果与生成状态（桌面端吸顶跟随） */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-16 lg:col-span-5 lg:self-start">
          <Section
            title={t('生成结果')}
            className="@lg/section:grid-cols-1"
            actions={
              previewUrl && !isGenerating ? (
                <Button variant="outline" size="sm" asChild>
                  <a href={previewUrl} download="image.png">
                    <DownloadIcon className="size-3.5" />
                    {t('下载图片')}
                  </a>
                </Button>
              ) : null
            }
          >
            {previewResult && !isGenerating && <Button className="min-h-11" variant="outline" onClick={() => setComparisonResult(previewResult)}>{t('对比参考')}</Button>}
            <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-2xl bg-background p-4 sm:min-h-[460px]">
              {isGenerating ? (
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <LoaderCircleIcon className="size-6 animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-semibold">{t('正在生成角色图…')}</div>
                    {generatingModel && (
                      <Badge variant="secondary" className="font-mono text-[11px]">
                        {generatingModel}
                      </Badge>
                    )}
                    {generationProgress && (
                      <div className="w-56 max-w-full space-y-1.5 pt-1">
                        <div className="text-xs text-foreground/80">{t(generationProgress.message)}</div>
                        {generationProgress.connection && <p className="text-xs text-muted-foreground">{t('连接：')}{t({connecting: 'WebSocket 连接中', connected: 'WebSocket 已连接', reconnecting: 'WebSocket 重连中，HTTP 保底跟踪', degraded: 'WebSocket 暂不可用，HTTP 保底跟踪'}[generationProgress.connection])}</p>}
                        {generationProgress.percent !== undefined && (
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${generationProgress.percent}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                    <p className="pt-1 text-xs text-muted-foreground">
                      {t('切换页面不会中断当前任务')}
                    </p>
                  </div>
                </div>
              ) : generationError ? (
                <div className="flex max-w-md flex-col items-center gap-2 text-center">
                  <CircleAlertIcon className="size-7 text-destructive" />
                  <div className="text-sm font-semibold text-destructive">{t('生成失败')}</div>
                  <p className="whitespace-pre-wrap break-all text-left text-xs leading-relaxed text-muted-foreground">
                    {t(generationError)}
                  </p>
                  {previewUrl && (
                    <Button variant="ghost" size="sm" onClick={() => setZoomImageUrl(previewUrl)}>
                      {t('查看上一张结果')}
                    </Button>
                  )}
                </div>
              ) : previewUrl ? (
                <button type="button" aria-label={t('放大生成结果')} onClick={() => setZoomImageUrl(previewUrl)} className="cursor-zoom-in rounded-xl focus-visible:outline-2 focus-visible:outline-ring"><img src={previewUrl} alt={t('生成结果')} className="max-h-[480px] w-auto rounded-xl object-contain transition hover:opacity-95" /></button>
              ) : (
                <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                  <SparklesIcon className="size-7 opacity-35" />
                  <span className="text-xs">{t('点击「生成角色图」后在此处展示生成结果')}</span>
                </div>
              )}
            </div>
          </Section>
          {activeTask && <Section title={t('待确认任务')} className="@lg/section:grid-cols-1">
            <p className="break-all text-xs">{activeTask.task ? t('任务 {id}：刷新后查询原任务，不重复提交。', { id: activeTask.task.provider === 'pixai' ? activeTask.task.taskId : activeTask.task.promptId }) : t('提交结果未知或提交前被中断，请核对后端队列；不会自动重试提交。')}</p>
            {!activeTask.task && activeTask.provider === 'pixai' && <div className="flex flex-wrap gap-2">
              <Input aria-label={t('PixAI 任务编号')} placeholder={t('已确认的 PixAI 任务编号')} value={recoveryTaskId} onChange={(e) => setRecoveryTaskId(e.target.value)} />
              <Button disabled={isGenerating || !recoveryTaskId.trim()} onClick={() => void recoverPixAiTask(recoveryTaskId)}>{t('按编号恢复（只查询）')}</Button>
            </div>}
            <div className="flex flex-wrap gap-2">
              <Button disabled={isGenerating || !activeTask.task} onClick={() => void resumeGeneration()}>{t('恢复跟踪')}</Button>
              <Button variant="outline" disabled={!isGenerating} onClick={() => void stopTracking()}>{t('暂停跟踪（保留记录）')}</Button>
              <Button variant="outline" disabled={isGenerating} onClick={() => void abandonTask()}>{t('放弃记录（不取消服务器任务）')}</Button>
            </div>
          </Section>}
        </div>
      </div>

      {/* 生成历史记录 */}
      {history.length > 0 && (
        <Section
          title={t('生成记录 ({n})', { n: history.length })}
          className="grid-cols-2 @lg/section:grid-cols-3 @3xl/section:grid-cols-4"
          actions={
            <Button variant="ghost" size="sm" onClick={clearHistory}>
              <Trash2Icon className="size-3.5" />
              {t('清空')}
            </Button>
          }
        >
          {history.map((h) => (
            <div
              key={h.id}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl bg-background p-2"
            >
              <div className="relative aspect-3/4 overflow-hidden rounded-xl bg-muted">
                <button type="button" aria-label={t('查看生成记录：{name}', { name: h.recipeSummary })} onClick={() => setZoomImageUrl(h.imageUrl)} className="block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-ring">
                <img
                  src={h.imageUrl}
                  alt={h.recipeSummary}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
                <span className="absolute bottom-1.5 left-1.5 max-w-[calc(100%-12px)] truncate rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-white">
                  {h.model}
                </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeHistoryItem(h.id)
                  }}
                  title={t('删除此记录')}
                  className="absolute top-1.5 right-1.5 rounded-full bg-black/65 p-1 text-white opacity-85 transition hover:bg-destructive hover:opacity-100"
                >
                  <XIcon className="size-3" />
                </button>
              </div>

              <div className="mt-2 space-y-1.5 px-0.5">
                <div className="truncate text-xs font-medium">{h.recipeSummary}</div>
                <Button variant="outline" className="min-h-11 w-full" onClick={() => setComparisonResult(h)}>{t('对比参考')}</Button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomPrompt(h.prompt)
                      toast.success(t('已恢复该图提示词'))
                    }}
                    className="flex h-7 items-center justify-center rounded-lg bg-muted text-[11px] font-medium whitespace-nowrap text-foreground transition hover:bg-muted/70"
                  >
                    {t('复用词')}
                  </button>
                  <a
                    href={h.imageUrl}
                    download={`character-${h.id}.png`}
                    className="flex h-7 items-center justify-center rounded-lg bg-primary/10 text-[11px] font-medium whitespace-nowrap text-primary transition hover:bg-primary/20"
                  >
                    {t('下载')}
                  </a>
                </div>
              </div>
            </div>
          ))}
        </Section>
      )}

      <ReferenceComparisonDialog result={comparisonResult} open={comparisonResult !== null} onOpenChange={(open) => !open && setComparisonResult(null)} />
      {/* 生成结果全屏放大灯箱 */}
      <ImageViewer imageUrl={zoomImageUrl || ''} open={Boolean(zoomImageUrl)} onOpenChange={(open) => !open && setZoomImageUrl(null)} />

      {/* 参考拼图独立弹窗（不占用主画布） */}
      <Dialog open={Boolean(stitchModalUrl)} onOpenChange={(o) => !o && setStitchModalUrl(null)}>
        <DialogContent className="max-h-[90dvh] w-[95vw] max-w-3xl overflow-y-auto p-4 sm:max-w-3xl">
          <DialogHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pr-8">
            <DialogTitle className="text-base">{t('参考图拼合卡片')}</DialogTitle>
            {stitchModalUrl && (
              <Button size="sm" variant="outline" asChild>
                <a href={stitchModalUrl} download="reference-sheet.jpg">
                  <DownloadIcon className="size-3.5" />
                  {t('下载拼图')}
                </a>
              </Button>
            )}
          </DialogHeader>
          {stitchModalUrl && (
            <div className="mt-2 flex items-center justify-center overflow-hidden rounded-xl bg-muted p-2">
              <img
                src={stitchModalUrl}
                alt={t('参考拼图')}
                className="max-h-[70dvh] w-auto rounded-lg object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ComfyUI API 工作流 JSON 编辑器弹窗 */}
      <Dialog open={showComfyJsonModal} onOpenChange={setShowComfyJsonModal}>
        <DialogContent className="max-h-[90dvh] w-[95vw] max-w-3xl overflow-y-auto p-4 sm:max-w-3xl">
          <DialogHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pr-8">
            <DialogTitle className="text-base">{t('ComfyUI API 工作流 JSON')}</DialogTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const info = parseComfyWorkflowNodes(apiConfig.comfyuiParams.workflowJson)
                if (!info.valid) {
                  toast.error(t(info.error || '工作流 JSON 无效'))
                  return
                }
                const detected = autoDetectComfyMappings(apiConfig.comfyuiParams.workflowJson)
                updateComfyUiParams(detected)
                toast.success(
                  t('已自动重新识别节点：{images} 个图片节点、{prompts} 个提示词节点', { images: info.imageNodes.length, prompts: info.promptNodes.length })
                )
              }}
            >
              {t('自动识别节点')}
            </Button>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            {t('请在 ComfyUI 设置中开启「启用开发模式选项」，点击菜单中的「导出 (API)」获取 JSON 并粘贴于下方。')}
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => void handleExportComfyJson(true)}>{t('导出原始 API')}</Button>
          <Textarea
            value={apiConfig.comfyuiParams.workflowJson}
            onChange={(e) =>
              updateComfyUiParams({
                workflowPreset: 'custom',
                workflowJson: e.target.value,
              })
            }
            rows={18}
            className="font-mono text-xs leading-relaxed"
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
