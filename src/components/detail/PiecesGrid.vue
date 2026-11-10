<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { computePieceBuckets, decodePieces } from '../../utils/pieces'

/**
 * Pieces completeness grid drawn on a bounded canvas.
 * Large piece counts are aggregated into at most `MAX_ROWS` rows of buckets
 * and shaded by completion ratio so 100k-piece torrents stay fast and compact.
 */
const props = defineProps<{
  bytes?: Uint8Array
  pieces?: string
  pieceCount?: number
}>()

const CELL = 4
const GAP = 1
const MAX_ROWS = 14

const canvasRef = ref<HTMLCanvasElement>()
let observer: ResizeObserver | null = null

function draw(): void {
  const canvas = canvasRef.value
  if (!canvas) return
  const count = props.pieceCount ?? 0
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const bytes = props.bytes ?? (props.pieces ? decodePieces(props.pieces, count).bytes : undefined)
  if (!bytes || bytes.length === 0 || count <= 0) {
    canvas.width = 0
    canvas.height = 0
    canvas.style.width = '0px'
    canvas.style.height = '0px'
    return
  }

  const step = CELL + GAP
  const avail = canvas.parentElement?.clientWidth || 600
  const columns = Math.max(1, Math.floor(avail / step))
  const bucketCount = Math.min(count, columns * MAX_ROWS)
  const rows = Math.ceil(bucketCount / columns)
  const widthCss = columns * step
  const heightCss = rows * step
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1

  canvas.width = Math.round(widthCss * dpr)
  canvas.height = Math.round(heightCss * dpr)
  canvas.style.width = `${widthCss}px`
  canvas.style.height = `${heightCss}px`
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, widthCss, heightCss)

  const haveColor =
    (typeof window !== 'undefined' &&
      window.getComputedStyle(canvas).getPropertyValue('--twui-status-seeding').trim()) ||
    '#67c23a'
  const missingColor = '#e4e7ed'

  const buckets = computePieceBuckets(bytes, count, bucketCount)
  for (let i = 0; i < bucketCount; i++) {
    const x = (i % columns) * step
    const y = Math.floor(i / columns) * step
    const ratio = buckets[i]
    if (ratio <= 0) {
      ctx.globalAlpha = 1
      ctx.fillStyle = missingColor
      ctx.fillRect(x, y, CELL, CELL)
    } else if (ratio >= 1) {
      ctx.globalAlpha = 1
      ctx.fillStyle = haveColor
      ctx.fillRect(x, y, CELL, CELL)
    } else {
      ctx.globalAlpha = 1
      ctx.fillStyle = missingColor
      ctx.fillRect(x, y, CELL, CELL)
      ctx.globalAlpha = 0.25 + 0.75 * ratio
      ctx.fillStyle = haveColor
      ctx.fillRect(x, y, CELL, CELL)
    }
  }
  ctx.globalAlpha = 1
}

onMounted(() => {
  draw()
  const parent = canvasRef.value?.parentElement
  if (parent) {
    observer = new ResizeObserver(() => draw())
    observer.observe(parent)
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})

watch(
  () => [props.bytes, props.pieces, props.pieceCount],
  () => draw(),
)
</script>

<template>
  <div class="pieces-grid">
    <canvas ref="canvasRef" />
  </div>
</template>

<style scoped>
.pieces-grid {
  width: 100%;
  line-height: 0;
}
</style>
