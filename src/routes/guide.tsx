import { createFileRoute } from '@tanstack/react-router'
import { Section } from '@/components/common/FormSection'
import { PageHeader } from '@/components/common/PageHeader'
import { Badge } from '@/components/ui/badge'
import { t, tn } from '@/i18n'

export const Route = createFileRoute('/guide')({
  staticData: { title: '使用指南与免责声明' },
  component: GuidePage,
})

function GuidePage() {
  return (
    <>
      <PageHeader title={t('使用指南与免责声明')} />

      <Section title={t('角色合成流程')} className="@lg/section:grid-cols-3">
        <div className="rounded-2xl bg-background p-4">
          <Badge>{t('1. 人像')}</Badge>
          <h3 className="mt-2 text-sm font-semibold">{t('人像颜值库 (1,499)')}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('挑选五官与发型参考，或在合成台直接上传自定义人像图，锁定角色面部特征。')}
          </p>
        </div>

        <div className="rounded-2xl bg-background p-4">
          <Badge>{t('2. 服装')}</Badge>
          <h3 className="mt-2 text-sm font-semibold">{t('服装穿搭库 (3,224)')}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('按全部 / 现实 / 二次元及来源、分类、标签挑选；含ギア写实 1,407 套、Shisei 中国历代 57 套（227 视角）、ギア动漫 1,320 套与 CharaDB 二次元 440 套。')}
          </p>
        </div>

        <div className="rounded-2xl bg-background p-4">
          <Badge>{t('3. 姿势 + 附图')}</Badge>
          <h3 className="mt-2 text-sm font-semibold">{t('动作姿势库 (2,600)')}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('520 组自研原创 5 视角姿势，每视角均提供 3D 球关节人偶、1:1 漫画线稿与 Depth 深度图三版本（共 7,800 张），结合云端 API 或本地 ComfyUI 一键生成角色立绘。')}
          </p>
        </div>
      </Section>

      <Section title={t('免责声明与合规使用规范（必读）')} className="@lg/section:grid-cols-1">
        <div className="space-y-2.5 rounded-2xl bg-background p-4 text-xs leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">{t('1. 仅供学习与合法艺术创作（严禁违法）：')}</strong>
            {t('本项目（含网页工作台、本地 ComfyUI 插件与工作流模板）')}
            <strong className="text-foreground">{t('仅供个人学习、人体结构研究、插画构图参考与技术交流使用')}</strong>
            {t('。严禁使用本工具生成、制作或传播任何违反法律法规、淫秽色情、暴力违禁内容，严禁未经他人明确授权上传真实人物照片进行换脸或深伪合成（Deepfake）等侵犯他人肖像权、隐私权与名誉权的行为。')}
          </p>
          <p>
            <strong className="text-foreground">{t('2. NSFW（18+）敏感内容提示：')}</strong>
            {t('图库中包含部分 18+ 艺术向球关节姿势（全身单人・性感魅惑、双人亲密・浪漫张力）与内衣/性感穿搭参考，旨在服务绘画与动作设计练习。系统默认开启「安全模式 (SFW)」屏蔽上述分类，')}
            <strong className="text-rose-600 dark:text-rose-400">{t('未满 18 周岁的未成年人严禁关闭安全模式或访问相关内容')}</strong>{t('。')}
          </p>
          <p>
            <strong className="text-foreground">{t('3. 隐私保护与使用者责任归属：')}</strong>
            {t('本工作台为纯前端本地应用，所有 AI 生图请求均由使用者自行配置的云端 API Key 或使用者本机 ComfyUI 环境直接执行，平台不收集、不存储任何用户上传的图片或生成结果。')}
            <strong className="text-foreground">{t('因使用者违规使用或不当传播所产生的一切法律责任，均由使用者本人独立承担，与本项目及维护者无关。')}</strong>
          </p>
        </div>
      </Section>

      <Section title={t('数据来源与版权说明')} className="@lg/section:grid-cols-1">
        <div className="space-y-2.5 rounded-2xl bg-background p-4 text-xs leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">{t('• 本项目自研原创资产：')}</strong>
            {t('1,000 张角色设定卡与 520 组 / 2,600 视角（7,800 张 3D 球关节人偶 + 1:1 漫画线稿 + Depth Anything V2 深度图）动作姿势库均为本项目独立原创生成，拥有完整自有版权，免费供个人学习与 AI 绘画创作参考。')}
          </p>
          <p>
            <strong className="text-foreground">{t('• 原作者版权归属：')}</strong>
            {tn('本仓库现实服装（{costume}）、动漫服装与人像（{portrait}）参考图与原始元数据源自原作者 {author} 公开站点，著作权归原作者所有。本仓库仅为中文本地化翻译整理与前端工程学习存档，不对原始图片主张任何所有权。', {
              costume: <code>ai-costume-gallery.pages.dev</code>,
              portrait: <code>ai-portrait-gallery.pages.dev</code>,
              author: <strong className="text-foreground">ギア（@giaaibusi）</strong>,
            })}
          </p>
          <p>
            <strong className="text-foreground">{t('• 二次元服装来源：')}</strong>
            {tn('440 套二次元服装源自 {charadb}（标签与名称遵循 CC0，图片从原站在线加载，仅供学习与生图参考，禁止用于真人/未成年人或将原图二次分发，详见 {license}）。', {
              charadb: <a className="underline hover:text-foreground" href="https://charadb-2fi.pages.dev/" target="_blank" rel="noopener noreferrer">たき AI · CharaDB</a>,
              license: <a className="underline hover:text-foreground" href="https://github.com/taki-ttt/charadb/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">{t('原作者说明')}</a>,
            })}
          </p>
          <p>
            <strong className="text-foreground">{t('• 使用与分发限制：')}</strong>
            {tn('人像库遵循 {cc0}；原有姿势库与现实服装库免费供个人学习与 AI 生图参考使用，{noResale}。', {
              cc0: <strong className="text-emerald-600 dark:text-emerald-400">{t('CC0 1.0 协议')}</strong>,
              noResale: <strong className="text-foreground">{t('严禁将本图库原始图片打包转售或用于付费分发')}</strong>,
            })}
          </p>
        </div>
      </Section>
    </>
  )
}
