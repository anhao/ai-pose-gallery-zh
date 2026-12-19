import type { ComfyTaskHandle } from '@/services/aiGenerator'
import type { PixAiTaskHandle } from '@/services/pixai'
import type { ImagineArtTaskHandle } from '@/services/imagineart'
import type { GenerationSnapshot, ImageProviderId } from '@/types/gallery'

export type TaskHandle = ComfyTaskHandle | PixAiTaskHandle | ImagineArtTaskHandle
export interface ActiveTask {
  task?: TaskHandle
  paused?: boolean
  provider?: ImageProviderId
  baseUrl?: string
  prompt: string
  summary: string
  unknown?: boolean
  snapshot?: GenerationSnapshot
}
export function migrateActiveTask(record: ActiveTask): ActiveTask {
  if (!record.task || record.task.provider || !('promptId' in record.task)) return record
  return { ...record, provider: 'comfyui', task: { ...record.task, provider: 'comfyui' as const } }
}
export function taskHistoryId(task?: TaskHandle): string {
  if (!task) return crypto.randomUUID()
  return 'taskId' in task ? `${task.provider}:${task.baseUrl}:${task.taskId}` : `comfy:${task.baseUrl}:${task.promptId}`
}
