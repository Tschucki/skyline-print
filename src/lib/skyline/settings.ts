export type TextMode = 'raised' | 'engraved' | 'none'

/** Alle Längen in Millimetern am fertigen Druck. */
export interface Settings {
  /** Neigung der Podiumswände zur Senkrechten, in Grad */
  slope: number
  /** Podium nicht größer machen als im Original */
  keepFootprint: boolean
  /** Kleine Fase an der Unterkante gegen den Elefantenfuß */
  footChamfer: number
  text: TextMode
  textDepth: number
  /** Um so viel werden die Striche auf jeder Seite dicker */
  textBold: number
  /** Unterkanten der Buchstaben auf 45° abschrägen */
  textSupportFree: boolean
  /** Faktor für die Höhe der Türme */
  towerScale: number
  /** Turmhöhen auf ganze Schichten runden */
  snapToLayer: boolean
  /** Faktor für das ganze Modell */
  scale: number
  nozzle: number
  layerHeight: number
}

export type PresetId = 'balanced' | 'wide-base' | 'engraved' | 'coarse-nozzle' | 'fine-nozzle' | 'repair'

/** Name und Beschreibung stehen in den Übersetzungen */
export interface Preset {
  id: PresetId
  settings: Settings
}

const balanced: Settings = {
  slope: 24,
  keepFootprint: true,
  footChamfer: 0,
  text: 'raised',
  textDepth: 0.8,
  textBold: 0,
  textSupportFree: true,
  towerScale: 1,
  snapToLayer: false,
  scale: 1,
  nozzle: 0.4,
  layerHeight: 0.2,
}

export const presets: Preset[] = [
  {
    id: 'balanced',
    settings: balanced,
  },
  {
    id: 'wide-base',
    settings: { ...balanced, slope: 45, keepFootprint: false, textDepth: 1 },
  },
  {
    id: 'engraved',
    settings: { ...balanced, text: 'engraved', textDepth: 0.6 },
  },
  {
    id: 'coarse-nozzle',
    settings: { ...balanced, textBold: 0.2, textDepth: 0.9, snapToLayer: true, nozzle: 0.6, layerHeight: 0.3 },
  },
  {
    id: 'fine-nozzle',
    settings: { ...balanced, textDepth: 0.6, snapToLayer: true, nozzle: 0.2, layerHeight: 0.1 },
  },
  {
    id: 'repair',
    settings: { ...balanced, slope: 0, textDepth: 1, textSupportFree: false },
  },
]

export function matchPreset(settings: Settings): Preset | undefined {
  const keys = Object.keys(balanced) as (keyof Settings)[]
  return presets.find(p => keys.every(k => p.settings[k] === settings[k]))
}
