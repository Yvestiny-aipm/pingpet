import { useEffect, useRef } from 'react'
import type { PetDefinition, PetState, SpriteSheetSpec } from '@shared/types'

/**
 * image-pack 的状态素材 URL 选择 + fallback（对齐我们的 PetState，无独立 done）：
 * 优先当前状态；failed 缺失时退 attention；再不行退 idle。
 */
function resolveStateUrl(pet: PetDefinition, state: PetState): string | undefined {
  const s = pet.states
  if (!s) return undefined
  return s[state] ?? (state === 'failed' ? s.attention : undefined) ?? s.idle
}

/**
 * v0.4：PetDex spritesheet 宠物的逐帧动画渲染（Canvas）。
 * 按当前 PetState 映射到精灵图的某一行，循环播放该行的帧；换 state 立即切行。
 * 尊重 prefers-reduced-motion：减少动效时只画该状态第一帧、不循环。
 */
function SpriteSheetPet({ sprite, state }: { sprite: SpriteSheetSpec; state: PetState }): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  // 图片只加载一次
  useEffect(() => {
    const img = new Image()
    img.src = sprite.url
    imgRef.current = img
    return () => {
      imgRef.current = null
    }
  }, [sprite.url])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const anim = sprite.states[state] ?? sprite.states.idle
    const row = anim?.row ?? 0
    const frames = anim?.frames ?? 1
    const durationMs = anim?.durationMs ?? 150
    const { frameWidth: fw, frameHeight: fh, columns } = sprite

    canvas.width = fw
    canvas.height = fh

    let raf = 0
    let frame = 0
    let last = 0

    const drawFrame = (i: number): void => {
      const img = imgRef.current
      if (!img || !img.complete || img.naturalWidth === 0) return
      const col = i % columns
      ctx.clearRect(0, 0, fw, fh)
      ctx.imageSmoothingEnabled = false // 像素图保持利落
      ctx.drawImage(img, col * fw, row * fh, fw, fh, 0, 0, fw, fh)
    }

    const tick = (t: number): void => {
      if (!last) last = t
      if (t - last >= durationMs) {
        last = t
        frame = (frame + 1) % frames
        drawFrame(frame)
      }
      raf = requestAnimationFrame(tick)
    }

    // 图片可能还没加载完，等它 onload 后画首帧
    const img = imgRef.current
    const start = (): void => {
      drawFrame(0)
      if (!reduce && frames > 1) raf = requestAnimationFrame(tick)
    }
    if (img && img.complete && img.naturalWidth > 0) start()
    else if (img) img.onload = start

    return () => {
      if (raf) cancelAnimationFrame(raf)
    }
  }, [sprite, state])

  return (
    <canvas
      ref={canvasRef}
      className="pet-pack-image"
      style={{ imageRendering: 'pixelated' }}
      aria-label="pet"
    />
  )
}

interface PetSpriteProps {
  pet: PetDefinition
  state: PetState
}

export default function PetSprite({ pet, state }: PetSpriteProps): JSX.Element {
  // spritesheet（本地导入兼容格式）：逐帧动画渲染
  if (pet.kind === 'spritesheet' && pet.sprite) {
    return <SpriteSheetPet sprite={pet.sprite} state={state} />
  }
  // image-pack（官方/导入静态图）：按状态取素材；R2 内置形象 6 态都指向同一张图
  const src = resolveStateUrl(pet, state) ?? pet.thumbnailUrl
  if (src) {
    return <img className="pet-pack-image" src={src} draggable={false} alt={pet.name} />
  }

  // 极端兜底：素材缺失时保留一个透明占位，避免渲染异常抛错
  return <div className="pet-pack-image" aria-label={pet.name} />
}
