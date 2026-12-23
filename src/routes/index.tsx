import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRightIcon,
  CheckIcon,
  FlameIcon,
  LayersIcon,
  PersonStandingIcon,
  PlugIcon,
  PlusIcon,
  ShirtIcon,
  SparklesIcon,
  UserRoundIcon,
} from 'lucide-react'
import { charactersQuery, costumesQuery, portraitsQuery, posesQuery } from '@/api/gallery'
import { PageHeader } from '@/components/common/PageHeader'
import { StatCard } from '@/components/common/StatCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useStudio } from '@/store/studioStore'
import { referenceImageUrl } from '@/lib/recipeImages'
import { characterName, characterTitle, costumeName, formatNumber, portraitStyle, portraitTitle, t, term } from '@/i18n'

export const Route = createFileRoute('/')({
  staticData: { title: '图库总览' },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(posesQuery),
      context.queryClient.ensureQueryData(costumesQuery),
      context.queryClient.ensureQueryData(portraitsQuery),
      context.queryClient.ensureQueryData(charactersQuery),
    ]),
  pendingComponent: () => <Skeleton className="h-[520px] rounded-[22px]" />,
  component: DashboardPage,
})

function DashboardPage() {
  const { data: posesData } = useSuspenseQuery(posesQuery)
  const { data: costumes } = useSuspenseQuery(costumesQuery)
  const { data: portraits } = useSuspenseQuery(portraitsQuery)
  const { data: characters } = useSuspenseQuery(charactersQuery)
  const { recipe, togglePortrait, toggleCharacter } = useStudio()

  const topPortraits = portraits.filter((p) => p.热门).slice(0, 10)
  const featuredCharacterIds = ['char_101', 'char_231', 'char_201', 'char_039', 'char_057', 'char_093']
  const featuredCharacters = featuredCharacterIds
    .map((id) => characters.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
  const entryCharacters = featuredCharacters.slice(0, 4)
  const totalImages = posesData.items.length + costumes.length + portraits.length + characters.length

  return (
    <>
      <PageHeader
        title={t('AI 角色参考库')}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/mcp-guide">
              <PlugIcon className="size-3.5" />
              {t('MCP 接入')}
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-wide text-white uppercase">
                NEW
              </span>
            </Link>
          </Button>
        }
      />

      {/* 核心数据指标卡片 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          title={t('总参考图')}
          value={formatNumber(totalImages)}
          icon={<LayersIcon />}
          desc={t('{n} 本地高清图', { n: formatNumber(posesData.items.length * 4 + 2814 + 454 + portraits.length * 2 + characters.length * 2) })}
        />
        <StatCard
          title={t('动作姿势 (Pose)')}
          value={t('{n} 组', { n: posesData.groups.length })}
          icon={<PersonStandingIcon />}
          desc={t('{n} 视角 · 3D/线稿/深度', { n: formatNumber(posesData.items.length) })}
        />
        <StatCard
          title={t('服装穿搭 (Costume)')}
          value={t('{n} 套', { n: formatNumber(costumes.length) })}
          icon={<ShirtIcon />}
          desc={t('现实 1,407 · 二次元 440')}
        />
        <StatCard
          title={t('人像颜值 (Portrait)')}
          value={t('{n} 张', { n: formatNumber(portraits.length) })}
          icon={<UserRoundIcon />}
          desc={t('CC0 协议 · 51 款发型')}
        />
      </div>

      {/* 四大核心图库入口卡片 */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
        <Link
          to="/characters"
          className="group flex flex-col justify-between rounded-[20px] bg-muted p-4 transition hover:bg-muted/70"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold xl:text-base">
              {t('🪪 原创角色卡')}
              <span className="shrink-0 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-wide text-white uppercase">
                NEW
              </span>
            </h2>
            <Badge variant="secondary" className="shrink-0">{characters.length}</Badge>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {entryCharacters.map((c) => (
              <img
                key={c.id}
                src={`/${c.缩略图}`}
                alt={`${characterName(c)} · ${characterTitle(c)}`}
                loading="lazy"
                className="aspect-3/2 w-full rounded-lg bg-background object-cover"
              />
            ))}
          </div>
        </Link>

        <Link
          to="/poses"
          className="group flex flex-col justify-between rounded-[20px] bg-muted p-4 transition hover:bg-muted/70"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t('🕺 动作姿势库')}</h2>
            <Badge variant="secondary">{formatNumber(posesData.items.length)}</Badge>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {posesData.groups.slice(0, 4).map((g) => (
              <img
                key={g.key}
                src={`/${g.order[0].缩略图}`}
                alt={g.name}
                loading="lazy"
                className="aspect-2/3 w-full rounded-lg bg-background object-contain"
              />
            ))}
          </div>
        </Link>

        <Link
          to="/costumes"
          className="group flex flex-col justify-between rounded-[20px] bg-muted p-4 transition hover:bg-muted/70"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t('👗 服装穿搭库')}</h2>
            <Badge variant="secondary">{costumes.length.toLocaleString('zh-CN')}</Badge>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {costumes.slice(0, 4).map((c) => (
              <img
                key={c.id}
                src={referenceImageUrl(c.缩略图)}
                alt={costumeName(c)}
                loading="lazy"
                className="aspect-3/4 w-full rounded-lg bg-background object-cover"
              />
            ))}
          </div>
        </Link>

        <Link
          to="/portraits"
          className="group flex flex-col justify-between rounded-[20px] bg-muted p-4 transition hover:bg-muted/70"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t('👤 人像颜值库')}</h2>
            <Badge variant="secondary">1,499</Badge>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {portraits.slice(0, 4).map((p) => (
              <img
                key={p.id}
                src={`/${p.缩略图}`}
                alt={portraitTitle(p)}
                loading="lazy"
                className="aspect-3/4 w-full rounded-lg bg-background object-cover"
              />
            ))}
          </div>
        </Link>
      </div>

      {/* 精选原创角色卡速选区 */}
      <section className="rounded-[20px] bg-muted p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold sm:text-base">
            <SparklesIcon className="size-4 text-primary" />
            {t('精选原创角色卡')}
            <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-wide text-white uppercase">
              NEW
            </span>
          </h2>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/characters">
              {t('全部')} ({characters.length})
              <ArrowRightIcon className="size-3.5" />
            </Link>
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {featuredCharacters.map((item) => {
            const picked = recipe.mode === 'character' && recipe.character?.id === item.id
            return (
              <div
                key={item.id}
                onClick={() => toggleCharacter(item)}
                className="group relative cursor-pointer overflow-hidden rounded-xl bg-background transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-3/2 overflow-hidden">
                  <img
                    src={`/${item.缩略图}`}
                    alt={`${characterName(item)} · ${characterTitle(item)}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {term(item.分类)}
                  </span>
                  <span
                    className={`absolute right-2 bottom-2 flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-white shadow ${
                      picked ? 'bg-emerald-600' : 'bg-black/70 group-hover:bg-primary'
                    }`}
                  >
                    {picked ? <CheckIcon className="size-3" /> : <PlusIcon className="size-3" />}
                    {picked ? t('已加入') : t('加入参考')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{characterName(item)}</div>
                    <div className="truncate text-[11px] text-muted-foreground">{characterTitle(item)}</div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{item.id}</span>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* 热门人像 Top10 速选区 */}
      <section className="rounded-[20px] bg-muted p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold sm:text-base">
            <FlameIcon className="size-4 text-orange-500" />
            {t('热门人像 Top 10')}
          </h2>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/portraits">
              {t('全部')}
              <ArrowRightIcon className="size-3.5" />
            </Link>
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:grid-cols-10">
          {topPortraits.map((item, idx) => {
            const picked = recipe.portrait?.id === item.id
            return (
              <div
                key={item.id}
                onClick={() => togglePortrait(item)}
                className="group relative cursor-pointer overflow-hidden rounded-xl bg-background transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-4/5 overflow-hidden">
                  <img
                    src={`/${item.缩略图}`}
                    alt={portraitTitle(item)}
                    loading="lazy"
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                  <span className="absolute top-1.5 left-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    #{idx + 1}
                  </span>
                  <span
                    className={`absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-full text-white shadow ${
                      picked ? 'bg-emerald-600' : 'bg-black/65 group-hover:bg-primary'
                    }`}
                  >
                    {picked ? <CheckIcon className="size-3.5" /> : <PlusIcon className="size-3.5" />}
                  </span>
                </div>
                <div className="p-1.5">
                  <div className="truncate text-[11px] font-medium">{portraitStyle(item)}</div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* 底部免责声明提示条 */}
      <footer className="rounded-[18px] border border-border/60 bg-muted/50 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <strong className="text-foreground">{t('⚠️ 免责声明：')}</strong>
        {t('本站原有姿势与现实服饰参考图源自 X 创作者')}{' '}
        <a
          href="https://x.com/giaaibusi"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-foreground"
        >
          {t('ギア (@giaaibusi)')}
        </a>{' '}
        {t('公开分享。新增二次元服装来自 たき AI · CharaDB，仅收录元数据，图片从来源站点读取，各素材适用各自条件。默认已开启「安全模式 (SFW)」隐藏 18+ 敏感分类，未满 18 周岁请勿关闭。本工具与素材')}
        <strong className="text-foreground">{t('仅供个人学习与合法艺术创作使用，严禁用于任何违法违规或侵害他人肖像权用途')}</strong>{t('。')}{' '}
        <Link to="/guide" className="font-medium text-primary underline">
          {t('查看完整免责声明 →')}
        </Link>
      </footer>
    </>
  )
}
