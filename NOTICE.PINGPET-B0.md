# PingPet · 底座与产品身份说明

- 上游底座：`e2895e63c58632e8f1ced28bc0fe6bc0ad739c43`（AGPL-3.0-only，见根目录 `LICENSE` 与第三方声明）
- 当前主分支：`main`

## 产品身份

- `package.json` `name` 保持 `desktop-pet-mvp`，Electron `userData` 目录与钥匙串条目依赖它
- 根级不设 `productName`，避免 Electron `userData` 改名
- `build.productName` = `PingPet`，`build.appId` = `io.github.yvestiny-aipm.pingpet`
- 钩子：`DEFAULT_SERVER_PORT=23533`（区间 23533–23537），`PINGPET_SERVER_ID="pingpet"`，header `x-pingpet-server`，`LOCAL_PERMISSION_PATH=/permission/pingpet`
- 偏好设置：`pingpet-prefs.json`；旧版本偏好文件名在启动时自动迁移
- 自动更新：`build.publish` 指向 `Yvestiny-aipm/pingpet` 的 GitHub Releases，`electron-updater` 已启用

## 版权素材

上游具有版权的形象、动画、声音和官方主题图没有进入本树。本树内为占位 SVG、静音 mp3 和 PingPet 自有图标；保留上游声明为 CC0 的 `assets/icons/agents/grok-build.png` 与 `kirocrew.png`。
