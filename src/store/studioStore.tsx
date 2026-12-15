import { PIXAI_MODEL, PixAiRejectedError, PixAiTerminalError, resumePixAiTask, } from '@/services/pixai'
import { DEFAULT_API_CONFIG, mergeStoredConfig, shouldEnableProxyByDefault } from './studioConfig'
import { migrateActiveTask, taskHistoryId, type ActiveTask } from '@/lib/generationTask'
import { createContext, type ReactNode, useContext, useEffect, useEffectEvent, useRef, useState } from 'react'
import { toast } from '@/lib/notifications'
import { isNsfwCostume, isNsfwPose } from '@/api/gallery'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useComfyConnection, type ComfyConnectionState } from './useComfyConnection'
import { idbRead, idbWrite } from '@/lib/idbStorage'
import { workflowIdentity } from '@/lib/comfyWorkflowParameters'
import { durableImage, snapshotGeneration } from '@/lib/generationSnapshot'
import { displayReferences } from '@/lib/comparisonReferences'
import { recipeBackup } from '@/lib/recipeImages'
import { characterRecipeErrors, characterReferences, comfyRecipeWorkflowImages, isDualCharacter, isDualPose, restoreRecipe, withCharacterReferences, withRecipePose } from '@/lib/recipeCharacters'
import { randomSlot, type RandomScope, type ReferencePools, type ReferenceSlot } from '@/lib/randomRecipe'
import {
  buildRecipePrompt,
  generateCharacterImage,
  resumeComfyTask,
  ComfyTaskError,
  ComfySubmissionRejectedError,
  type GenerationProgress,
  PROVIDER_META,
  stitchRecipeCanvas,
} from '@/services/aiGenerator'
import type {
  ApiConfig,
  ComfyUiParams,
  CostumeItem,
  DoubaoParams,
  ExtraReferenceImage,
  GeminiParams,
  GenerationHistoryItem,
  GptParams,
  ImageProviderId,
  PortraitItem,
  PoseItem,
  PixAiParams,
  ProviderEndpointConfig,
  QwenParams,
  RecipeState,
  CharacterSlot,
  CharacterMode,
  CharacterLayout,
} from '@/types/gallery'
import { costumeName, portraitStyle, poseName, t, term, tn } from '@/i18n'

const CFG_KEY = 'pose_atlas_api_config_v3'
const RECIPE_KEY = 'pose_atlas_recipe_v3'
const HISTORY_KEY = 'pose_atlas_history_v3'
const TASK_KEY = 'pose_atlas_active_task_v1'
const SAFE_MODE_KEY = 'pose_atlas_safe_mode_v1'

interface StudioContextValue {
  comfyConnection: ComfyConnectionState
  checkComfyConnection: (manual?: boolean) => Promise<void>
  setComfyConnectionVisible: (visible: boolean) => void
  hydrated: boolean
  activeTask: ActiveTask | null
  resumeGeneration: () => Promise<void>
  stopTracking: () => Promise<void>
  abandonTask: () => Promise<void>
  recoverPixAiTask: (taskId: string) => Promise<void>
  recipe: RecipeState
  activeCharacter: CharacterSlot
  setActiveCharacter: (slot: CharacterSlot) => void
  setCharacterMode: (mode: CharacterMode) => void
  setCharacterLayout: (layout: CharacterLayout) => void
  apiConfig: ApiConfig
  history: GenerationHistoryItem[]
  safeMode: boolean
  toggleSafeMode: () => void
  requestUnlockNsfw: (onUnlocked?: () => void) => void
  poseDepthMode: boolean
  setPoseDepthMode: (val: boolean) => void
  toggleRecipePoseDepth: () => void
  // 全局持久化的合成台状态（切换页面不丢失、不断开请求）
  customPrompt: string | null
  setCustomPrompt: (val: string | null) => void
  previewUrl: string
  setPreviewUrl: (url: string) => void
  isGenerating: boolean
  generatingModel: string
  generationProgress: GenerationProgress | null
  generationError: string
  startGeneration: (overridePrompt?: string) => Promise<void>
  refreshStitchPreview: () => Promise<void>
  setPortrait: (item: PortraitItem | null, slot?: CharacterSlot) => void
  setCostume: (item: CostumeItem | null, slot?: CharacterSlot) => void
  setPose: (item: PoseItem | null) => void
  togglePortrait: (item: PortraitItem) => void
  toggleCostume: (item: CostumeItem) => void
  togglePose: (item: PoseItem) => void
  addExtraImage: (item: { name: string; url: string }) => void
  removeExtraImage: (id: string) => void
  updateExtraImageName: (id: string, name: string) => void
  setWorkflowImage: (nodeId: string, image: ExtraReferenceImage | null, identity: string) => void
  clearRecipe: () => void
  randomizeRecipe: (pools: { portraits?: PortraitItem[]; costumes?: CostumeItem[]; poses?: PoseItem[] }) => void
  randomizeSlot: (slot: ReferenceSlot, scope: RandomScope, pools: ReferencePools, expectedId?: string | null, characterSlot?: CharacterSlot) => void
  updateApiConfig: (patch: Partial<ApiConfig>) => void
  updateProviderConfig: (provider: ImageProviderId, patch: Partial<ProviderEndpointConfig>) => void
  updatePixAiParams: (patch: Partial<PixAiParams>) => void
  updateGptParams: (patch: Partial<GptParams>) => void
  updateGeminiParams: (patch: Partial<GeminiParams>) => void
  updateQwenParams: (patch: Partial<QwenParams>) => void
  updateDoubaoParams: (patch: Partial<DoubaoParams>) => void
  updateComfyUiParams: (patch: Partial<ComfyUiParams>) => void
  addHistory: (item: Omit<GenerationHistoryItem, 'id' | 'createdAt'>) => void
  removeHistoryItem: (id: string) => void
  clearHistory: () => void
}

const StudioContext = createContext<StudioContextValue | null>(null)

export function StudioProvider({ children }: { children: ReactNode }) {
  const [recipe, setRecipe] = useState<RecipeState>(() => {
    try {
      const raw = localStorage.getItem(RECIPE_KEY)
      return restoreRecipe(raw ? JSON.parse(raw) : null)
    } catch {
      return restoreRecipe(null)
    }
  })
  const [activeCharacterState, setActiveCharacterState] = useState<CharacterSlot>('a')
  const activeCharacter: CharacterSlot = isDualCharacter(recipe) ? activeCharacterState : 'a'

  const [apiConfig, setApiConfig] = useState<ApiConfig>(() => {
    try {
      const raw = localStorage.getItem(CFG_KEY)
      return raw ? mergeStoredConfig(JSON.parse(raw)) : DEFAULT_API_CONFIG
    } catch {
      return DEFAULT_API_CONFIG
    }
  })

  const [history, setHistory] = useState<GenerationHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })

  const [comfyConnectionVisible, setComfyConnectionVisible] = useState(false)
  const { comfyConnection, checkComfyConnection } = useComfyConnection(apiConfig.providers.comfyui.baseUrl, apiConfig.providers.comfyui.apiKey, comfyConnectionVisible && apiConfig.activeProvider === 'comfyui')

  const [safeMode, setSafeMode] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(SAFE_MODE_KEY)
      return raw === null ? true : raw !== 'false'
    } catch {
      return true
    }
  })
  const [ageGateOpen, setAgeGateOpen] = useState(false)
  const pendingUnlockCbRef = useRef<(() => void) | null>(null)
  const [poseDepthMode, setPoseDepthModeState] = useState<boolean>(() => Boolean(recipe.pose?.useDepth))
  const randomContext = useRef({ recipe, safeMode, poseDepthMode, activeCharacter })
  useEffect(() => { randomContext.current = { recipe, safeMode, poseDepthMode, activeCharacter } }, [recipe, safeMode, poseDepthMode, activeCharacter])

  // 提升到根部 Provider 的生成状态，路由切换不会卸载或中断
  const [customPrompt, setCustomPrompt] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY)
      const list = raw ? JSON.parse(raw) : []
      return list[0]?.imageUrl || ''
    } catch {
      return ''
    }
  })
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatingModel, setGeneratingModel] = useState('')
  const [generationProgress, setGenerationProgress] = useState<GenerationProgress | null>(null)
  const [generationError, setGenerationError] = useState('')
  const isGeneratingRef = useRef(false)
  const [activeTask, setActiveTask] = useState<ActiveTask | null>(null)
  const activeTaskRef = useRef<ActiveTask | null>(null)
  const trackingRef = useRef<AbortController | null>(null)
  const historyRef = useRef(history)
  const historyWrites = useRef<Promise<void>>(Promise.resolve())
  const [idbHydrated, setIdbHydrated] = useState(false)

  // 从 IndexedDB 异步恢复大容量历史记录与含附图的配方
  useEffect(() => {
    let active = true
    Promise.all([
      idbRead<RecipeState>(RECIPE_KEY),
      idbRead<GenerationHistoryItem[]>(HISTORY_KEY),
      idbRead<ActiveTask | null>(TASK_KEY),
    ]).then(([savedRecipe, savedHistory, savedTask]) => {
      if (!active) return
      if (savedRecipe) {
        if (savedRecipe.pose?.useDepth !== undefined) {
          setPoseDepthModeState(Boolean(savedRecipe.pose.useDepth))
        }
        setRecipe(restoreRecipe(savedRecipe))
      }
      if (Array.isArray(savedHistory)) {
        historyRef.current = savedHistory
        setHistory(savedHistory)
        setPreviewUrl((prev) => prev || savedHistory[0]?.imageUrl || '')
      }
      const restoredTask = savedTask ? migrateActiveTask(savedTask) : null
      activeTaskRef.current = restoredTask
      setActiveTask(restoredTask)
      setIdbHydrated(true)
    }).catch(() => { if (active) toast.error(t('无法读取浏览器存储，已暂停生成以保护待确认任务；请恢复存储后刷新')) })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!idbHydrated) return
    void idbWrite(RECIPE_KEY, recipe).catch(() => toast.error(t('配方保存失败，请检查浏览器存储空间')))
    try {
      // 上传图片和附图完整保存在 IndexedDB，轻量备份不包含它们。
      localStorage.setItem(
        RECIPE_KEY,
        JSON.stringify(recipeBackup(recipe))
      )
    } catch {}
  }, [recipe, idbHydrated])

  useEffect(() => {
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify(apiConfig))
    } catch {}
  }, [apiConfig])

  useEffect(() => {
    try {
      localStorage.setItem(SAFE_MODE_KEY, String(safeMode))
    } catch {}
  }, [safeMode])

  const requestUnlockNsfw = (onUnlocked?: () => void) => {
    if (!safeMode) {
      onUnlocked?.()
      return
    }
    pendingUnlockCbRef.current = onUnlocked || null
    setAgeGateOpen(true)
  }

  const confirmUnlockNsfw = () => {
    setSafeMode(false)
    setAgeGateOpen(false)
    toast.success(t('已解锁 18+ 完整图库模式'))
    const cb = pendingUnlockCbRef.current
    pendingUnlockCbRef.current = null
    cb?.()
  }

  const toggleSafeMode = () => {
    if (safeMode) {
      requestUnlockNsfw()
    } else {
      setSafeMode(true)
      toast.success(t('已开启安全模式（已隐藏 18+ 敏感分类）'))
    }
  }

  const setActiveCharacter = (slot: CharacterSlot) => setActiveCharacterState(isDualCharacter(recipe) ? slot : 'a')
  const setCharacterMode = (mode: CharacterMode) => {
    setRecipe((r) => ({ ...r, characterMode: mode }))
    if (mode === 'single') setActiveCharacterState('a')
  }
  const setCharacterLayout = (layout: CharacterLayout) => setRecipe((r) => ({ ...r, characterLayout: layout }))
  const setPortrait = (portrait: PortraitItem | null, slot: CharacterSlot = activeCharacter) => setRecipe((r) => withCharacterReferences(r, slot, { portrait }))
  const setCostume = (costume: CostumeItem | null, slot: CharacterSlot = activeCharacter) => setRecipe((r) => withCharacterReferences(r, slot, { costume }))
  const setPose = (pose: PoseItem | null) => setRecipe((r) => withRecipePose(r, pose))

  const setPoseDepthMode = (val: boolean) => {
    setPoseDepthModeState(val)
    setRecipe((r) => {
      if (!r.pose || r.pose.source === 'upload' || Boolean(r.pose.useDepth) === val) return r
      return { ...r, pose: { ...r.pose, useDepth: val } }
    })
  }

  const toggleRecipePoseDepth = () => {
    const next = !(recipe.pose?.useDepth ?? poseDepthMode)
    setPoseDepthMode(next)
    toast.success(next ? t('已切换姿势图为：深度图 (Depth)') : t('已切换姿势图为：素体白模'))
  }

  const togglePortrait = (item: PortraitItem) => {
    const remove = characterReferences(recipe, activeCharacter).portrait?.id === item.id
    setRecipe((r) => withCharacterReferences(r, activeCharacter, { portrait: remove ? null : item }))
    toast.success(remove ? t('已移除人像') : t('已选人像：{name}', { name: portraitStyle(item) }))
  }
  const toggleCostume = (item: CostumeItem) => {
    const selected = characterReferences(recipe, activeCharacter).costume
    const remove = selected?.id === item.id && (selected.selectedView || 'front') === (item.selectedView || 'front')
    setRecipe((r) => withCharacterReferences(r, activeCharacter, { costume: remove ? null : item }))
    toast.success(remove ? t('已移除服装') : t('已选服装：{name}', { name: costumeName(item) }))
  }
  const togglePose = (item: PoseItem) => {
    const useDepth = item.source === 'upload' ? false : (item.useDepth ?? poseDepthMode)
    const remove = recipe.pose?.id === item.id && Boolean(recipe.pose?.useDepth) === useDepth
    setRecipe((r) => withRecipePose(r, remove ? null : { ...item, useDepth }))
    toast.success(remove ? t('已移除姿势') : t('已选姿势：{name}（{angle}）', { name: poseName(item), angle: `${term(item.角度)}${useDepth ? t(' · 深度图') : ''}` }))
  }

  const addExtraImage = (item: { name: string; url: string }) => {
    const newImg: ExtraReferenceImage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: item.name || '附加参考',
      url: item.url,
    }
    setRecipe((r) => ({
      ...r,
      extraImages: [...(r.extraImages || []), newImg],
    }))
    toast.success(t('已添加附加参考图'))
  }

  const removeExtraImage = (id: string) => {
    setRecipe((r) => ({
      ...r,
      extraImages: (r.extraImages || []).filter((x) => x.id !== id),
    }))
  }

  const updateExtraImageName = (id: string, name: string) => {
    setRecipe((r) => ({
      ...r,
      extraImages: (r.extraImages || []).map((x) => (x.id === id ? { ...x, name } : x)),
    }))
  }

  const setWorkflowImage = (nodeId: string, image: ExtraReferenceImage | null, identity: string) => {
    if (identity !== workflowIdentity(apiConfig.comfyuiParams.workflowJson)) return
    setRecipe((r) => {
      const workflowImages = r.workflowImagesIdentity === identity ? { ...r.workflowImages } : {}
      if (image) workflowImages[nodeId] = image
      else delete workflowImages[nodeId]
      return { ...r, workflowImages, workflowImagesIdentity: identity }
    })
  }

  const activeComfyParams = apiConfig.comfyuiParams
  useEffect(() => {
    if (!idbHydrated) return
    const cp = activeComfyParams
    const identity = workflowIdentity(cp.workflowJson)
    // IndexedDB 恢复与工作流变更同步时清理失效映射。
    // oxlint-disable-next-line react/set-state-in-effect
    setRecipe((r) => {
      const workflowImages = comfyRecipeWorkflowImages(r, cp)
      if (Object.keys(r.workflowImages || {}).length === Object.keys(workflowImages).length && r.workflowImagesIdentity === identity) return r
      return { ...r, workflowImages, workflowImagesIdentity: identity }
    })
  }, [activeComfyParams, idbHydrated, recipe.characterMode])

  const clearRecipe = () => {
    setRecipe(restoreRecipe(null))
    setActiveCharacterState('a')
    toast.success(t('已清空配方'))
  }

  const randomizeRecipe = (pools: { portraits?: PortraitItem[]; costumes?: CostumeItem[]; poses?: PoseItem[] }) => {
    const posePool = safeMode ? (pools.poses || []).filter((p) => !isNsfwPose(p)) : pools.poses || []
    const costumePool = (pools.costumes || []).filter((c) => !c.source && c.一级分类 !== '二次元' && (!safeMode || !isNsfwCostume(c)))
    const portraitPool = pools.portraits || []

    setRecipe((prev) => {
      const eligiblePoses = isDualCharacter(prev) ? posePool.filter(isDualPose) : posePool
      let next = withRecipePose(prev, eligiblePoses.length
        ? { ...eligiblePoses[Math.floor(Math.random() * eligiblePoses.length)], useDepth: poseDepthMode } : prev.pose)
      const slots: CharacterSlot[] = isDualCharacter(next) ? ['a', 'b'] : ['a']
      for (const slot of slots) {
        const previous = characterReferences(next, slot)
        const other = characterReferences(next, slot === 'a' ? 'b' : 'a')
        const portraits = portraitPool.length > 1 ? portraitPool.filter((item) => item.id !== other.portrait?.id) : portraitPool
        next = withCharacterReferences(next, slot, {
          portrait: portraits.length ? portraits[Math.floor(Math.random() * portraits.length)] : previous.portrait,
          costume: costumePool.length ? costumePool[Math.floor(Math.random() * costumePool.length)] : previous.costume,
        })
      }
      return next
    })
    toast.success(safeMode ? t('已随机抽取一套角色配方（安全模式）') : t('已随机抽取一套角色配方'))
  }

  const randomizeSlot = (slot: ReferenceSlot, scope: RandomScope, pools: ReferencePools, expectedId?: string | null, characterSlot?: CharacterSlot) => {
    const current = randomContext.current
    const target = characterSlot ?? current.activeCharacter
    if (slot !== 'pose' && target === 'b' && !isDualCharacter(current.recipe)) {
      toast.info(t('已切回单人模式，本次换样已取消'))
      return
    }
    const selected = { ...current.recipe, ...characterReferences(current.recipe, target) }
    if (expectedId !== undefined && (selected[slot]?.id ?? null) !== expectedId) {
      toast.info(t('参考已更改，本次换样已取消'))
      return
    }
    const next = randomSlot(selected, slot, scope, {
      ...pools,
      costumes: (pools.costumes || []).filter((item) => !current.safeMode || !isNsfwCostume(item)),
      poses: (pools.poses || []).filter((item) => (!current.safeMode || !isNsfwPose(item)) && (!isDualCharacter(current.recipe) || isDualPose(item))),
    }, current.poseDepthMode)
    if (!next) {
      toast.info(scope === 'similar' ? t('没有其他同类素材，可切到“全部”再试') : t('没有其他可用素材'))
      return
    }
    setRecipe((previous) => slot === 'pose' ? withRecipePose(previous, next.pose)
      : withCharacterReferences(previous, target, slot === 'portrait' ? { portrait: next.portrait } : { costume: next.costume }))
    toast.success(t('已更换{slot}，其他参考保持不变', { slot: t({ portrait: '人像', costume: '服装', pose: '姿势' }[slot]) }))
  }

  const updateApiConfig = (patch: Partial<ApiConfig>) => {
    setApiConfig((prev) => {
      const next = { ...prev, ...patch }
      if (patch.activeProvider && patch.useProxy === undefined) {
        next.useProxy = shouldEnableProxyByDefault(patch.activeProvider)
      }
      return next
    })
  }

  const updateProviderConfig = (provider: ImageProviderId, patch: Partial<ProviderEndpointConfig>) => {
    setApiConfig((prev) => ({
      ...prev,
      providers: {
        ...prev.providers,
        [provider]: {
          ...prev.providers[provider],
          ...patch,
        },
      },
      ...(provider === 'pixai' && patch.model ? { pixaiParams: { ...prev.pixaiParams, mode: 'default' as const } } : {}),
    }))
  }

  const updatePixAiParams = (patch: Partial<PixAiParams>) => {
    setApiConfig((prev) => ({ ...prev, pixaiParams: { ...prev.pixaiParams, ...patch } }))
  }

  const updateGptParams = (patch: Partial<GptParams>) => {
    setApiConfig((prev) => ({ ...prev, gptParams: { ...prev.gptParams, ...patch } }))
  }

  const updateGeminiParams = (patch: Partial<GeminiParams>) => {
    setApiConfig((prev) => ({ ...prev, geminiParams: { ...prev.geminiParams, ...patch } }))
  }

  const updateQwenParams = (patch: Partial<QwenParams>) => {
    setApiConfig((prev) => ({ ...prev, qwenParams: { ...prev.qwenParams, ...patch } }))
  }

  const updateDoubaoParams = (patch: Partial<DoubaoParams>) => {
    setApiConfig((prev) => ({ ...prev, doubaoParams: { ...prev.doubaoParams, ...patch } }))
  }

  const updateComfyUiParams = (patch: Partial<ComfyUiParams>) => {
    setApiConfig((prev) => ({ ...prev, comfyuiParams: { ...prev.comfyuiParams, ...patch } }))
  }

  const persistHistory = (update: (current: GenerationHistoryItem[]) => GenerationHistoryItem[]) => {
    const write = historyWrites.current.catch(() => {}).then(async () => {
      const next = update(historyRef.current)
      await idbWrite(HISTORY_KEY, next)
      historyRef.current = next
      setHistory(next)
    })
    historyWrites.current = write
    return write
  }
  const addHistory = (item: Omit<GenerationHistoryItem, 'id' | 'createdAt'>) => {
    void persistHistory((current) => [{ ...item, id: crypto.randomUUID(), createdAt: Date.now() }, ...current].slice(0, 30)).catch(() => toast.error(t('历史记录保存失败')))
  }
  const removeHistoryItem = (id: string) => {
    void persistHistory((current) => current.filter((x) => x.id !== id)).then(() => toast.success(t('已删除该条记录'))).catch(() => toast.error(t('删除失败')))
  }
  const clearHistory = () => {
    void persistHistory(() => []).then(() => { localStorage.removeItem(HISTORY_KEY); toast.success(t('已清空记录')) }).catch(() => toast.error(t('清空记录失败')))
  }

  const refreshStitchPreview = async () => {
    try {
      const workflowImages = apiConfig.activeProvider === 'comfyui'
        ? Object.values(comfyRecipeWorkflowImages(recipe, apiConfig.comfyuiParams)) : []
      const url = await stitchRecipeCanvas(recipe, workflowImages)
      setPreviewUrl(url)
      toast.success(t('已合成参考拼图'))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('拼图失败'))
    }
  }

  const saveActive = async (value: ActiveTask | null) => {
    await idbWrite(TASK_KEY, value)
    activeTaskRef.current = value
    setActiveTask(value)
  }
  const completeGeneration = async (result: {imageUrl: string; modelUsed: string; providerUsed: ImageProviderId}, record: ActiveTask, signal: AbortSignal) => {
    signal.throwIfAborted()
    const imageUrl = await durableImage(result.imageUrl)
    signal.throwIfAborted()
    setPreviewUrl(imageUrl)
    const id = taskHistoryId(record.task)
    await persistHistory((current) => {
      signal.throwIfAborted()
      return [{ id, createdAt: Date.now(), imageUrl, provider: result.providerUsed, model: result.modelUsed, prompt: record.prompt, recipeSummary: record.summary, snapshot: record.snapshot }, ...current.filter((x) => x.id !== id)].slice(0, 30)
    })
    signal.throwIfAborted()
    await saveActive(null)
    toast.success(t('角色图已完成并保存'))
  }
  const resumeGeneration = async () => {
    const record = activeTaskRef.current
    if (!record?.task || isGeneratingRef.current) return
    isGeneratingRef.current = true
    setIsGenerating(true)
    setGenerationError('')
    const controller = new AbortController()
    trackingRef.current = controller
    try {
      await saveActive({ ...record, paused: false })
      const result = record.task.provider === 'pixai'
        ? await resumePixAiTask({ task: record.task, apiKey: apiConfig.providers.pixai.apiKey, onProgress: setGenerationProgress, signal: controller.signal })
        : await resumeComfyTask({ task: record.task, apiKey: apiConfig.providers.comfyui.apiKey, timeoutSec: apiConfig.comfyuiParams.timeoutSec, onProgress: setGenerationProgress, signal: controller.signal })
      controller.signal.throwIfAborted()
      await completeGeneration(result, record, controller.signal)
    } catch (e) {
      if (e instanceof PixAiRejectedError || e instanceof PixAiTerminalError || e instanceof ComfySubmissionRejectedError || (e instanceof ComfyTaskError && e.reason === 'failed')) { try { await saveActive(null) } catch { toast.error(t('任务记录清除失败')) } }
      if (!controller.signal.aborted) setGenerationError(e instanceof Error ? e.message : t('无法确认任务状态，记录已保留'))
    }
    finally { isGeneratingRef.current = false; setIsGenerating(false) }
  }
  const stopTracking = async () => {
    trackingRef.current?.abort()
    const record = activeTaskRef.current
    if (!record) return
    try { await saveActive({ ...record, paused: true }); setGenerationError(t('已暂停本地跟踪，任务记录已保留；服务器任务继续执行')) }
    catch { toast.error(t('暂停状态保存失败，原任务记录仍保留')) }
  }
  const abandonTask = async () => {
    if (isGeneratingRef.current) return
    if (!window.confirm(t('放弃本地恢复记录？这不会取消服务器任务，重新生成可能再次扣除额度。'))) return
    try { await saveActive(null); setGenerationError(t('已放弃本地记录；服务器任务可能仍在执行')) }
    catch { toast.error(t('任务记录清除失败')) }
  }
  const recoverPixAiTask = async (taskId: string) => {
    const record = activeTaskRef.current
    if (!record || record.task || record.provider !== 'pixai' || isGeneratingRef.current) return
    if (!/^[a-zA-Z0-9_-]+$/.test(taskId.trim())) { toast.error(t('任务编号格式无效')); return }
    try {
      await saveActive({ ...record, unknown: false, task: { provider: 'pixai', taskId: taskId.trim(), baseUrl: record.baseUrl || PROVIDER_META.pixai.defaultBaseUrl, model: record.snapshot?.models.pixai?.model || PIXAI_MODEL, submittedAt: Date.now(), useProxy: true } })
      await resumeGeneration()
    } catch { toast.error(t('恢复记录保存失败')) }
  }
  const resumeOnActivation = useEffectEvent(() => { void resumeGeneration() })
  // 刷新、重新激活与恢复联网只查询已有任务，不重新提交。
  useEffect(() => {
    if (!idbHydrated) return
    const resume = () => {
      if (document.visibilityState === 'visible' && activeTaskRef.current?.task && !activeTaskRef.current.paused && !isGeneratingRef.current) resumeOnActivation()
    }
    resume()
    window.addEventListener('online', resume)
    document.addEventListener('visibilitychange', resume)
    return () => { window.removeEventListener('online', resume); document.removeEventListener('visibilitychange', resume) }
  }, [idbHydrated, apiConfig.providers.comfyui.apiKey, apiConfig.providers.pixai.apiKey])
  useEffect(() => () => trackingRef.current?.abort(), [])
  const startGeneration = async (overridePrompt?: string) => {
    if (!idbHydrated || isGeneratingRef.current) return
    if (activeTaskRef.current) { toast.error(t('存在待确认任务，请先恢复或明确放弃记录')); return }
    const characterErrors = characterRecipeErrors(recipe, apiConfig)
    if (characterErrors.length) {
      setGenerationError(characterErrors.join('\n'))
      toast.error(characterErrors[0])
      return
    }
    const configSnapshot = apiConfig
    const recipeSnapshot = apiConfig.activeProvider === 'pixai' ? { ...recipe, workflowImages: {}, workflowImagesIdentity: undefined } : recipe
    const workflowImages = configSnapshot.activeProvider === 'comfyui'
      ? Object.values(comfyRecipeWorkflowImages(recipeSnapshot, configSnapshot.comfyuiParams)) : []
    const finalPrompt = overridePrompt ?? customPrompt ?? buildRecipePrompt(recipeSnapshot, configSnapshot.stylePreset, workflowImages)
    let record: ActiveTask = { provider: configSnapshot.activeProvider, baseUrl: configSnapshot.providers[configSnapshot.activeProvider].baseUrl, prompt: finalPrompt, summary: displayReferences(recipeSnapshot).filter((ref) => ref.kind !== 'extra').map((ref) => `${ref.label}：${ref.name}`).join(' + ') || t('自定义合成') }
    isGeneratingRef.current = true
    setIsGenerating(true)
    setGeneratingModel(PROVIDER_META[configSnapshot.activeProvider].models.find((model) => model.value === configSnapshot.providers[configSnapshot.activeProvider].model)?.label || PROVIDER_META[configSnapshot.activeProvider].shortName)
    setGenerationError('')
    setGenerationProgress(null)
    const controller = new AbortController()
    trackingRef.current = controller
    try {
      record.snapshot = await snapshotGeneration(recipeSnapshot, configSnapshot, finalPrompt)
      controller.signal.throwIfAborted()
      if (['comfyui', 'pixai'].includes(configSnapshot.activeProvider)) await idbWrite(TASK_KEY, null)
      const result = await generateCharacterImage({ recipe: recipeSnapshot, prompt: finalPrompt, config: configSnapshot, onProgress: setGenerationProgress, signal: controller.signal,
        onSubmitting: async (prepared) => {
          controller.signal.throwIfAborted()
          if (record.snapshot && prepared) {
            if ('provider' in prepared) record.snapshot.submittedPixAiPayload = prepared.payload
            else record.snapshot.submittedWorkflowJson = JSON.stringify(prepared.workflow)
          }
          await saveActive({ ...record, unknown: true })
          controller.signal.throwIfAborted()
        },
        onSubmitted: async (task) => {
          record = { ...record, task, unknown: false, paused: controller.signal.aborted }
          activeTaskRef.current = record
          setActiveTask(record)
          await saveActive(record)
        },
      })
      controller.signal.throwIfAborted()
      await completeGeneration(result, record, controller.signal)
    } catch (e) {
      if (controller.signal.aborted) return
      if (e instanceof PixAiRejectedError || e instanceof PixAiTerminalError || e instanceof ComfySubmissionRejectedError || (e instanceof ComfyTaskError && e.reason === 'failed')) {
        try { await saveActive(null) } catch { toast.error(t('任务失败记录未能清除，请放弃记录后重试')) }
      }
      const msg = e instanceof Error ? e.message : t('调用失败')
      setGenerationError(msg)
      toast.error(msg.split('\n')[0])
    } finally { isGeneratingRef.current = false; setIsGenerating(false) }
  }

  return (
    <StudioContext.Provider
      value={{
        comfyConnection, checkComfyConnection, setComfyConnectionVisible,
        hydrated: idbHydrated,
        activeTask, resumeGeneration, stopTracking, abandonTask, recoverPixAiTask,
        recipe,
        activeCharacter, setActiveCharacter, setCharacterMode, setCharacterLayout,
        apiConfig,
        history,
        safeMode,
        toggleSafeMode,
        requestUnlockNsfw,
        poseDepthMode,
        setPoseDepthMode,
        toggleRecipePoseDepth,
        customPrompt,
        setCustomPrompt,
        previewUrl,
        setPreviewUrl,
        isGenerating,
        generatingModel,
        generationProgress,
        generationError,
        startGeneration,
        refreshStitchPreview,
        setPortrait,
        setCostume,
        setPose,
        togglePortrait,
        toggleCostume,
        togglePose,
        addExtraImage,
        removeExtraImage,
        updateExtraImageName,
        setWorkflowImage,
        clearRecipe,
        randomizeRecipe,
        randomizeSlot,
        updateApiConfig,
        updateProviderConfig,
        updatePixAiParams,
        updateGptParams,
        updateGeminiParams,
        updateQwenParams,
        updateDoubaoParams,
        updateComfyUiParams,
        addHistory,
        removeHistoryItem,
        clearHistory,
      }}
    >
      {children}

      <AlertDialog open={ageGateOpen} onOpenChange={setAgeGateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('🔞 年龄确认与免责声明（NSFW 18+）')}</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2 text-left leading-relaxed">
              <span className="block">
                {t('关闭「安全模式 (SFW)」后，图库将显示包含成人向艺术参考的敏感分类：')}
              </span>
              <span className="block rounded-lg bg-muted p-2.5 text-xs text-foreground">
                • {tn('{lib}：全身单人・性感系（399 张）、双人缠绵（275 张）', { lib: <strong>{t('动作姿势库')}</strong> })}
                <br />• {tn('{lib}：内衣・睡衣（199 套）、性感穿搭（140 套）', { lib: <strong>{t('服装穿搭库')}</strong> })}
              </span>
              <span className="block text-xs">
                <strong>{t('免责声明')}</strong>{t('：')}
                <br />1. {tn('{label}：未满 18 周岁的未成年人严禁关闭安全模式或浏览上述敏感分类。', { label: <strong>{t('年龄限制')}</strong> })}
                <br />2. {tn('{label}：原有图鉴素材来自 ギア（@giaaibusi）；二次元服装来自 たき AI · CharaDB，适用独立来源条件，禁止真人、未成年人用途及图片再分发，首次使用须确认。', { label: <strong>{t('来源说明')}</strong> })}
                <br />3. {tn('{label}：本工具与素材{rule}，使用者须自行承担一切法律责任。', { label: <strong>{t('合法使用')}</strong>, rule: <strong>{t('仅供 AI 绘画学习与合法艺术创作使用，严禁用于任何违法违规、色情传播或侵害他人肖像权（如未经授权的真人换脸）等用途')}</strong> })}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                pendingUnlockCbRef.current = null
              }}
            >
              {t('保持安全模式')}
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmUnlockNsfw}>
              {t('我已年满 18 岁并同意免责声明')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </StudioContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components
export function useStudio() {
  const ctx = useContext(StudioContext)
  if (!ctx) throw new Error('useStudio must be used within StudioProvider')
  return ctx
}
