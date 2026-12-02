import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildPetdexSpriteSpec } from '@shared/spriteStates'
import type { PetDefinition, PetSource } from '@shared/types'

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

function findSpritesheet(packDir: string, manifest: Record<string, unknown>): string | null {
  const declared = str(manifest.spritesheetPath) || str(manifest.spritesheet)
  const candidates = [...(declared ? [declared] : []), 'spritesheet.webp', 'spritesheet.png']
  for (const rel of candidates) {
    const p = join(packDir, rel)
    try {
      if (existsSync(p) && statSync(p).isFile()) return p
    } catch {
      /* ignore */
    }
  }
  return null
}

export function readSpritePack(
  packDir: string,
  fallbackId: string,
  source: PetSource
): PetDefinition | null {
  const manifestPath = join(packDir, 'pet.json')
  let manifest: Record<string, unknown> = {}
  try {
    if (existsSync(manifestPath)) {
      const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        manifest = parsed as Record<string, unknown>
      }
    }
  } catch {
    manifest = {}
  }

  const spritePath = findSpritesheet(packDir, manifest)
  if (!spritePath) return null

  const id = str(manifest.id) || fallbackId
  if (!/^[a-z0-9_-]{1,64}$/i.test(id)) return null

  const name = str(manifest.displayName) || str(manifest.name) || id
  const description = str(manifest.description) || '从本地皮肤包导入的桌宠'
  const spriteUrl = pathToFileURL(spritePath).href

  return {
    id,
    name,
    kind: 'spritesheet',
    source,
    accentColor: '#7aa7ff',
    description,
    thumbnailUrl: spriteUrl,
    sprite: buildPetdexSpriteSpec(spriteUrl)
  }
}

export function loadSpritePacksFrom(root: string, source: PetSource): PetDefinition[] {
  if (!existsSync(root)) return []
  let entries: string[] = []
  try {
    entries = readdirSync(root)
  } catch {
    return []
  }
  const pets: PetDefinition[] = []
  for (const entry of entries) {
    if (entry.startsWith('.')) continue
    const packDir = join(root, entry)
    try {
      if (!statSync(packDir).isDirectory()) continue
    } catch {
      continue
    }
    const pet = readSpritePack(packDir, entry, source)
    if (pet) pets.push(pet)
  }
  return pets
}
