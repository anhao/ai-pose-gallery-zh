import { Link, useMatches } from '@tanstack/react-router'
import { DicesIcon, ShieldCheckIcon, SparklesIcon } from 'lucide-react'
import { Fragment } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { charactersQuery, costumesQuery, portraitsQuery, posesQuery } from '@/api/gallery'
import { ThemeToggle } from '@/components/theme/ThemeToggle'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { useStudio } from '@/store/studioStore'
import { t } from '@/i18n'
import { LanguageMenu, LanguageSwitch } from '@/components/common/LanguageSwitch'

export function AppHeader() {
  const { recipe, setCharacter, randomizeRecipe, safeMode, toggleSafeMode } = useStudio()
  const qc = useQueryClient()
  const crumbs = useMatches({
    select: (matches) =>
      matches.filter((m) => m.staticData.title).map((m) => ({ title: m.staticData.title!, path: m.pathname })),
  })

  const isCharacterMode = recipe.mode === 'character'
  const selectedMax = isCharacterMode ? 2 : 3
  const selectedCount = (isCharacterMode ? [recipe.character, recipe.pose] : [recipe.portrait, recipe.costume, recipe.pose]).filter(Boolean).length

  const handleRandom = async () => {
    if (isCharacterMode) {
      const [chars, posesRes] = await Promise.all([
        qc.ensureQueryData(charactersQuery),
        qc.ensureQueryData(posesQuery),
      ])
      const picked = chars[Math.floor(Math.random() * chars.length)]
      if (picked) setCharacter(picked)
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

  return (
    <header className="@container/header flex min-h-14 shrink-0 items-center gap-2 border-b border-border/60 px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4 data-vertical:self-center" />
      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap">
          {crumbs.map((c, i) => (
            <Fragment key={c.path}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem className="min-w-0">
                {i === crumbs.length - 1 ? (
                  <BreadcrumbPage className="truncate">{t(c.title)}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={c.path}>{t(c.title)}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex shrink-0 items-center gap-1 @lg/header:gap-2">
        <Button
          variant={safeMode ? 'outline' : 'secondary'}
          size="sm"
          onClick={toggleSafeMode}
          title={safeMode ? t('当前已开启安全模式（已隐藏 18+ 敏感内容），点击可解锁完整图库') : t('当前已显示 18+ 完整图库，点击可切回安全模式')}
          className={
            safeMode
              ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-400'
          }
        >
          <ShieldCheckIcon className="size-3.5" />
          <span className="hidden @2xl/header:inline">{safeMode ? t('安全模式 (SFW)') : t('18+ 完整模式')}</span>
          <span className="@2xl/header:hidden">{safeMode ? 'SFW' : '18+'}</span>
        </Button>
        <Button variant="outline" size="sm" onClick={handleRandom} className="hidden @3xl/header:inline-flex">
          <DicesIcon className="size-3.5" />
          {t('随机捏人')}
        </Button>
        <Button size="sm" asChild>
          <Link to="/studio" aria-label={t('AI 合成台，已选 {n} 项参考图', { n: selectedCount })}>
            <SparklesIcon className="size-3.5" />
            <span className="hidden @lg/header:inline">{t('AI 合成台')}</span>
            {selectedCount > 0 && (
              <span className="ml-1 rounded-full bg-primary-foreground/20 px-1.5 py-0.2 text-[11px] font-bold">
                {selectedCount}/{selectedMax}
              </span>
            )}
          </Link>
        </Button>
        <LanguageSwitch className="hidden @3xl/header:flex" />
        <LanguageMenu className="@3xl/header:hidden" />
        <ThemeToggle />
      </div>
    </header>
  )
}
