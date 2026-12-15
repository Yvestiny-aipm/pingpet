<p align="center">
  <img src="assets/icon.png" width="128" alt="PingPet">
</p>

<div align="center">
  <h1>PingPet</h1>
  <p><b>一隻像素桌寵，即時感知你的 AI 程式設計助理在做什麼。</b></p>
  <p><a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · 繁體中文 · <a href="README.ko-KR.md">한국어</a> · <a href="README.ja-JP.md">日本語</a> · <a href="README.es.md">Español</a></p>
  <a href="https://github.com/Yvestiny-aipm/pingpet/stargazers"><img src="https://img.shields.io/github/stars/Yvestiny-aipm/pingpet?style=flat-square" alt="Stars"></a>
  <a href="https://github.com/Yvestiny-aipm/pingpet/releases"><img src="https://img.shields.io/github/v/release/Yvestiny-aipm/pingpet?label=version&style=flat-square" alt="Version"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat-square" alt="Platform">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square" alt="License"></a>
  <a href="https://github.com/hesreallyhim/awesome-claude-code"><img src="https://awesome.re/mentioned-badge-flat.svg" alt="Mentioned in Awesome Claude Code"></a>
</div>

<p align="center">
  <img src="assets/hero.gif" alt="PingPet動畫示範：像素桌寵會跟著 AI 程式設計助理的狀態即時切換，睡覺、思考、工具執行時打字、單一子代理時戴耳機律動、多個子代理並行時三球雜耍、權限請求出現時提醒、任務完成後慶祝。支援 Claude Code、Codex、Cursor、Copilot、Gemini、Antigravity、Qwen、Pi、OMP、OpenClaw 等。">
</p>

發起一個長任務，起身做點別的，等桌寵告訴你完成了再回來。你提問時它思考，工具執行時它打字，子代理一多它就雜耍，需要審批時它跳出卡片，你離開時它睡覺。

## 功能特色

- **即時狀態**：由 agent hook 和日誌驅動的 12 種動畫狀態，還有視線跟隨、睡眠序列、點擊反應，以及貼邊探頭的迷你模式
- **涵蓋主流工具**：Claude Code、Codex、Copilot、Gemini、Cursor、opencode、Kiro、Qwen 等 20 多款，多個工作階段並行追蹤
- **權限對話框**：在浮動卡片上或用全域快速鍵 Allow / Deny 工具請求，也可以切換成自動放行
- **工作階段一目了然**：桌寵旁的 HUD、所有工作階段的儀表板（一鍵跳回終端機）、額度環，以及只存在本機的活動回顧
- **離開電腦也能管**：透過 Telegram 或飛書 / Lark 遠端審批，Slack 通知，或在手機上用唯讀 PWA 查看工作階段
- **換成你喜歡的樣子**：內建 12 款 PingPet 官方寵物（預設 **奶包**），可匯入 Codex Pet，或自己做主題
- **在哪寫程式就在哪**：Windows（x64 / ARM64）、macOS、Linux，支援 Remote SSH 和 WSL，介面支援 7 種語言

完整功能說明：**[docs/guides/features.zh-TW.md](docs/guides/features.zh-TW.md)**

## 快速開始

從 **[GitHub Releases](https://github.com/Yvestiny-aipm/pingpet/releases/latest)** 下載最新安裝檔：

| 平台 | 下載 |
|---|---|
| Windows | `PingPet-Setup-<version>-x64.exe` 或 `-arm64.exe` |
| macOS | `.dmg`，或 `download from GitHub Releases` |
| Linux | `.AppImage`（應用程式內更新），或 `.deb` + [APT 設定與舊版遷移](docs/guides/apt-setup.zh-CN.md)（x86_64 也可用 Homebrew） |

啟動 PingPet 後它會立刻開始運作：第一次啟動就會接上 Claude Code 和 Codex。其他 agent 在 **設定 → AI 程式設計工具** 裡一鍵安裝。

<details>
<summary><strong>從原始碼執行</strong></summary>
<br/>

只有參與開發、測試未發布程式碼或除錯整合時才需要。原始碼安裝會下載 Electron 和建置工具，`node_modules` 會比較大。

```bash
# clone 儲存庫
git clone https://github.com/Yvestiny-aipm/pingpet.git
cd pingpet

# 安裝相依套件
npm install

# 啟動 PingPet（啟動時自動註冊 Claude Code 和 Codex hooks）
npm start
```

環境需求、Remote SSH、WSL 以及 macOS / Linux 說明：**[安裝指南](docs/guides/setup-guide.md)**

</details>

## 支援的 Agent

> **Claude Code** · **Codex CLI** · **Copilot CLI** · **Gemini CLI** · **Antigravity CLI (agy)** · **Cursor Agent** · **CodeBuddy** · **WorkBuddy** · **Grok Build** · **Kiro CLI** · **KiroCrew** · **Kiro IDE** · **Kimi Code CLI（Kimi-CLI）** · **Qwen Code** · **ZCode** · **CodeWhale** · **opencode** · **MiMo Code** · **Pi** · **OMP** · **OpenClaw** · **Hermes Agent** · **Qoder** · **QoderWork** · **QwenWork（千問辦公）** · **Reasonix CLI** · **DeepSeek Harness** · **TraeCode (Trae CN)** · **MiniMax Code**

Claude Code 和 Codex CLI 第一次啟動就會接上；其他整合在 **設定 → AI 程式設計工具** 中安裝，之後由 PingPet 保持同步。其他本機工具可以透過 [自訂 HTTP agent](docs/guides/custom-agent-http.md) 介面回報狀態。各 agent 的細節見 **[支援的 Agent](docs/guides/supported-agents.zh-TW.md)**，沒有權限對話框等差異見 **[已知限制](docs/guides/known-limitations.md)**。

## 主題

<table>
  <tr>
    <td align="center"><img src="assets/gif/pingpet-idle.gif" width="100"><br><sub>待機</sub></td>
    <td align="center"><img src="assets/gif/pingpet-thinking.gif" width="100"><br><sub>思考泡泡</sub></td>
    <td align="center"><img src="assets/gif/pingpet-typing.gif" width="100"><br><sub>打字</sub></td>
    <td align="center"><img src="assets/gif/pingpet-building.gif" width="100"><br><sub>建造</sub></td>
    <td align="center"><img src="assets/gif/pingpet-headphones-groove.gif" width="100"><br><sub>耳機律動</sub></td>
    <td align="center"><img src="assets/gif/pingpet-juggling.gif" width="100"><br><sub>三球雜耍</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/calico-idle.gif" width="80"><br><sub>三花待機</sub></td>
    <td align="center"><img src="assets/gif/calico-thinking.gif" width="80"><br><sub>示意 2 · 思考</sub></td>
    <td align="center"><img src="assets/gif/calico-typing.gif" width="80"><br><sub>示意 2 · 打字</sub></td>
    <td align="center"><img src="assets/gif/calico-building.gif" width="80"><br><sub>示意 2 · 建造</sub></td>
    <td align="center"><img src="assets/gif/calico-juggling.gif" width="80"><br><sub>三花雜耍</sub></td>
    <td align="center"><img src="assets/gif/calico-conducting.gif" width="80"><br><sub>三花指揮</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/cloudling-idle.gif" width="120"><br><sub>雲寶待機</sub></td>
    <td align="center"><img src="assets/gif/cloudling-thinking.gif" width="120"><br><sub>雲寶思考</sub></td>
    <td align="center"><img src="assets/gif/cloudling-typing.gif" width="120"><br><sub>雲寶打字</sub></td>
    <td align="center"><img src="assets/gif/cloudling-building.gif" width="120"><br><sub>雲寶建造</sub></td>
    <td align="center"><img src="assets/gif/cloudling-juggling.gif" width="120"><br><sub>雲寶雜耍</sub></td>
    <td align="center"><img src="assets/gif/cloudling-conducting.gif" width="120"><br><sub>雲寶指揮</sub></td>
  </tr>
</table>

內建 **12 款官方寵物**（位於 `themes/`，預設 **奶包**）。在 **設定 → 主題** 中切換，亦可匯入 Codex Pet 壓縮檔。執行 `npm run create-theme -- my-theme` 並參閱 **[主題創作指南](docs/guides/guide-theme-creation.md)**。事件與動畫對應見 [狀態對應](docs/guides/state-mapping.md)。

<sub>上方 GIF 表保留 <code>assets/gif/</code> 下的歷史檔名以便連結穩定；實際內建寵物素材在 <code>themes/</code>。</sub>

社群工具：[Live2Pet](https://github.com/receyuki/live2pet)（作者 @receyuki）可以把 Live2D 模型轉換成 PingPet 主題。

## 文件

| 文件 | 內容 |
|---|---|
| [功能特色](docs/guides/features.zh-TW.md) | 所有功能的詳細說明 |
| [安裝指南](docs/guides/setup-guide.md) | 原始碼建置、agent 設定、Windows / macOS / Linux 說明 |
| [權限處理](docs/guides/setup-guide.md#permission-handling-automation) | 每次詢問、僅問題提示或自動放行 |
| [Remote SSH](docs/guides/guide-remote-ssh.md) | 遠端伺服器上的 agent 狀態和權限對話框 |
| [Codex + WSL](docs/guides/codex-wsl-clarification.md) | PingPet 對 WSL 中 Codex 的支援範圍 |
| [遠端審批](docs/guides/telegram-approval.md) | Telegram，以及 [飛書 / Lark](docs/guides/feishu-lark-remote-approval.md) 和 [Slack 通知](docs/guides/slack-notifications.md) |
| [活動回顧](docs/guides/recap.md) | 只存在本機的活動回顧 |
| [自訂 HTTP agent](docs/guides/custom-agent-http.md) | 接入 PingPet 尚未整合的工具 |
| [已知限制](docs/guides/known-limitations.md) | 各 agent 的功能差異 |
| [主題創作](docs/guides/guide-theme-creation.md) | 製作並驗證自己的主題 |

## 社群


## 回饋

遇到問題或想提出建議，請提交到 [GitHub Issues](https://github.com/Yvestiny-aipm/pingpet/issues)。

## 參與貢獻

PingPet 是社群驅動的專案。歡迎提 Bug、提需求、提 PR —— 在 [Issues](https://github.com/Yvestiny-aipm/pingpet/issues) 聊聊或直接送 PR。

## 致謝

- README 動畫示意 GIF 使用 `assets/gif/` 下的歷史檔名；正式內建寵物見 `themes/`。
- 本專案在 [LINUX DO](https://linux.do/) 社群推廣

## 授權

原始碼以 [GNU Affero General Public License v3.0](LICENSE)（AGPL-3.0）授權釋出。

**美術素材和內建主題素材（包括 `assets/` 與 `themes/*/assets/`）不適用 AGPL-3.0 授權。** 所有權利歸各自著作權人所有，詳見 [assets/LICENSE](assets/LICENSE) 及下列說明。

- **PingPet 官方寵物主題**（`themes/*/`）——美術與動畫為 PingPet 官方素材，具體作者與條款見各主題 `theme.json`。
- **第三方畫師作品**：版權歸各自作者所有。
