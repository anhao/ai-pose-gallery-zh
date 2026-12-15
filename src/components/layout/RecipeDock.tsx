import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from '@tanstack/react-router'
import { CopyIcon, DicesIcon, LoaderCircleIcon, PersonStandingIcon, ShirtIcon, SparklesIcon, Trash2Icon, UserRoundIcon, XIcon } from 'lucide-react'
import { toast } from '@/lib/notifications'
import { costumesQuery, portraitsQuery, posesQuery } from '@/api/gallery'
import { poseThumbPath, referenceImageUrl } from '@/lib/recipeImages'
import { Button } from '@/components/ui/button'
import { buildRecipePrompt } from '@/services/aiGenerator'
import { useStudio } from '@/store/studioStore'
import { characterReferences, comfyRecipeWorkflowImages, isDualCharacter, recipeReferences } from '@/lib/recipeCharacters'
import { CharacterTargetPicker } from '@/components/studio/CharacterTargetPicker'
import { costumeName, portraitStyle, portraitTitle, poseName, t } from '@/i18n'

export function RecipeDock() {
  const { pathname } = useLocation()
  const { recipe, apiConfig, isGenerating, activeCharacter, setPortrait, setCostume, setPose, toggleRecipePoseDepth, clearRecipe, randomizeRecipe } = useStudio()
  const selected = characterReferences(recipe, activeCharacter)
  const qc = useQueryClient()
  const workflowImages = apiConfig.activeProvider === 'comfyui' ? Object.values(comfyRecipeWorkflowImages(recipe, apiConfig.comfyuiParams)) : []
  const count = recipeReferences(recipe, workflowImages).length

  // 在合成台、设置页、指南页隐藏底部悬浮栏，避免与页面内组件重复
  if (pathname.startsWith('/studio') || pathname.startsWith('/settings') || pathname.startsWith('/guide')) {
    return null
  }

  const handleRandom = async () => {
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

  const handleCopyPrompt = async () => {
    const text = buildRecipePrompt(recipe, apiConfig.stylePreset, workflowImages)
    await navigator.clipboard.writeText(text)
    toast.success(t('已复制提示词'))
  }

  return (
    <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto mt-4 w-full max-w-5xl [@media(max-height:30rem)]:static">
      {isDualCharacter(recipe) && <div className="mb-1 rounded-xl border bg-card/95 px-2 backdrop-blur-md"><CharacterTargetPicker compact /></div>}
      <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-card/95 p-2 shadow-lg backdrop-blur-md @3xl/main:flex-row @3xl/main:items-center @3xl/main:justify-between sm:px-3.5 sm:py-2.5">
        <div className="grid min-w-0 max-w-full flex-1 grid-cols-3 gap-1.5 sm:gap-2">
          {/* Slot 1: Portrait */}
          <div className="relative flex min-w-0 flex-col items-start gap-1.5 rounded-xl bg-muted/80 p-1.5 @md/main:flex-row @md/main:items-center sm:gap-2 sm:p-2">
            {selected.portrait ? (
              <>
                <img
                  src={referenceImageUrl(selected.portrait.缩略图)}
                  alt={portraitTitle(selected.portrait)}
                  className="h-8 w-7 shrink-0 rounded-md object-cover sm:h-10 sm:w-8"
                />
                <div className="min-w-0 max-w-full flex-1">
                  <div className="truncate text-[11px] font-medium sm:text-xs">{portraitStyle(selected.portrait)}</div>
                </div>
                <button
                  type="button"
                  aria-label={t('清除人像参考图')}
                  onClick={() => setPortrait(null)}
                  className="absolute top-1 right-1 shrink-0 rounded-full p-0.5 text-muted-foreground hover:text-foreground @md/main:static"
                >
                  <XIcon className="size-3" />
                </button>
              </>
            ) : (
              <Link to="/portraits" className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 text-muted-foreground hover:text-foreground">
                <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                  <UserRoundIcon className="size-3.5" />
                </div>
                <span className="truncate text-[11px] sm:text-xs">{t('人像')}</span>
              </Link>
            )}
          </div>

          {/* Slot 2: Costume */}
          <div className="relative flex min-w-0 flex-col items-start gap-1.5 rounded-xl bg-muted/80 p-1.5 @md/main:flex-row @md/main:items-center sm:gap-2 sm:p-2">
            {selected.costume ? (
              <>
                <img
                  src={referenceImageUrl(selected.costume.缩略图)}
                  alt={costumeName(selected.costume)}
                  className="h-8 w-7 shrink-0 rounded-md object-cover sm:h-10 sm:w-8"
                />
                <div className="min-w-0 max-w-full flex-1">
                  <div className="truncate text-[11px] font-medium sm:text-xs">{costumeName(selected.costume)}</div>
                </div>
                <button
                  type="button"
                  aria-label={t('清除服装参考图')}
                  onClick={() => setCostume(null)}
                  className="absolute top-1 right-1 shrink-0 rounded-full p-0.5 text-muted-foreground hover:text-foreground @md/main:static"
                >
                  <XIcon className="size-3" />
                </button>
              </>
            ) : (
              <Link to="/costumes" className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 text-muted-foreground hover:text-foreground">
                <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                  <ShirtIcon className="size-3.5" />
                </div>
                <span className="truncate text-[11px] sm:text-xs">{t('服装')}</span>
              </Link>
            )}
          </div>

          {/* Slot 3: Pose */}
          <div className="relative flex min-w-0 flex-col items-start gap-1.5 rounded-xl bg-muted/80 p-1.5 @md/main:flex-row @md/main:items-center sm:gap-2 sm:p-2">
            {recipe.pose ? (
              <>
                <img
                  src={referenceImageUrl(poseThumbPath(recipe.pose))}
                  alt={poseName(recipe.pose)}
                  className="h-8 w-7 shrink-0 rounded-md object-cover sm:h-10 sm:w-8"
                />
                <div className="min-w-0 max-w-full flex-1">
                  <div className="truncate text-[11px] font-medium sm:text-xs" title={poseName(recipe.pose)}>{poseName(recipe.pose)}</div>
                  {recipe.pose.source !== 'upload' && (
                    <button
                      type="button"
                      onClick={toggleRecipePoseDepth}
                      className="mt-0.5 inline-flex items-center gap-1 rounded bg-background/80 px-1 py-0.5 text-[10px] leading-none text-muted-foreground hover:text-foreground"
                    >
                      <span className={!recipe.pose.useDepth ? 'font-semibold text-foreground' : ''}>{t('白模')}</span>
                      <span>/</span>
                      <span className={recipe.pose.useDepth ? 'font-semibold text-primary' : ''}>{t('深度')}</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={t('清除姿势参考图')}
                  onClick={() => setPose(null)}
                  className="absolute top-1 right-1 shrink-0 rounded-full p-0.5 text-muted-foreground hover:text-foreground @md/main:static"
                >
                  <XIcon className="size-3" />
                </button>
              </>
            ) : (
              <Link to="/poses" className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 text-muted-foreground hover:text-foreground">
                <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                  <PersonStandingIcon className="size-3.5" />
                </div>
                <span className="truncate text-[11px] sm:text-xs">{t('姿势')}</span>
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={handleRandom}>
            <DicesIcon className="size-3.5" />
            {t('随机')}
          </Button>
          {count > 0 && (
            <>
              <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" aria-label={t('复制提示词')} onClick={handleCopyPrompt}>
                <CopyIcon className="size-3.5" />
                <span className="hidden md:inline">{t('复制词')}</span>
              </Button>
              <Button variant="ghost" size="icon" className="size-8" aria-label={t('清空参考图')} onClick={clearRecipe}>
                <Trash2Icon className="size-3.5" />
              </Button>
            </>
          )}
          <Button size="sm" className="h-8 px-3 text-xs" asChild>
            <Link to="/studio">
              {isGenerating ? (
                <>
                  <LoaderCircleIcon className="size-3.5 animate-spin" />
                  {t('生成中…')}
                </>
              ) : (
                <>
                  <SparklesIcon className="size-3.5" />
                  {t('合成 ({count})', { count })}
                </>
              )}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
