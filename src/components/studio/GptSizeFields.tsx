import { Field } from '@/components/common/FormSection'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { t } from '@/i18n'
import {
  describeGptSize, GPT_RATIOS, GPT_SIZES, resolveGptSize, sizeForRatio, STANDARD_SIZES, usesStandardSizes,
  type GptImageSize,
} from '@/lib/gptImageSizes'

interface Props {
  model: string
  size: GptImageSize
  onChange: (size: GptImageSize) => void
}

export function GptSizeFields({ model, size, onChange }: Props) {
  const current = resolveGptSize(model, size)
  if (usesStandardSizes(model)) {
    return (
      <Field label={t('输出尺寸 (size)')} htmlFor="gpt-size">
        <Select value={current} onValueChange={value => onChange(value as GptImageSize)}>
          <SelectTrigger id="gpt-size" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STANDARD_SIZES.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
    )
  }

  const choice = describeGptSize(current)
  function changeRatio(value: string) {
    const ratio = GPT_RATIOS.find(item => item === value)
    onChange(ratio ? sizeForRatio(ratio, choice?.resolution ?? '1K') : 'auto')
  }

  return (
    <div className="grid min-w-0 gap-3 @sm/section:grid-cols-2 @lg/section:col-span-2">
      <Field label={t('画幅')} htmlFor="gpt-ratio">
        <Select value={choice?.ratio ?? 'auto'} onValueChange={changeRatio}>
          <SelectTrigger id="gpt-ratio" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">auto</SelectItem>
            {GPT_RATIOS.map(ratio => <SelectItem key={ratio} value={ratio}>{ratio}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      <Field label={t('分辨率')} htmlFor="gpt-resolution">
        <Select disabled={!choice} value={current} onValueChange={value => onChange(value as GptImageSize)}>
          <SelectTrigger id="gpt-resolution" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {choice ? Object.entries(GPT_SIZES[choice.ratio]).map(([level, pixels]) => (
              <SelectItem key={pixels} value={pixels}>
                {level === 'standard' ? pixels : `${level} · ${pixels}`}
              </SelectItem>
            )) : <SelectItem value="auto">auto</SelectItem>}
          </SelectContent>
        </Select>
      </Field>
    </div>
  )
}
