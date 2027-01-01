<script setup lang="ts">
import { computed } from 'vue'
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatNumber, t } from '@/lib/i18n'
import type { Settings, TextMode } from '@/lib/skyline/settings'
import SettingSlider from './SettingSlider.vue'
import SettingSwitch from './SettingSwitch.vue'

// Das Objekt gehört useSkyline und ist reaktiv, hier werden nur seine Felder gesetzt
const { settings } = defineProps<{ settings: Settings, maxSlope: number }>()

const textMode = computed({
  get: () => settings.text,
  // Ein Klick auf die aktive Auswahl würde sie sonst leeren
  set: (v: TextMode | undefined) => { if (v) settings.text = v },
})
const percent = (key: 'scale' | 'towerScale') => computed({
  get: () => Math.round(settings[key] * 100),
  set: (v: number) => { settings[key] = v / 100 },
})
const scale = percent('scale')
const towerScale = percent('towerScale')

const selects = [
  { key: 'nozzle', values: [0.2, 0.4, 0.6, 0.8] },
  { key: 'layerHeight', values: [0.08, 0.1, 0.12, 0.16, 0.2, 0.24, 0.28, 0.3, 0.4] },
] as const
</script>

<template>
  <FieldGroup class="gap-8">
    <FieldSet>
      <FieldLegend variant="label">
        {{ t.base }}
      </FieldLegend>
      <SettingSlider v-model="settings.slope" :label="t.slope" unit="°" :min="0" :max="maxSlope" :step="1" />
      <SettingSwitch v-model="settings.keepFootprint" :label="t.keepFootprint" :hint="t.keepFootprintHint" />
      <SettingSlider
        v-model="settings.footChamfer" :label="t.footChamfer" unit="mm" :min="0" :max="0.8" :step="0.1"
        :hint="t.footChamferHint"
      />
    </FieldSet>

    <FieldSet>
      <FieldLegend variant="label">
        {{ t.text }}
      </FieldLegend>
      <ToggleGroup v-model="textMode" type="single" orientation="horizontal" variant="outline" class="w-full" :aria-label="t.textMode">
        <ToggleGroupItem value="raised" class="flex-1">
          {{ t.raised }}
        </ToggleGroupItem>
        <ToggleGroupItem value="engraved" class="flex-1">
          {{ t.engraved }}
        </ToggleGroupItem>
        <ToggleGroupItem value="none" class="flex-1">
          {{ t.none }}
        </ToggleGroupItem>
      </ToggleGroup>
      <template v-if="settings.text !== 'none'">
        <SettingSlider v-model="settings.textDepth" :label="t.textDepth" unit="mm" :min="0.2" :max="1.5" :step="0.1" />
        <SettingSlider v-model="settings.textBold" :label="t.textBold" unit="mm" :min="0" :max="0.3" :step="0.05" />
        <SettingSwitch v-model="settings.textSupportFree" :label="t.textSupportFree" :hint="t.textSupportFreeHint" />
      </template>
    </FieldSet>

    <FieldSet>
      <FieldLegend variant="label">
        {{ t.size }}
      </FieldLegend>
      <SettingSlider v-model="scale" :label="t.scale" unit="%" :min="50" :max="200" :step="5" />
      <SettingSlider v-model="towerScale" :label="t.towerScale" unit="%" :min="50" :max="200" :step="5" />
    </FieldSet>

    <FieldSet>
      <FieldLegend variant="label">
        {{ t.printer }}
      </FieldLegend>
      <Field v-for="s in selects" :key="s.key" orientation="horizontal">
        <FieldLabel :for="s.key">
          {{ t[s.key] }}
        </FieldLabel>
        <Select :model-value="String(settings[s.key])" @update:model-value="v => settings[s.key] = Number(v)">
          <SelectTrigger :id="s.key" class="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="v in s.values" :key="v" :value="String(v)">
              {{ formatNumber(v) }} mm
            </SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <SettingSwitch
        v-model="settings.snapToLayer" :label="t.snapToLayer"
        :hint="t.snapToLayerHint"
      />
    </FieldSet>
  </FieldGroup>
</template>
