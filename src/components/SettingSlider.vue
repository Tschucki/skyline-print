<script setup lang="ts">
import { useId } from 'vue'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'

const props = defineProps<{ label: string, hint?: string, unit: string, min: number, max: number, step: number }>()
const model = defineModel<number>({ required: true })
const id = useId()

function set(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return
  model.value = Number(Math.min(props.max, Math.max(props.min, value)).toFixed(2))
}

function commit(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.value !== '') set(input.valueAsNumber)
  input.value = String(model.value)
}
</script>

<template>
  <Field>
    <div class="flex items-center justify-between gap-2">
      <FieldLabel :for="id">
        {{ label }}
      </FieldLabel>
      <div class="flex items-center gap-1.5">
        <Input
          :id="id" type="number" inputmode="decimal" class="h-7 w-16 text-right"
          :model-value="model" :min="min" :max="max" :step="step" @change="commit"
        />
        <span class="w-6 text-sm text-muted-foreground">{{ unit }}</span>
      </div>
    </div>
    <Slider :model-value="[model]" :min="min" :max="max" :step="step" :aria-label="label" @update:model-value="v => set(v?.[0])" />
    <FieldDescription v-if="hint">
      {{ hint }}
    </FieldDescription>
  </Field>
</template>
