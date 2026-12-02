import { app } from 'electron'
import { join } from 'node:path'

/**
 * 皮肤包路径计算（v0.3）。
 *
 * - 官方内置皮肤包：随 App 打包发布。
 *   - dev：项目里的 `resources/pet-packs/official/`
 *   - packaged：`process.resourcesPath/pet-packs/official/`（由 electron-builder extraResources 打入）
 * - 用户导入皮肤包：`userData/pet-packs/imported/`（跨环境一致，可读写）。
 */

/** 官方内置皮肤包根目录 */
export function officialPacksRoot(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'pet-packs', 'official')
  }
  // dev：从项目根找。app.getAppPath() 在 dev 指向项目根（含 package.json）
  return join(app.getAppPath(), 'resources', 'pet-packs', 'official')
}

/** 用户导入皮肤包根目录（可读写，跨 dev/packaged 一致） */
export function importedPacksRoot(): string {
  return join(app.getPath('userData'), 'pet-packs', 'imported')
}

/** v0.4（兼容目录）：旧版本导入的 spritesheet 目录（userData/pet-packs/petdex）。 */
export function legacyPetdexImportedRoot(): string {
  return join(app.getPath('userData'), 'pet-packs', 'petdex')
}

/** v0.5：当前版本管理的 spritesheet 目录（userData/pet-packs/sprites）。 */
export function spriteImportedRoot(): string {
  return join(app.getPath('userData'), 'pet-packs', 'sprites')
}

/** 某个已导入 spritesheet 宠物的目录 */
export function spriteImportedDir(slug: string): string {
  return join(spriteImportedRoot(), slug)
}

/** 某个已导入皮肤包的目录 */
export function importedPackDir(petId: string): string {
  return join(importedPacksRoot(), petId)
}
