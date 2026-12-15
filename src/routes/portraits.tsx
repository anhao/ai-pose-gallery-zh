import { ZoomViewport } from '@/components/common/ZoomViewport'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FlameIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from '@/lib/notifications'
import { portraitsQuery } from '@/api/gallery'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useStudio } from '@/store/studioStore'
import { characterReferences } from '@/lib/recipeCharacters'
import { CharacterTargetPicker } from '@/components/studio/CharacterTargetPicker'
import { localSearchText, portraitStyle, portraitTitle, t, term } from '@/i18n'

export const Route = createFileRoute('/portraits')({
  staticData: { title: '人像颜值库' },
  loader: ({ context }) => context.queryClient.ensureQueryData(portraitsQuery),
  pendingComponent: () => <Skeleton className="h-[540px] rounded-[22px]" />,
  component: PortraitsPage,
})

const HAIRS = ['短发', '中发', '中长发', '长发'] as const

function PortraitsPage() {
  const { data: portraits } = useSuspenseQuery(portraitsQuery)
  const { recipe, togglePortrait, activeCharacter } = useStudio()
  const selectedPortrait = characterReferences(recipe, activeCharacter).portrait

  const [section, setSection] = useState<'' | '正脸参考' | '造型氛围'>('')
  const [hair, setHair] = useState('')
  const [styleName, setStyleName] = useState('all')
  const [onlyHot, setOnlyHot] = useState(false)
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(60)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  const styleOptions = useMemo(() => {
    const sub = portraits.filter((p) => (!section || p.分区 === section) && (!hair || p.发长 === hair))
    return [...new Set(sub.map((p) => p.发型名称).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  }, [portraits, section, hair])

  const q = query.trim().toLowerCase()

  const filtered = useMemo(() => {
    return portraits.filter((item) => {
      if (section && item.分区 !== section) return false
      if (hair && item.发长 !== hair) return false
      if (styleName !== 'all' && item.发型名称 !== styleName) return false
      if (onlyHot && !item.热门) return false
      if (q && !`${item.检索} ${localSearchText([item.分区, item.发长, item.发型名称, item.标题])}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [portraits, section, hair, styleName, onlyHot, q])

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

  return (
    <>
      <PageHeader
        title={t('人像颜值库')}
        actions={
          <Button
            variant={onlyHot ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setOnlyHot((v) => !v)
              setShown(60)
            }}
          >
            <FlameIcon className="size-3.5 text-orange-500" />
            {t('Top10 热门')}
          </Button>
        }
      />

      <CharacterTargetPicker />
      {/* 分区与发长切换药丸 */}
      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
        <button
          type="button"
          onClick={() => {
            setSection('')
            setHair('')
            setStyleName('all')
            setShown(60)
          }}
          className={cn(
            'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
            section === '' && hair === ''
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
        >
          {t('全部人像')} ({portraits.length})
        </button>
        {(['正脸参考', '造型氛围'] as const).map((sec) => {
          const cnt = portraits.filter((x) => x.分区 === sec).length
          return (
            <button
              key={sec}
              type="button"
              onClick={() => {
                setSection(section === sec ? '' : sec)
                setStyleName('all')
                setShown(60)
              }}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                section === sec
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {term(sec)} ({cnt})
            </button>
          )
        })}
        {HAIRS.map((h) => {
          const cnt = portraits.filter((x) => x.发长 === h).length
          return (
            <button
              key={h}
              type="button"
              onClick={() => {
                setHair(hair === h ? '' : h)
                setStyleName('all')
                setShown(60)
              }}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                hair === h ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {term(h)} ({cnt})
            </button>
          )
        })}
      </div>

      {/* 搜索与发型细分 */}
      <div className="grid gap-3 rounded-[22px] bg-muted p-4 @xl/main:grid-cols-2 @3xl/main:grid-cols-[minmax(0,1fr)_260px_auto]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setShown(60)
            }}
            placeholder={t('搜索发型款式、发色或 ID（如：波波头、狼尾、空气刘海、挑染、韩式）…')}
            className="bg-background pl-9"
          />
        </div>

        <Select
          value={styleName}
          onValueChange={(v) => {
            setStyleName(v)
            setShown(60)
          }}
        >
          <SelectTrigger className="w-full bg-background">
            <SelectValue placeholder={t('全部 51 款日系发型')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('全部 51 款日系发型')}</SelectItem>
            {styleOptions.map((s) => (
              <SelectItem key={s} value={s}>
                {term(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant="ghost"
          size="sm"
          className="h-9"
          onClick={() => {
            setSection('')
            setHair('')
            setStyleName('all')
            setOnlyHot(false)
            setQuery('')
            setShown(60)
          }}
        >
          <RotateCcwIcon className="size-3.5" />
          {t('重置')}
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t('没有找到匹配的人像参考')} description={t('试试更换发型关键词或重置筛选')} />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.slice(0, shown).map((item, idx) => {
            const picked = selectedPortrait?.id === item.id
            return (
              <div
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-[20px] bg-muted p-2 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div
                  onClick={() => setViewerIndex(idx)}
                  className="relative aspect-4/5 cursor-zoom-in overflow-hidden rounded-2xl bg-background"
                >
                  <img
                    src={`/${item.缩略图}`}
                    alt={portraitTitle(item)}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1">
                    <span className="rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {term(item.分区)}
                    </span>
                    <span className="rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-900">
                      {term(item.发长)}
                    </span>
                  </div>
                  {item.热门 && (
                    <span className="absolute right-2 bottom-2 rounded-md bg-orange-500/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      🔥 Top10
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      togglePortrait(item)
                    }}
                    className={cn(
                      'absolute bottom-2 left-2 flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white shadow transition',
                      picked ? 'bg-emerald-600' : 'bg-black/75 hover:bg-primary'
                    )}
                  >
                    {picked ? <CheckIcon className="size-3" /> : <PlusIcon className="size-3" />}
                    {picked ? t('已选') : t('加入配方')}
                  </button>
                </div>

                <div className="px-1.5 pt-2.5 pb-1">
                  <div className="line-clamp-2 min-h-[34px] text-xs leading-snug font-semibold">{portraitStyle(item)}</div>
                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                    <span>{item.id}</span>
                    <span>CC0</span>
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

      {/* 人像大图弹窗 */}
      <Dialog open={viewerIndex !== null} onOpenChange={(o) => !o && setViewerIndex(null)}>
        <DialogContent className="max-h-[90dvh] w-[95vw] max-w-4xl overflow-y-auto p-0 sm:max-w-4xl">
          {currentItem && viewerIndex !== null && (() => {
            const picked = selectedPortrait?.id === currentItem.id
            return (
              <div className="grid md:grid-cols-[1fr_320px]">
                <div className="relative flex max-h-[78dvh] min-h-[min(380px,65dvh)] items-center justify-center bg-muted/60 p-4">
                  <ZoomViewport imageUrl={`/${currentItem.原图}`} alt={portraitTitle(currentItem)} className="min-h-0 h-[58dvh]" />
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label={t('上一张图片')} className="absolute top-1/2 left-3 min-h-11 min-w-11 -translate-y-1/2 rounded-full shadow"
                    onClick={() => setViewerIndex((viewerIndex - 1 + filtered.length) % filtered.length)}
                  >
                    <ChevronLeftIcon className="size-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label={t('下一张图片')} className="absolute top-1/2 right-3 min-h-11 min-w-11 -translate-y-1/2 rounded-full shadow"
                    onClick={() => setViewerIndex((viewerIndex + 1) % filtered.length)}
                  >
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>

                <div className="flex flex-col justify-between gap-4 border-t p-5 md:border-t-0 md:border-l">
                  <div className="space-y-4">
                    <DialogHeader>
                      <div className="flex items-center gap-2">
                        <Badge>{term(currentItem.分区)}</Badge>
                        <Badge variant="outline">{term(currentItem.发长)}</Badge>
                        {currentItem.热门 && <Badge variant="secondary">🔥 Top10</Badge>}
                      </div>
                      <DialogTitle className="mt-2 text-base leading-snug">{portraitTitle(currentItem)}</DialogTitle>
                    </DialogHeader>

                    <div className="flex items-center justify-between rounded-lg bg-muted px-2.5 py-1.5 font-mono text-xs">
                      <span className="truncate">{currentItem.id}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(currentItem.id)
                          toast.success(t('已复制人像 ID'))
                        }}
                        className="ml-2 shrink-0 text-primary hover:underline"
                      >
                        <CopyIcon className="size-3.5" />
                      </button>
                    </div>

                    <dl className="grid grid-cols-[72px_1fr] gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{t('发型款式')}</dt>
                      <dd className="font-medium">{portraitStyle(currentItem)}</dd>
                      <dt className="text-muted-foreground">{t('原图尺寸')}</dt>
                      <dd className="font-medium">
                        {currentItem.宽} × {currentItem.高}
                      </dd>
                      <dt className="text-muted-foreground">{t('授权协议')}</dt>
                      <dd className="font-medium text-emerald-600 dark:text-emerald-400">{t('CC0 1.0 公共领域（可商用）')}</dd>
                    </dl>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button onClick={() => togglePortrait(currentItem)} variant={picked ? 'secondary' : 'default'}>
                      {picked ? <CheckIcon className="size-4" /> : <PlusIcon className="size-4" />}
                      {picked ? t('已在角色配方中（点击移除）') : t('加入角色配方')}
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <a href={`/${currentItem.原图}`} download={`${currentItem.id}.webp`}>
                          <DownloadIcon className="size-3.5" />
                          {t('下载高清原图')}
                        </a>
                      </Button>
                      <Button variant="outline" size="sm" asChild>
                        <a href={`/${currentItem.原图}`} target="_blank" rel="noopener noreferrer">
                          <ExternalLinkIcon className="size-3.5" />
                          {t('新窗口原图')}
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
