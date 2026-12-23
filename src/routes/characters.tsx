import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DicesIcon,
  DownloadIcon,
  ExternalLinkIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  ShuffleIcon,
  SparklesIcon,
  WandSparklesIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { charactersQuery } from '@/api/gallery'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { ZoomViewport } from '@/components/common/ZoomViewport'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  characterHair,
  characterName,
  characterSearchText,
  characterSummary,
  characterTitle,
  t,
  term,
} from '@/i18n'
import { toast } from '@/lib/notifications'
import { cn } from '@/lib/utils'
import { useStudio } from '@/store/studioStore'
import type { CharacterCardItem } from '@/types/gallery'

export const Route = createFileRoute('/characters')({
  staticData: { title: '原创角色卡' },
  loader: ({ context }) => context.queryClient.ensureQueryData(charactersQuery),
  pendingComponent: () => <Skeleton className="h-[540px] rounded-[22px]" />,
  component: CharactersPage,
})

function CharactersPage() {
  const { data: characters } = useSuspenseQuery(charactersQuery)
  const { recipe, toggleCharacter } = useStudio()

  const [category, setCategory] = useState('')
  const [styleFilter, setStyleFilter] = useState('all')
  const [genderFilter, setGenderFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [shuffleSeed, setShuffleSeed] = useState(0)
  const [shown, setShown] = useState(36)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of characters) {
      counts.set(item.分类, (counts.get(item.分类) || 0) + 1)
    }
    return [...counts.entries()]
  }, [characters])

  const q = query.trim().toLowerCase()

  const filtered = useMemo(() => {
    const base = characters.filter((item) => {
      if (category && item.分类 !== category) return false
      if (styleFilter !== 'all' && item.画风 !== styleFilter) return false
      if (genderFilter !== 'all' && item.性别 !== genderFilter) return false
      if (q && !`${item.检索} ${characterSearchText(item)}`.toLowerCase().includes(q)) return false
      return true
    })
    if (shuffleSeed === 0) return base
    const arr = [...base]
    let s = shuffleSeed * 2654435761 + 1013904223
    for (let i = arr.length - 1; i > 0; i--) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0
      const j = ((s >>> 0) % (i + 1))
      const tmp = arr[i]
      arr[i] = arr[j]
      arr[j] = tmp
    }
    return arr
  }, [characters, category, styleFilter, genderFilter, q, shuffleSeed])

  const currentItem = viewerIndex !== null ? filtered[viewerIndex] : null

  useEffect(() => {
    if (viewerIndex === null || !filtered.length) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setViewerIndex((viewerIndex + 1) % filtered.length)
      } else if (e.key === 'ArrowLeft') {
        setViewerIndex((viewerIndex - 1 + filtered.length) % filtered.length)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewerIndex, filtered.length])

  const isPicked = (item: CharacterCardItem) =>
    recipe.mode === 'character' && recipe.character?.id === item.id

  const resetFilters = () => {
    setCategory('')
    setStyleFilter('all')
    setGenderFilter('all')
    setQuery('')
    setShuffleSeed(0)
    setShown(36)
  }

  return (
    <>
      <PageHeader
        title={t('原创角色卡')}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] leading-none font-bold tracking-wide text-white uppercase">
              NEW
            </span>
            <Badge variant="secondary" className="gap-1 font-medium">
              <SparklesIcon className="size-3 text-primary" />
              {t('三视图 + 服装拆解 · {n} 张', { n: characters.length })}
            </Badge>
            <Button variant="default" size="sm" className="h-8 gap-1.5 text-xs" asChild>
              <Link to="/character-studio">
                <WandSparklesIcon className="size-3.5" />
                {t('制作角色卡')}
              </Link>
            </Button>
            <Button
              variant={shuffleSeed > 0 ? 'default' : 'outline'}
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => {
                setShuffleSeed((n) => n + 1)
                setShown(36)
              }}
            >
              <ShuffleIcon className="size-3.5" />
              {shuffleSeed > 0 ? t('再换一批') : t('随机乱序')}
            </Button>
            {filtered.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => setViewerIndex(Math.floor(Math.random() * filtered.length))}
              >
                <DicesIcon className="size-3.5" />
                {t('手气不错')}
              </Button>
            )}
          </div>
        }
      />

      {/* 分类切换药丸 */}
      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
        <button
          type="button"
          onClick={() => {
            setCategory('')
            setShown(30)
          }}
          className={cn(
            'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
            category === ''
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
        >
          {t('全部角色')} ({characters.length})
        </button>
        {categories.map(([cat, count]) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategory(category === cat ? '' : cat)
              setShown(30)
            }}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
              category === cat
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            )}
          >
            {term(cat)} ({count})
          </button>
        ))}
      </div>

      {/* 搜索与画风/性别筛选 */}
      <div className="grid gap-3 rounded-[22px] bg-muted p-4 @xl/main:grid-cols-2 @3xl/main:grid-cols-[minmax(0,1fr)_160px_140px_auto]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setShown(30)
            }}
            placeholder={t('搜索角色姓名、穿搭风格、单品或标签（如：旗袍、小香风、鱼尾礼服、JK、芭蕾）…')}
            className="bg-background pl-9"
          />
        </div>

        <Select
          value={styleFilter}
          onValueChange={(v) => {
            setStyleFilter(v)
            setShown(30)
          }}
        >
          <SelectTrigger className="w-full bg-background">
            <SelectValue placeholder={t('全部画风')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('全部画风')}</SelectItem>
            <SelectItem value="写实">{t('写实摄影')}</SelectItem>
            <SelectItem value="二次元">{t('二次元立绘')}</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={genderFilter}
          onValueChange={(v) => {
            setGenderFilter(v)
            setShown(30)
          }}
        >
          <SelectTrigger className="w-full bg-background">
            <SelectValue placeholder={t('全部性别')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('全部性别')}</SelectItem>
            <SelectItem value="女">{t('女性')}</SelectItem>
            <SelectItem value="男">{t('男性')}</SelectItem>
          </SelectContent>
        </Select>

        <Button variant="ghost" size="sm" className="h-9" onClick={resetFilters}>
          <RotateCcwIcon className="size-3.5" />
          {t('重置')}
        </Button>
      </div>

      {/* 角色卡 3:2 宽幅网格 */}
      {filtered.length === 0 ? (
        <EmptyState title={t('没有找到匹配的角色卡')} description={t('试试更换关键词或重置筛选条件')} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.slice(0, shown).map((item, idx) => {
            const picked = isPicked(item)
            return (
              <div
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-[20px] bg-muted p-2.5 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div
                  onClick={() => setViewerIndex(idx)}
                  className="relative aspect-3/2 cursor-zoom-in overflow-hidden rounded-2xl bg-background"
                >
                  <img
                    src={`/${item.缩略图}`}
                    alt={`${characterName(item)} · ${characterTitle(item)}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5">
                    <span className="truncate rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                      {term(item.分类)}
                    </span>
                    <span className="shrink-0 rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-zinc-900">
                      {term(item.画风)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleCharacter(item)
                    }}
                    className={cn(
                      'absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white shadow transition',
                      picked ? 'bg-emerald-600' : 'bg-black/75 hover:bg-primary'
                    )}
                  >
                    {picked ? <CheckIcon className="size-3" /> : <PlusIcon className="size-3" />}
                    {picked ? t('已选角色卡') : t('加入角色配方')}
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between px-1.5 pt-2.5 pb-1">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold">{characterName(item)}</h3>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {item.身高} · {item.id}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{characterTitle(item)}</p>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.标签.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] text-muted-foreground"
                      >
                        #{term(tag)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {shown < filtered.length && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" onClick={() => setShown((s) => s + 60)}>
            {t('加载更多（剩余 {n} 张）', { n: filtered.length - shown })}
          </Button>
        </div>
      )}

      {/* 角色卡高清大图弹窗 */}
      <Dialog open={viewerIndex !== null} onOpenChange={(o) => !o && setViewerIndex(null)}>
        <DialogContent className="max-h-[92dvh] w-[96vw] max-w-6xl overflow-y-auto p-0 sm:max-w-6xl">
          {currentItem && viewerIndex !== null && (() => {
            const picked = isPicked(currentItem)
            return (
              <div className="grid lg:grid-cols-[1fr_340px]">
                <div className="relative flex max-h-[82dvh] min-h-[min(400px,62dvh)] items-center justify-center bg-muted/60 p-3 sm:p-4">
                  <ZoomViewport
                    imageUrl={`/${currentItem.原图}`}
                    alt={`${characterName(currentItem)} · ${characterTitle(currentItem)}`}
                    className="h-[64dvh] min-h-0"
                  />
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label={t('上一张图片')}
                    className="absolute top-1/2 left-3 min-h-11 min-w-11 -translate-y-1/2 rounded-full shadow"
                    onClick={() => setViewerIndex((viewerIndex - 1 + filtered.length) % filtered.length)}
                  >
                    <ChevronLeftIcon className="size-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label={t('下一张图片')}
                    className="absolute top-1/2 right-3 min-h-11 min-w-11 -translate-y-1/2 rounded-full shadow"
                    onClick={() => setViewerIndex((viewerIndex + 1) % filtered.length)}
                  >
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>

                <div className="flex flex-col justify-between gap-4 border-t p-5 lg:border-t-0 lg:border-l">
                  <div className="space-y-4">
                    <DialogHeader>
                      <div className="flex flex-wrap items-center gap-1.5 pr-8">
                        <Badge>{term(currentItem.分类)}</Badge>
                        <Badge variant="outline">{term(currentItem.画风)}</Badge>
                        <Badge variant="secondary">
                          {term(currentItem.性别)} · {t('{age}岁', { age: currentItem.年龄 })} · {currentItem.身高}
                        </Badge>
                      </div>
                      <DialogTitle className="mt-2 text-lg leading-snug">
                        {characterName(currentItem)}
                      </DialogTitle>
                      <p className="text-xs text-muted-foreground">{characterTitle(currentItem)}</p>
                    </DialogHeader>

                    <div className="flex items-center justify-between rounded-lg bg-muted px-2.5 py-1.5 font-mono text-xs">
                      <span className="truncate">{currentItem.id}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(currentItem.id)
                          toast.success(t('已复制角色卡 ID'))
                        }}
                        className="ml-2 shrink-0 text-primary hover:underline"
                      >
                        <CopyIcon className="size-3.5" />
                      </button>
                    </div>

                    <dl className="grid grid-cols-[68px_1fr] gap-y-2 text-xs">
                      <dt className="text-muted-foreground">{t('发型款式')}</dt>
                      <dd className="font-medium">{characterHair(currentItem)}</dd>
                      <dt className="text-muted-foreground">{t('穿搭组成')}</dt>
                      <dd className="leading-relaxed font-medium">{characterSummary(currentItem)}</dd>
                      <dt className="text-muted-foreground">{t('配色色系')}</dt>
                      <dd className="flex flex-wrap gap-1">
                        {currentItem.色卡.map((c) => (
                          <span key={c} className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
                            {term(c)}
                          </span>
                        ))}
                      </dd>
                      <dt className="text-muted-foreground">{t('原图尺寸')}</dt>
                      <dd className="font-medium">
                        {currentItem.宽} × {currentItem.高}{t('（3:2 高清）')}
                      </dd>
                    </dl>

                    <div className="flex flex-wrap gap-1.5">
                      {currentItem.标签.map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-[11px] font-normal">
                          #{term(tag)}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button
                      onClick={() => toggleCharacter(currentItem)}
                      variant={picked ? 'secondary' : 'default'}
                    >
                      {picked ? <CheckIcon className="size-4" /> : <PlusIcon className="size-4" />}
                      {picked ? t('已在角色配方中（点击移除）') : t('加入角色配方')}
                    </Button>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" className="min-w-[135px] flex-1" asChild>
                        <a href={`/${currentItem.原图}`} download={`${currentItem.id}_${currentItem.姓名}.webp`}>
                          <DownloadIcon className="size-3.5 shrink-0" />
                          <span className="truncate">{t('下载高清原图')}</span>
                        </a>
                      </Button>
                      <Button variant="outline" size="sm" className="min-w-[135px] flex-1" asChild>
                        <a href={`/${currentItem.原图}`} target="_blank" rel="noopener noreferrer">
                          <ExternalLinkIcon className="size-3.5 shrink-0" />
                          <span className="truncate">{t('新窗口原图')}</span>
                        </a>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>
    </>
  )
}
