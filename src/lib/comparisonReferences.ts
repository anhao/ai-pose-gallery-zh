import type { ExtraReferenceImage, GenerationHistoryItem, RecipeState } from '@/types/gallery'
import { parseParameterWorkflow, workflowIdentity } from './comfyWorkflowParameters'
import { referenceImageUrl } from './recipeImages'
import { comfyRecipeMappedImageNodes, isDualCharacter, recipeCharacters, recipeReferences } from './recipeCharacters'
import { costumeName, portraitTitle, poseName, t, term } from '@/i18n'

export interface ComparisonReference { id: string; label: string; url: string }

/** Localize the displayed names without changing the prompt or the reference order. */
export function displayReferences(recipe: RecipeState, workflowImages: ExtraReferenceImage[] = []) {
  const characters = recipeCharacters(recipe)
  return recipeReferences(recipe, workflowImages).map((ref) => {
    const character = characters.find((item) => item.slot === ref.character)
    let label = t(ref.label)
    let name = ref.name
    if (character) {
      const kind = ref.kind === 'portrait' ? t('人像') : t('服装')
      label = isDualCharacter(recipe) ? t('{character} · {kind}（{position}）', {
        character: t(character.label), kind, position: t(character.position),
      }) : kind
      if (ref.kind === 'portrait' && character.portrait) name = portraitTitle(character.portrait)
      if (ref.kind === 'costume' && character.costume) name = costumeName(character.costume)
    } else if (ref.kind === 'pose' && recipe.pose) {
      const pose = recipe.pose
      name = `${poseName(pose)} (${term(pose.角度)}${pose.useDepth ? t(' · 深度图') : ''})`
    }
    return { ...ref, label, name }
  })
}

/** Only the submitted record supplies references; never consult the current editor. */
export function comparisonReferences(result: GenerationHistoryItem): ComparisonReference[] {
  const snapshot = result.snapshot
  if (!snapshot?.recipe) return []
  const { recipe } = snapshot
  const workflowImages: ExtraReferenceImage[] = []
  const cp = snapshot.settings?.comfyuiParams
  const submitted = snapshot.submittedWorkflowJson && parseParameterWorkflow(snapshot.submittedWorkflowJson)
  const original = cp && parseParameterWorkflow(cp.workflowJson)
  const identity = recipe.workflowImagesIdentity
  if (result.provider === 'comfyui' && cp && submitted && original && identity &&
    (identity === workflowIdentity(cp.workflowJson) || identity === workflowIdentity(snapshot.submittedWorkflowJson!))) {
    const mapped = comfyRecipeMappedImageNodes(recipe, cp)
    for (const [nodeId, image] of Object.entries(recipe.workflowImages || {})) {
      const node = submitted[nodeId]
      if (mapped.includes(nodeId) || !node || node.class_type !== original[nodeId]?.class_type || typeof node.inputs.image !== 'string' || !node.inputs.image.trim() || node.inputs.image === '无') continue
      workflowImages.push({ ...image, id: nodeId })
    }
  }
  return displayReferences(recipe, workflowImages).map((ref) => ({
    id: ref.id,
    label: `${t('图{number}', { number: ref.number })} · ${ref.label} · ${ref.name}`,
    url: referenceImageUrl(ref.src),
  }))
}
