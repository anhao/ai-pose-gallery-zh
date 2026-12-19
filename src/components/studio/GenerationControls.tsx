import { LoaderCircleIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { t } from '@/i18n'
import { BATCH_SIZES, type BatchSize } from '@/lib/generationBatch'
import { useStudio } from '@/store/studioStore'

interface Props {
  disabled: boolean
  onGenerate: () => void
}

export function GenerationControls({ disabled, onGenerate }: Props) {
  const { isGenerating, batchSize, setBatchSize, batch, pauseBatch, resumeBatch, cancelBatch } = useStudio()

  if (batch) {
    const { saved, total, status } = batch
    const waiting = status === 'paused' || status === 'failed'
    const messages = {
      running: t('正在生成第 {n} 张', { n: saved + 1 }),
      pausing: t('当前图片完成后暂停'),
      cancelling: t('当前图片完成后停止'),
      paused: t('批量生成已暂停'),
      failed: t('第 {n} 张生成失败', { n: saved + 1 }),
    }
    return (
      <div className="min-w-0 space-y-3">
        <div role="status" className="flex flex-wrap justify-between gap-2 text-sm">
          <span>{messages[status]}</span>
          <span className="tabular-nums text-muted-foreground">{t('已保存 {saved} / {total}', { saved, total })}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {waiting && (
            <Button className="min-h-11" onClick={resumeBatch}>
              {status === 'failed' ? t('重试并继续') : t('继续生成')}
            </Button>
          )}
          {status === 'running' && saved + 1 < total && (
            <Button variant="outline" className="min-h-11" onClick={pauseBatch}>{t('暂停队列')}</Button>
          )}
          {status !== 'cancelling' && (waiting || saved + 1 < total) && (
            <Button variant="outline" className="min-h-11" onClick={cancelBatch}>{t('取消剩余任务')}</Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select disabled={disabled} value={String(batchSize)} onValueChange={(value) => setBatchSize(Number(value) as BatchSize)}>
          <SelectTrigger aria-label={t('生成张数')} className="min-h-11 bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BATCH_SIZES.map((n) => (
              <SelectItem key={n} value={String(n)}>{n === 1 ? t('单张') : t('{n} 张', { n })}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={onGenerate} disabled={disabled} className="h-11 flex-1 text-sm font-semibold">
          {isGenerating ? <LoaderCircleIcon className="size-4 animate-spin" /> : <SparklesIcon className="size-4" />}
          {isGenerating ? t('生成中…') : t('生成角色图')}
        </Button>
      </div>
      {batchSize > 1 && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t('使用相同参数逐张生成，每张单独提交并保存。刷新会清空待生成队列。')}
        </p>
      )}
    </div>
  )
}
