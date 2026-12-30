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
  GripVerticalIcon,
  PlusIcon,
  RotateCcwIcon,
  ShoppingCartIcon,
  Trash2Icon,
  XIcon,
  SearchIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from '@/lib/notifications'
import { ANGLES, isNsfwPose, isNsfwPoseSystem, posesQuery } from '@/api/gallery'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  addToPoseCart,
  isExactPoseMatch,
  matchesPoseQuery,
  moveInPoseCart,
  poseCartCopyText,
  poseCode,
  poseCodesAllAngles,
  removeFromPoseCart,
} from '@/lib/poseCode'
import { poseImagePath, poseThumbPath } from '@/lib/recipeImages'
import { cn } from '@/lib/utils'
import { useStudio } from '@/store/studioStore'
import type { PoseGroup, PoseItem } from '@/types/gallery'
import { localSearchText, poseName, t, term } from '@/i18n'

export const Route = createFileRoute('/poses')({
  staticData: { title: '动作姿势库' },
  loader: ({ context }) => context.queryClient.ensureQueryData(posesQuery),
  pendingComponent: () => <Skeleton className="h-[540px] rounded-[22px]" />,
  component: PosesPage,
})

function PosesPage() {
  const { data } = useSuspenseQuery(posesQuery)
  const { recipe, togglePose, safeMode, requestUnlockNsfw, poseDepthMode, setPoseDepthMode } = useStudio()

  const [line, setLine] = useState('')
  const [category, setCategory] = useState('all')
  const [angle, setAngle] = useState('')
  const [viewMode, setViewMode] = useState<'group' | 'single'>('group')
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(60)
  const [hoverAngles, setHoverAngles] = useState<Record<string, string>>({})
  const [viewer, setViewer] = useState<{ groupIndex: number; item: PoseItem } | null>(null)
  // 多姿势购物车：只存 id 到 localStorage，刷新不丢失；与单选的角色配方互不影响
  const [cartIds, setCartIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('pose-cart-v1')
      const parsed = raw ? (JSON.parse(raw) as unknown) : []
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
    } catch {
      return []
    }
  })
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  useEffect(() => {
    try {
      localStorage.setItem('pose-cart-v1', JSON.stringify(cartIds))
    } catch {
      // 隐私模式等无法写入时忽略
    }
  }, [cartIds])
  const cart = useMemo(
    () => cartIds.map((id) => data.items.find((x) => x.id === id)).filter((x): x is PoseItem => Boolean(x)),
    [cartIds, data.items]
  )
  const copyText = async (text: string, message: string) => {
    await navigator.clipboard.writeText(text)
    toast.success(message)
  }
  const copyAllAngles = (items: PoseItem[]) => {
    const codes = poseCodesAllAngles(items)
    void copyText(codes.join('\n'), t('已复制全部 {n} 个视角', { n: codes.length }))
  }
  const copyCurrentCode = (item: PoseItem) => {
    void copyText(poseCode(item), t('已复制编码 {code}', { code: poseCode(item) }))
  }
  const addToCart = (item: PoseItem) => {
    const next = addToPoseCart(cart, item)
    if (next === cart) {
      toast.info(t('{code} 已在购物车中', { code: poseCode(item) }))
      return
    }
    setCartIds(next.map((x) => x.id))
    toast.success(t('已加入购物车：{code}', { code: poseCode(item) }))
  }
  const removeFromCartWithUndo = (item: PoseItem) => {
    const before = cartIds
    setCartIds(removeFromPoseCart(cart, item.id).map((x) => x.id))
    toast.success(t('已删除一条'), {
      action: { label: t('撤销'), onClick: () => setCartIds(before) },
    })
  }
  const clearCartWithUndo = () => {
    const before = cartIds
    setCartIds([])
    toast.success(t('购物车已清空'), {
      action: { label: t('撤销'), onClick: () => setCartIds(before) },
    })
  }

  const activeLine = safeMode && line && isNsfwPoseSystem(line) ? '' : line

  const baseItems = useMemo(
    () => (safeMode ? data.items.filter((x) => !isNsfwPose(x)) : data.items),
    [data.items, safeMode]
  )
  const baseGroups = useMemo(
    () => (safeMode ? data.groups.filter((g) => !isNsfwPose(g)) : data.groups),
    [data.groups, safeMode]
  )
  const visibleLines = useMemo(
    () => (safeMode ? data.lines.filter((l) => !isNsfwPoseSystem(l)) : data.lines),
    [data.lines, safeMode]
  )
  const hiddenNsfwCount = data.items.length - baseItems.length

  const categories = useMemo(() => {
    const filtered = baseItems.filter((x) => !activeLine || x.体系 === activeLine)
    return [...new Set(filtered.map((x) => x.分类).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  }, [baseItems, activeLine])

  const q = query.trim().toLowerCase()

  const filteredGroups = useMemo(() => {
    return baseGroups.filter((g) => {
      if (activeLine && g.system !== activeLine) return false
      if (category !== 'all' && g.category !== category) return false
      return g.items.some((it) => {
        if (angle && it.角度 !== angle) return false
        if (q && !matchesPoseQuery(it, q, localSearchText([poseName(it), it.分类, it.体系]))) return false
        return true
      })
    })
  }, [baseGroups, activeLine, category, angle, q])

  const filteredSingles = useMemo(() => {
    return baseItems.filter((it) => {
      if (activeLine && it.体系 !== activeLine) return false
      if (category !== 'all' && it.分类 !== category) return false
      if (angle && it.角度 !== angle) return false
      if (q && !matchesPoseQuery(it, q, localSearchText([poseName(it), it.分类, it.体系]))) return false
      return true
    })
  }, [baseItems, activeLine, category, angle, q])

  const resetFilters = () => {
    setLine('')
    setCategory('all')
    setAngle('')
    setQuery('')
    setShown(60)
  }

  // Keyboard navigation in dialog
  useEffect(() => {
    if (!viewer) return
    const onKey = (e: KeyboardEvent) => {
      const grp = filteredGroups[viewer.groupIndex]
      if (!grp) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const dir = e.key === 'ArrowRight' ? 1 : -1
        const idx = grp.order.findIndex((x) => x.id === viewer.item.id)
        const nextItem = grp.order[(idx + dir + grp.order.length) % grp.order.length]
        if (nextItem) setViewer({ groupIndex: viewer.groupIndex, item: nextItem })
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const dir = e.key === 'ArrowDown' ? 1 : -1
        const nextIdx = viewer.groupIndex + dir
        if (nextIdx >= 0 && nextIdx < filteredGroups.length) {
          const nextGrp = filteredGroups[nextIdx]
          const nextItem = nextGrp.angles[viewer.item.角度] || nextGrp.order[0]
          setViewer({ groupIndex: nextIdx, item: nextItem })
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewer, filteredGroups])

  const getActiveGroupItem = (group: PoseGroup): PoseItem => {
    // 搜新编码/完整 ID 精确命中时，直接切到对应视角
    const exact = q ? group.order.find((it) => isExactPoseMatch(it, q)) : undefined
    if (exact) return exact
    const overrideAngle = hoverAngles[group.key]
    if (overrideAngle && group.angles[overrideAngle]) return group.angles[overrideAngle]
    if (angle && group.angles[angle]) return group.angles[angle]
    return group.order[0]
  }

  const totalCount = viewMode === 'group' ? filteredGroups.length : filteredSingles.length

  return (
    <>
      <PageHeader
        title={t('动作姿势库')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* 素体白模 / 深度图 切换 */}
            <div className="inline-flex items-center rounded-lg border border-border/70 bg-muted p-0.5">
              <button
                type="button"
                onClick={() => setPoseDepthMode(false)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition',
                  !poseDepthMode
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t('素体白模')}
              </button>
              <button
                type="button"
                onClick={() => setPoseDepthMode(true)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition',
                  poseDepthMode
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t('深度图 (Depth)')}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant={viewMode === 'group' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setViewMode('group')
                  setShown(60)
                }}
              >
                {t('分组')}
              </Button>
              <Button
                variant={viewMode === 'single' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setViewMode('single')
                  setShown(96)
                }}
              >
                {t('单张')}
              </Button>
            </div>
          </div>
        }
      />

      {/* 体系切换药丸 */}
      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
        <button
          type="button"
          onClick={() => {
            setLine('')
            setCategory('all')
            setShown(60)
          }}
          className={cn(
            'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
            activeLine === '' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
        >
          {t('全部')} ({baseItems.length})
        </button>
        {visibleLines.map((l) => {
          const cnt = data.items.filter((x) => x.体系 === l).length
          const isNsfw = isNsfwPoseSystem(l)
          return (
            <button
              key={l}
              type="button"
              onClick={() => {
                setLine(l)
                setCategory('all')
                setShown(60)
              }}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                activeLine === l ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {term(l)} ({cnt}){isNsfw ? ' · 18+' : ''}
            </button>
          )
        })}
        {safeMode && hiddenNsfwCount > 0 && (
          <button
            type="button"
            onClick={() =>
              requestUnlockNsfw(() => {
                setLine('全身单人・性感系')
                setCategory('all')
                setShown(60)
              })
            }
            className="shrink-0 rounded-full border border-dashed border-rose-500/40 bg-rose-500/5 px-3.5 py-1.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
          >
            🔒 {t('解锁 18+ 性感/双人系')} ({hiddenNsfwCount})
          </button>
        )}
      </div>

      {/* 搜索与筛选面板 */}
      <div className="grid gap-3 rounded-[22px] bg-muted p-4 @xl/main:grid-cols-2 @4xl/main:grid-cols-[minmax(0,1fr)_200px_minmax(0,auto)_auto]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setShown(60)
            }}
            placeholder={t('搜索姿势名称、编码 (如 XG-P001-YS / P001)、分类或 ID…')}
            className="bg-background pl-9"
          />
        </div>

        <Select
          value={category}
          onValueChange={(v) => {
            setCategory(v)
            setShown(60)
          }}
        >
          <SelectTrigger className="w-full bg-background">
            <SelectValue placeholder={t('动作分类')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('全部动作分类')}</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>
                {term(c)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-background p-1">
          {['', ...ANGLES].map((a) => (
            <button
              key={a || 'all'}
              type="button"
              onClick={() => {
                setAngle(a)
                setShown(60)
              }}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition',
                angle === a ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {a ? term(a) : t('全部视角')}
            </button>
          ))}
        </div>

        <Button variant="ghost" size="sm" onClick={resetFilters} className="h-9">
          <RotateCcwIcon className="size-3.5" />
          {t('重置')}
        </Button>
      </div>

      {/* 多姿势购物车 */}
      {cart.length > 0 && (
        <div className="rounded-[22px] bg-muted p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <ShoppingCartIcon className="size-4" />
              {t('购物车')}
            </span>
            <span className="text-xs text-muted-foreground">{t('已选 {n} 个', { n: cart.length })}</span>
            <div className="ml-auto flex items-center gap-2">
              <Button
                size="sm"
                onClick={() =>
                  void copyText(poseCartCopyText(cart), t('已复制全部 {n} 条编码', { n: cart.length }))
                }
              >
                <CopyIcon className="size-3.5" />
                {t('一键复制全部编码')}
              </Button>
              <Button size="sm" variant="ghost" onClick={clearCartWithUndo}>
                <Trash2Icon className="size-3.5" />
                {t('清空')}
              </Button>
            </div>
          </div>
          <ul className="mt-3 space-y-1.5">
            {cart.map((item, idx) => (
              <li
                key={item.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) setCartIds(moveInPoseCart(cart, dragIndex, idx).map((x) => x.id))
                  setDragIndex(null)
                }}
                className="flex items-center gap-2 rounded-xl bg-background px-3 py-2"
              >
                <GripVerticalIcon className="size-4 shrink-0 cursor-grab text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-sm font-semibold">{poseCode(item)}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {poseName(item)} · {term(item.角度)}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t('删除')}
                  onClick={() => removeFromCartWithUndo(item)}
                  className="shrink-0 rounded-full p-1 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 列表区 */}
      {totalCount === 0 ? (
        <EmptyState title={t('没有找到匹配的姿势')} description={t('试试更换搜索词或重置筛选条件')} />
      ) : viewMode === 'group' ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filteredGroups.slice(0, shown).map((group, gIdx) => {
            const item = getActiveGroupItem(group)
            const picked = recipe.pose?.id === item.id
            return (
              <div
                key={group.key}
                className="group flex flex-col overflow-hidden rounded-[20px] bg-muted p-2 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div
                  onClick={() => setViewer({ groupIndex: gIdx, item })}
                  className="relative aspect-3/4 cursor-zoom-in overflow-hidden rounded-2xl bg-background"
                >
                  <img
                    src={`/${poseThumbPath(item, poseDepthMode)}`}
                    alt={`${poseName(group)} · ${term(item.角度)}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute top-2 right-2">
                    <span className="rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-900 shadow-xs">
                      {term(item.角度)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      togglePose(item)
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

                <div className="px-1.5 pt-2.5 pb-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title={t('点击复制全部视角编码')}
                      onClick={() => copyAllAngles(group.order)}
                      className={cn(
                        'flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold transition hover:border-primary hover:text-primary',
                        q && isExactPoseMatch(item, q) && 'border-primary bg-primary/10 text-primary'
                      )}
                    >
                      {poseCode(item)}
                      <span className="border-l pl-1 text-[9px] font-medium text-muted-foreground">{t('复制全部')}</span>
                    </button>
                    <span className="text-[11px] text-muted-foreground">{term(item.角度)}</span>
                  </div>
                  <div className="mt-1.5 flex gap-1">
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-foreground px-1 py-1 text-[11px] font-semibold text-background transition hover:opacity-85"
                    >
                      <PlusIcon className="size-3" />
                      {t('加入购物车')}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyCurrentCode(item)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg border px-1 py-1 text-[11px] font-medium transition hover:border-primary hover:text-primary"
                    >
                      <CopyIcon className="size-3" />
                      {t('复制编码')}
                    </button>
                  </div>
                  <div className="mt-2 line-clamp-2 min-h-[36px] text-xs leading-snug font-semibold">{poseName(group)}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="truncate">{term(group.system)}</span>
                    <span className="shrink-0 font-medium text-foreground/80">{term(group.category)}</span>
                  </div>
                </div>

                {/* 5 角度缩略图切换条 */}
                <div className="mt-auto grid grid-cols-5 gap-1 pt-1">
                  {ANGLES.map((ang) => {
                    const angItem = group.angles[ang]
                    if (!angItem) return <div key={ang} />
                    const isCurrent = angItem.id === item.id
                    return (
                      <button
                        key={ang}
                        type="button"
                        onMouseEnter={() => setHoverAngles((prev) => ({ ...prev, [group.key]: ang }))}
                        onClick={() => setHoverAngles((prev) => ({ ...prev, [group.key]: ang }))}
                        className={cn(
                          'overflow-hidden rounded-lg border p-0.5 transition',
                          isCurrent ? 'border-primary bg-background' : 'border-transparent opacity-75 hover:opacity-100'
                        )}
                      >
                        <img
                          src={`/${poseThumbPath(angItem, poseDepthMode)}`}
                          alt={term(ang)}
                          loading="lazy"
                          className="aspect-square w-full rounded-md object-cover"
                        />
                        <span className="mt-0.5 block text-center text-[9px] text-muted-foreground">{term(ang)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filteredSingles.slice(0, shown).map((item) => {
            const picked = recipe.pose?.id === item.id
            const gIdx = filteredGroups.findIndex((g) => g.items.some((x) => x.id === item.id))
            return (
              <div
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-[20px] bg-muted p-2 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div
                  onClick={() => setViewer({ groupIndex: Math.max(0, gIdx), item })}
                  className="relative aspect-3/4 cursor-zoom-in overflow-hidden rounded-2xl bg-background"
                >
                  <img
                    src={`/${poseThumbPath(item, poseDepthMode)}`}
                    alt={poseName(item)}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute top-2 right-2">
                    <span className="rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-900">
                      {term(item.角度)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      togglePose(item)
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
                <div className="px-1.5 pt-2 pb-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title={t('点击复制全部视角编码')}
                      onClick={() => {
                        const grp = data.groups.find((g) => g.items.some((x) => x.id === item.id))
                        copyAllAngles(grp ? grp.order : [item])
                      }}
                      className={cn(
                        'flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold transition hover:border-primary hover:text-primary',
                        q && isExactPoseMatch(item, q) && 'border-primary bg-primary/10 text-primary'
                      )}
                    >
                      {poseCode(item)}
                      <span className="border-l pl-1 text-[9px] font-medium text-muted-foreground">{t('复制全部')}</span>
                    </button>
                    <span className="text-[11px] text-muted-foreground">{term(item.角度)}</span>
                  </div>
                  <div className="mt-1.5 flex gap-1">
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-foreground px-1 py-1 text-[11px] font-semibold text-background transition hover:opacity-85"
                    >
                      <PlusIcon className="size-3" />
                      {t('加入购物车')}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyCurrentCode(item)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg border px-1 py-1 text-[11px] font-medium transition hover:border-primary hover:text-primary"
                    >
                      <CopyIcon className="size-3" />
                      {t('复制编码')}
                    </button>
                  </div>
                  <div className="mt-2 line-clamp-2 text-xs font-semibold">{poseName(item)}</div>
                  <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground">{item.id}</div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {shown < totalCount && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" onClick={() => setShown((s) => s + 60)}>
            {t('加载更多（剩余 {n} {unit}）', { n: totalCount - shown, unit: viewMode === 'group' ? t('组') : t('张') })}
          </Button>
        </div>
      )}

      {/* 高清大图预览弹窗 */}
      <Dialog open={Boolean(viewer)} onOpenChange={(o) => !o && setViewer(null)}>
        <DialogContent className="max-h-[90dvh] w-[95vw] max-w-4xl overflow-y-auto p-0 sm:max-w-4xl">
          {viewer && (() => {
            const grp = filteredGroups[viewer.groupIndex]
            const it = viewer.item
            const picked = recipe.pose?.id === it.id && Boolean(recipe.pose?.useDepth) === poseDepthMode
            const activeImgPath = poseImagePath(it, poseDepthMode)
            return (
              <div className="grid md:grid-cols-[1fr_300px]">
                <div className="relative flex max-h-[78dvh] min-h-[min(360px,65dvh)] items-center justify-center bg-muted/60 p-4">
                  <ZoomViewport imageUrl={`/${activeImgPath}`} alt={poseName(it)} className="min-h-0 h-[58dvh]" />
                  {grp && grp.order.length > 1 && (
                    <>
                      <Button
                        variant="secondary"
                        size="icon"
                        aria-label={t('上一张图片')} className="absolute top-1/2 left-3 min-h-11 min-w-11 -translate-y-1/2 rounded-full shadow"
                        onClick={() => {
                          const idx = grp.order.findIndex((x) => x.id === it.id)
                          const next = grp.order[(idx - 1 + grp.order.length) % grp.order.length]
                          setViewer({ groupIndex: viewer.groupIndex, item: next })
                        }}
                      >
                        <ChevronLeftIcon className="size-4" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="icon"
                        aria-label={t('下一张图片')} className="absolute top-1/2 right-3 min-h-11 min-w-11 -translate-y-1/2 rounded-full shadow"
                        onClick={() => {
                          const idx = grp.order.findIndex((x) => x.id === it.id)
                          const next = grp.order[(idx + 1) % grp.order.length]
                          setViewer({ groupIndex: viewer.groupIndex, item: next })
                        }}
                      >
                        <ChevronRightIcon className="size-4" />
                      </Button>
                    </>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-4 border-t p-5 md:border-t-0 md:border-l">
                  <div className="space-y-4">
                    <DialogHeader>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="font-mono">{poseCode(it)}</Badge>
                        <Badge variant="outline">{term(it.角度)}</Badge>
                        <div className="ml-auto inline-flex items-center rounded-md border bg-muted p-0.5">
                          <button
                            type="button"
                            onClick={() => setPoseDepthMode(false)}
                            className={cn(
                              'rounded px-2 py-0.5 text-[11px] font-medium transition',
                              !poseDepthMode ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground'
                            )}
                          >
                            {t('白模')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPoseDepthMode(true)}
                            className={cn(
                              'rounded px-2 py-0.5 text-[11px] font-medium transition',
                              poseDepthMode ? 'bg-primary text-primary-foreground shadow-2xs' : 'text-muted-foreground'
                            )}
                          >
                            {t('深度图')}
                          </button>
                        </div>
                      </div>
                      <DialogTitle className="mt-2 text-lg leading-snug">{poseName(it)}</DialogTitle>
                    </DialogHeader>

                    <button
                      type="button"
                      title={t('点击复制全部视角编码')}
                      onClick={() => copyAllAngles(grp ? grp.order : [it])}
                      className="flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition hover:border-primary"
                    >
                      <span className="font-mono text-sm font-bold">{poseCode(it)}</span>
                      <span className="border-l pl-2 text-[10px] text-muted-foreground">{t('复制全部')}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{term(it.角度)}</span>
                    </button>
                    <div className="flex items-center justify-between rounded-lg bg-muted px-2.5 py-1.5 font-mono text-xs">
                      <span className="truncate">{it.id}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(it.id)
                          toast.success(t('已复制姿势 ID'))
                        }}
                        className="ml-2 shrink-0 text-primary hover:underline"
                      >
                        <CopyIcon className="size-3.5" />
                      </button>
                    </div>

                    {grp && (
                      <div>
                        <div className="mb-1.5 text-xs font-medium text-muted-foreground">{t('切换视角（← / →）')}</div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {ANGLES.map((ang) => {
                            const angItem = grp.angles[ang]
                            if (!angItem) return null
                            return (
                              <button
                                key={ang}
                                type="button"
                                onClick={() => setViewer({ groupIndex: viewer.groupIndex, item: angItem })}
                                className={cn(
                                  'overflow-hidden rounded-lg border p-0.5',
                                  angItem.id === it.id ? 'border-primary bg-muted' : 'border-transparent opacity-70'
                                )}
                              >
                                <img src={`/${poseThumbPath(angItem, poseDepthMode)}`} alt={term(ang)} className="aspect-square w-full rounded object-cover" />
                                <span className="mt-0.5 block text-center text-[10px]">{term(ang)}</span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    <dl className="grid grid-cols-[68px_1fr] gap-y-1.5 text-xs">
                      <dt className="text-muted-foreground">{t('所属体系')}</dt>
                      <dd className="font-medium">{term(it.体系)}</dd>
                      <dt className="text-muted-foreground">{t('动作分类')}</dt>
                      <dd className="font-medium">{term(it.分类)}</dd>
                      <dt className="text-muted-foreground">{t('当前模式')}</dt>
                      <dd className="font-medium">{poseDepthMode ? t('深度图 (Depth Map)') : t('3D 素体白模')}</dd>
                      <dt className="text-muted-foreground">{t('原图尺寸')}</dt>
                      <dd className="font-medium">900 × 1200 {poseDepthMode ? 'WebP' : 'PNG'}</dd>
                    </dl>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Button onClick={() => addToCart(it)}>
                        <PlusIcon className="size-4" />
                        {t('加入购物车')}
                      </Button>
                      <Button variant="outline" onClick={() => copyCurrentCode(it)}>
                        <CopyIcon className="size-4" />
                        {t('复制编码')}
                      </Button>
                    </div>
                    <Button onClick={() => togglePose(it)} variant={picked ? 'secondary' : 'default'}>
                      {picked ? <CheckIcon className="size-4" /> : <PlusIcon className="size-4" />}
                      {picked ? t('已在角色配方中（点击移除）') : t('加入角色配方（{mode}）', { mode: poseDepthMode ? t('深度图') : t('白模') })}
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <a href={`/${activeImgPath}`} download={`${it.id}${poseDepthMode ? '_depth.webp' : '.png'}`}>
                          <DownloadIcon className="size-3.5" />
                          {poseDepthMode ? t('下载深度图') : t('下载 PNG')}
                        </a>
                      </Button>
                      <Button variant="outline" size="sm" asChild>
                        <a href={`/${activeImgPath}`} target="_blank" rel="noopener noreferrer">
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
