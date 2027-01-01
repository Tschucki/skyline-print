<script setup lang="ts">
import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { t } from '@/lib/i18n'
import type { PresetId } from '@/lib/skyline/settings'
import { presets } from '@/lib/skyline/settings'

defineProps<{ selected: PresetId }>()
const emit = defineEmits<{ select: [id: PresetId] }>()
</script>

<template>
  <FieldSet>
    <FieldLegend>{{ t.preset }}</FieldLegend>
    <RadioGroup class="gap-4" :model-value="selected" @update:model-value="id => emit('select', id as PresetId)">
      <Field v-for="p in presets" :key="p.id" orientation="horizontal">
        <RadioGroupItem :id="`preset-${p.id}`" :value="p.id" />
        <FieldContent>
          <FieldLabel :for="`preset-${p.id}`">
            {{ t.presets[p.id][0] }}
          </FieldLabel>
          <FieldDescription>{{ t.presets[p.id][1] }}</FieldDescription>
        </FieldContent>
      </Field>
    </RadioGroup>
  </FieldSet>
</template>
