import { usePreferredLanguages, useStorage } from '@vueuse/core'
import { computed, watchEffect } from 'vue'

const de = {
  title: 'GitHub Skyline für den 3D-Druck',
  drop: 'Zieh dein STL hierher. Es bleibt auf deinem Rechner.',
  choose: 'STL auswählen',
  example: 'Beispiel laden',
  otherFile: 'Andere Datei',
  download: 'STL herunterladen',
  downloadSample: 'Teststück herunterladen',
  view: 'Ansicht',
  whole: 'Ganze Skyline',
  sample: 'Teststück',
  sampleHint: 'Enthält die dünnste Stelle der Schrift und den Turm, der am freiesten steht, genau wie im ganzen Modell.',
  sampleHintTower: 'Enthält den Turm, der am freiesten steht, genau wie im ganzen Modell.',
  preview: '3D-Vorschau',
  resetView: 'Ansicht zurücksetzen',
  original: 'Original',
  preset: 'Preset',
  customize: 'Anpassen',
  reset: 'Zurücksetzen',
  custom: 'angepasst',
  legal: 'Rechtliches',
  imprint: 'Impressum',
  privacy: 'Datenschutz',

  base: 'Podium',
  slope: 'Schräge',
  keepFootprint: 'Nicht größer als im Original',
  keepFootprintHint: 'Begrenzt die Schräge.',
  footChamfer: 'Fase unten',
  footChamferHint: 'Falls die erste Schicht breitgedrückt wird.',
  text: 'Schrift und Logo',
  textMode: 'Art der Schrift',
  raised: 'Erhaben',
  engraved: 'Vertieft',
  none: 'Keine',
  textDepth: 'Tiefe',
  textBold: 'Striche verdicken',
  textSupportFree: 'Kanten abschrägen',
  textSupportFreeHint: 'Die Schrift braucht dann keine Stützen.',
  size: 'Größe',
  scale: 'Ganzes Modell',
  towerScale: 'Nur Türme',
  printer: 'Drucker',
  nozzle: 'Düse',
  layerHeight: 'Schichthöhe',
  snapToLayer: 'Türme auf Schichten runden',
  snapToLayerHint: 'Im Slicer dieselbe Schichthöhe einstellen.',

  printable: 'Sollte ohne Stützen druckbar sein.',
  needsSupports: 'Die Schrift braucht Stützen.',
  textTooThin: 'Die Schrift ist stellenweise schmaler als die Düse.',
  textBeyondFoot: 'Die Schrift ragt vorn {mm} mm über das Podium hinaus.',

  presets: {
    'balanced': ['Ausgewogen', 'Schräge Wände, gleiche Grundfläche, Schrift ohne Stützen.'],
    'wide-base': ['Breiter Fuß', 'Flache 45°-Wände. Das Podium wird dafür etwas größer.'],
    'engraved': ['Vertiefte Schrift', 'Name und Jahr sind eingelassen, es steht nichts vor.'],
    'coarse-nozzle': ['Grobe Düse (0,6 mm)', 'Kräftigere Schrift und dickere Schichten.'],
    'fine-nozzle': ['Feine Düse (0,2 mm)', 'Feinere Schrift und dünne Schichten.'],
    'repair': ['Nur reparieren', 'Form wie im Original, nur als sauberes, geschlossenes Netz.'],
  },
  errors: {
    'unreadable': 'Die Datei ist kein lesbares STL.',
    'not-a-skyline': 'Das ist keine Original-Skyline von GitHub. Die App kann nur STLs aus „gh skyline“ umbauen.',
    'build-failed': 'Mit diesen Werten lässt sich kein geschlossenes Modell bauen.',
    'example-failed': 'Das Beispiel konnte nicht geladen werden.',
    'unknown': 'Da ist etwas schiefgelaufen. Lade die Seite neu und versuch es noch einmal.',
  },
}

export type Messages = typeof de

const en: Messages = {
  title: 'GitHub Skyline for 3D printing',
  drop: 'Drop your STL here. It never leaves your computer.',
  choose: 'Choose STL',
  example: 'Load example',
  otherFile: 'Other file',
  download: 'Download STL',
  downloadSample: 'Download test piece',
  view: 'View',
  whole: 'Whole skyline',
  sample: 'Test piece',
  sampleHint: 'Contains the thinnest part of the text and the most exposed tower, exactly as in the whole model.',
  sampleHintTower: 'Contains the most exposed tower, exactly as in the whole model.',
  preview: '3D preview',
  resetView: 'Reset view',
  original: 'Original',
  preset: 'Preset',
  customize: 'Customize',
  reset: 'Reset',
  custom: 'custom',
  legal: 'Legal',
  imprint: 'Legal notice',
  privacy: 'Privacy',

  base: 'Base',
  slope: 'Slope',
  keepFootprint: 'No larger than the original',
  keepFootprintHint: 'Limits the slope.',
  footChamfer: 'Bottom chamfer',
  footChamferHint: 'If the first layer gets squashed outwards.',
  text: 'Text and logo',
  textMode: 'Text style',
  raised: 'Raised',
  engraved: 'Engraved',
  none: 'None',
  textDepth: 'Depth',
  textBold: 'Thicken strokes',
  textSupportFree: 'Slope the undersides',
  textSupportFreeHint: 'The text then needs no supports.',
  size: 'Size',
  scale: 'Whole model',
  towerScale: 'Towers only',
  printer: 'Printer',
  nozzle: 'Nozzle',
  layerHeight: 'Layer height',
  snapToLayer: 'Round towers to layers',
  snapToLayerHint: 'Use the same layer height in your slicer.',

  printable: 'Should print without supports.',
  needsSupports: 'The text needs supports.',
  textTooThin: 'Parts of the text are thinner than the nozzle.',
  textBeyondFoot: 'The text sticks out {mm} mm beyond the front of the base.',

  presets: {
    'balanced': ['Balanced', 'Sloped walls, same footprint, text without supports.'],
    'wide-base': ['Wide base', 'Flat 45° walls. Makes the base slightly larger.'],
    'engraved': ['Engraved text', 'Name and year are cut in, nothing sticks out.'],
    'coarse-nozzle': ['Coarse nozzle (0.6 mm)', 'Bolder text and thicker layers.'],
    'fine-nozzle': ['Fine nozzle (0.2 mm)', 'Finer text and thin layers.'],
    'repair': ['Repair only', 'Same shape as the original, as one clean, closed mesh.'],
  },
  errors: {
    'unreadable': 'This file is not a readable STL.',
    'not-a-skyline': 'This is not an original GitHub Skyline. The app only works with STLs from “gh skyline”.',
    'build-failed': 'These values do not give a closed model.',
    'example-failed': 'The example could not be loaded.',
    'unknown': 'Something went wrong. Reload the page and try again.',
  },
}

const messages = { de, en }
export type Language = keyof typeof messages

const preferred = usePreferredLanguages()
const stored = useStorage<Language | null>('skyline-language', null, localStorage, {
  serializer: { read: v => v === 'de' || v === 'en' ? v : null, write: v => v ?? '' },
})

/** Gewählte Sprache, sonst die des Browsers */
export const language = computed<Language>({
  get: () => stored.value ?? (preferred.value[0]?.startsWith('de') ? 'de' : 'en'),
  set: (v) => { stored.value = v },
})
export const t = computed(() => messages[language.value])

export function formatNumber(value: number, digits = 2): string {
  return value.toLocaleString(language.value, { maximumFractionDigits: digits })
}

watchEffect(() => {
  document.documentElement.lang = language.value
  document.title = t.value.title
})
