export const BATCH_SIZES = [1, 2, 4, 8] as const
export type BatchSize = (typeof BATCH_SIZES)[number]
export type GenerationOutcome = 'saved' | 'failed' | 'stop'

export interface BatchProgress {
  total: BatchSize
  saved: number
  status: 'running' | 'pausing' | 'paused' | 'failed' | 'cancelling'
}

/** Only one request may own the studio's active task record at a time. */
export class GenerationBatch {
  private progress: BatchProgress | null
  private readonly generateOne: () => Promise<GenerationOutcome>
  private readonly onChange: (progress: BatchProgress | null) => void

  constructor(
    total: BatchSize,
    generateOne: () => Promise<GenerationOutcome>,
    onChange: (progress: BatchProgress | null) => void,
  ) {
    this.progress = { total, saved: 0, status: 'paused' }
    this.generateOne = generateOne
    this.onChange = onChange
  }

  private update(progress: BatchProgress | null) {
    this.progress = progress
    this.onChange(progress)
  }

  pause() {
    const current = this.progress
    if (current?.status === 'running' && current.saved + 1 < current.total) {
      this.update({ ...current, status: 'pausing' })
    }
  }

  cancel() {
    const current = this.progress
    if (!current) return
    // Finish saving the in-flight image before releasing the queue.
    if (current.status === 'paused' || current.status === 'failed') this.update(null)
    else this.update({ ...current, status: 'cancelling' })
  }

  async run() {
    if (!this.progress || !['paused', 'failed'].includes(this.progress.status)) return
    this.update({ ...this.progress, status: 'running' })
    while (this.progress) {
      const result = await this.generateOne()
      const { total, saved, status } = this.progress
      if (result === 'stop' || status === 'cancelling') return this.update(null)
      if (result === 'failed') return this.update({ total, saved, status: 'failed' })
      if (saved + 1 === total) return this.update(null)
      const next = { total, saved: saved + 1 }
      if (status === 'pausing') return this.update({ ...next, status: 'paused' })
      this.update({ ...next, status: 'running' })
    }
  }
}
