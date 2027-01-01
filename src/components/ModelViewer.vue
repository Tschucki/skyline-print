<script setup lang="ts">
import { RotateCcw } from '@lucide/vue'
import { useResizeObserver } from '@vueuse/core'
import {
  BufferAttribute, BufferGeometry, Color, DirectionalLight, HemisphereLight, MathUtils,
  Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { t } from '@/lib/i18n'
import { normal } from '@/lib/skyline/stl'

const props = defineProps<{
  triangles: Float32Array
  size: [number, number, number]
  sample: boolean
  /** Flächen rot färben, die ohne Stützen in der Luft hängen */
  markOverhangs: boolean
}>()

const host = useTemplateRef('host')
/** Jemand hat die Ansicht gedreht. Bis dahin passt sie sich dem Fenster an. */
const turned = ref(false)

const PLAIN = new Color('#d4d4d4')
const STEEP = new Color('#ef4444')

let renderer: WebGLRenderer | undefined
let controls: OrbitControls | undefined
const scene = new Scene()
const camera = new PerspectiveCamera(30, 1, 1, 5000)
camera.up.set(0, 0, 1)
const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true })
const mesh = new Mesh(new BufferGeometry(), material)
const sun = new DirectionalLight('#ffffff', 2.4)
sun.position.set(-120, -160, 260)
scene.add(mesh, new HemisphereLight('#ffffff', '#a3a3a3', 1.6), sun)

// Höchstens ein Bild je Bildschirmtakt, egal wie viel sich ändert
let queued = 0
function render() {
  queued ||= requestAnimationFrame(() => {
    queued = 0
    renderer?.render(scene, camera)
  })
}

function colors(): Float32Array {
  const tri = props.triangles
  const out = new Float32Array(tri.length).fill(PLAIN.r) // Grau: alle drei Kanäle gleich
  if (!props.markOverhangs) return out
  for (let t = 0; t < tri.length / 9; t++) {
    const top = Math.max(tri[t * 9 + 2]!, tri[t * 9 + 5]!, tri[t * 9 + 8]!)
    // steiler als 46° und nicht auf dem Druckbett
    if (top > 0.01 && normal(tri, t)[2] < -0.72) {
      for (let i = 0; i < 3; i++) STEEP.toArray(out, t * 9 + i * 3)
    }
  }
  return out
}

function show() {
  mesh.geometry.dispose()
  mesh.geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(props.triangles, 3))
    .setAttribute('color', new BufferAttribute(colors(), 3))
  mesh.position.set(-props.size[0] / 2, -props.size[1] / 2, 0)
  render()
}

function frame() {
  turned.value = false
  const target = new Vector3(0, 0, props.size[2] * (props.sample ? 0.45 : 0.3))
  // Auf schmalen Fenstern weiter weg, damit die ganze Breite passt
  const span = Math.max(props.size[0] / Math.min(camera.aspect, 2), props.size[2] * 1.3)
  const distance = span / (2 * Math.tan(MathUtils.degToRad(15))) * 1.25
  camera.position.copy(target).add(new Vector3(-0.35, -1, 0.55).normalize().multiplyScalar(distance))
  controls?.target.copy(target)
  controls?.update()
  render()
}

function resize() {
  const { clientWidth: w, clientHeight: h } = host.value!
  if (!w || !h || !renderer) return
  renderer.setSize(w, h)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  if (turned.value) render()
  else frame()
}

onMounted(() => {
  renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.domElement.style.display = 'block'
  host.value!.append(renderer.domElement)
  controls = new OrbitControls(camera, renderer.domElement)
  controls.addEventListener('change', render)
  controls.addEventListener('start', () => { turned.value = true })
  resize()
  show()
})
useResizeObserver(host, resize)
watch(() => [props.triangles, props.markOverhangs], show)
watch(() => props.sample, frame)

onBeforeUnmount(() => {
  cancelAnimationFrame(queued)
  controls?.dispose()
  mesh.geometry.dispose()
  material.dispose()
  renderer?.dispose()
})
</script>

<template>
  <div class="bg-muted/50">
    <div ref="host" class="size-full overflow-hidden" role="img" :aria-label="t.preview" />
    <Button v-if="turned" variant="outline" size="icon" class="absolute right-3 top-3" :aria-label="t.resetView" @click="frame">
      <RotateCcw />
    </Button>
  </div>
</template>
