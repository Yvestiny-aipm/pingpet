<p align="center">
  <img src="assets/icon.png" width="128" alt="PingPet">
</p>

<div align="center">
  <h1>PingPet</h1>
  <p><b>一只像素桌宠，实时感知你的 AI 编程助手在做什么。</b></p>
  <p><a href="README.md">English</a> · 简体中文 · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ko-KR.md">한국어</a> · <a href="README.ja-JP.md">日本語</a> · <a href="README.es.md">Español</a></p>
  <a href="https://github.com/Yvestiny-aipm/pingpet/stargazers"><img src="https://img.shields.io/github/stars/Yvestiny-aipm/pingpet?style=flat-square" alt="Stars"></a>
  <a href="https://github.com/Yvestiny-aipm/pingpet/releases"><img src="https://img.shields.io/github/v/release/Yvestiny-aipm/pingpet?label=version&style=flat-square" alt="Version"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat-square" alt="Platform">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square" alt="License"></a>
  <a href="https://github.com/hesreallyhim/awesome-claude-code"><img src="https://awesome.re/mentioned-badge-flat.svg" alt="Mentioned in Awesome Claude Code"></a>
</div>

<p align="center">
  <img src="assets/hero.gif" alt="PingPet 动画演示：像素桌宠会随 AI 编程助手状态实时切换，在睡觉、思考、工具运行时打字、单个子代理时戴耳机律动、多个子代理并行时三球杂耍、权限请求弹出时提醒、任务完成后庆祝。支持 Claude Code、Codex、Cursor、Copilot、Gemini、Antigravity、Qwen、CodeWhale、Pi、OMP、OpenClaw 等。">
</p>

发起一个长任务，起身去做点别的，等桌宠告诉你完成了再回来。你提问时它思考，工具运行时它打字，子代理多了它杂耍，需要审批时它弹卡片，你离开时它睡觉。

## 功能特性

- **实时状态**：由 agent hook 和日志驱动的 12 种动画状态，还有眼神跟随、睡眠序列、点击反应，以及贴边探头的迷你模式
- **覆盖主流工具**：Claude Code、Codex、Copilot、Gemini、Cursor、opencode、Kiro、Qwen 等 20 多款，多会话并行追踪
- **权限气泡**：在浮动卡片上或用全局快捷键 Allow / Deny 工具请求，也可以切到自动放行
- **会话一目了然**：桌宠旁的 HUD、所有在线会话的仪表盘（一键跳回终端）、额度环，以及只存在本机的活动回顾
- **离开电脑也能管**：通过 Telegram 或飞书 / Lark 远程审批，Slack 通知，或在手机上用只读 PWA 查看会话
- **换成你喜欢的样子**：内置 12 款 PingPet 官方宠物（默认 **奶包**），可导入 Codex Pet，或自己做主题
- **哪里写代码就在哪里**：Windows（x64 / ARM64）、macOS、Linux，支持 Remote SSH 和 WSL，界面支持 7 种语言

完整功能说明：**[docs/guides/features.zh-CN.md](docs/guides/features.zh-CN.md)**

## 快速开始

从 **[GitHub Releases](https://github.com/Yvestiny-aipm/pingpet/releases/latest)** 下载最新安装包：

| 平台 | 下载 |
|---|---|
| Windows | `PingPet-Setup-<version>-x64.exe` 或 `-arm64.exe` |
| macOS | `.dmg`，或 `download from GitHub Releases` |
| Linux | `.AppImage`（应用内更新），或 `.deb` + [APT 接入与旧版迁移](docs/guides/apt-setup.zh-CN.md)（x86_64 也可用 Homebrew） |

启动 PingPet 后它会立刻开始工作：首次启动自动接入 Claude Code 和 Codex。其他 agent 在 **设置 → AI 编程工具** 里一键安装。

<details>
<summary><strong>从源码运行</strong></summary>
<br/>

只有参与开发、测试未发布代码或调试集成时才需要。源码安装会下载 Electron 和构建工具，`node_modules` 会比较大。

```bash
# 克隆仓库
git clone https://github.com/Yvestiny-aipm/pingpet.git
cd pingpet

# 安装依赖
npm install

# 启动 PingPet（启动时自动注册 Claude Code 和 Codex hooks）
npm start
```

环境要求、Remote SSH、WSL 以及 macOS / Linux 说明：**[安装指南](docs/guides/setup-guide.zh-CN.md)**

</details>

## 支持的 Agent

> **Claude Code** · **Codex CLI** · **Copilot CLI** · **Gemini CLI** · **Antigravity CLI (agy)** · **Cursor Agent** · **CodeBuddy** · **WorkBuddy** · **Grok Build** · **Kiro CLI** · **KiroCrew** · **Kiro IDE** · **Kimi Code CLI（Kimi-CLI）** · **Qwen Code** · **ZCode** · **CodeWhale** · **opencode** · **MiMo Code** · **Pi** · **OMP** · **OpenClaw** · **Hermes Agent** · **Qoder** · **QoderWork** · **QwenWork（千问办公）** · **Reasonix CLI** · **DeepSeek Harness** · **TraeCode (Trae CN)** · **MiniMax Code**

Claude Code 和 Codex CLI 首次启动即接入；其他集成在 **设置 → AI 编程工具** 中安装，之后由 PingPet 保持同步。其他本地工具可以通过 [自定义 HTTP agent](docs/guides/custom-agent-http.md) 接口上报状态。各 agent 的细节见 **[支持的 Agent](docs/guides/supported-agents.zh-CN.md)**，没有权限气泡等差异见 **[已知限制](docs/guides/known-limitations.zh-CN.md)**。

## 主题

<table>
  <tr>
    <td align="center"><img src="assets/gif/pingpet-idle.gif" width="100"><br><sub>待机</sub></td>
    <td align="center"><img src="assets/gif/pingpet-thinking.gif" width="100"><br><sub>思考泡泡</sub></td>
    <td align="center"><img src="assets/gif/pingpet-typing.gif" width="100"><br><sub>打字</sub></td>
    <td align="center"><img src="assets/gif/pingpet-building.gif" width="100"><br><sub>建造</sub></td>
    <td align="center"><img src="assets/gif/pingpet-headphones-groove.gif" width="100"><br><sub>耳机律动</sub></td>
    <td align="center"><img src="assets/gif/pingpet-juggling.gif" width="100"><br><sub>三球杂耍</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/calico-idle.gif" width="80"><br><sub>示意 2 · 待机</sub></td>
    <td align="center"><img src="assets/gif/calico-thinking.gif" width="80"><br><sub>示意 2 · 思考</sub></td>
    <td align="center"><img src="assets/gif/calico-typing.gif" width="80"><br><sub>示意 2 · 打字</sub></td>
    <td align="center"><img src="assets/gif/calico-building.gif" width="80"><br><sub>示意 2 · 建造</sub></td>
    <td align="center"><img src="assets/gif/calico-juggling.gif" width="80"><br><sub>示意 2 · 杂耍</sub></td>
    <td align="center"><img src="assets/gif/calico-conducting.gif" width="80"><br><sub>示意 2 · 指挥</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/cloudling-idle.gif" width="120"><br><sub>示意 3 · 待机</sub></td>
    <td align="center"><img src="assets/gif/cloudling-thinking.gif" width="120"><br><sub>示意 3 · 思考</sub></td>
    <td align="center"><img src="assets/gif/cloudling-typing.gif" width="120"><br><sub>示意 3 · 打字</sub></td>
    <td align="center"><img src="assets/gif/cloudling-building.gif" width="120"><br><sub>示意 3 · 建造</sub></td>
    <td align="center"><img src="assets/gif/cloudling-juggling.gif" width="120"><br><sub>示意 3 · 杂耍</sub></td>
    <td align="center"><img src="assets/gif/cloudling-conducting.gif" width="120"><br><sub>示意 3 · 指挥</sub></td>
  </tr>
</table>

内置 **12 款官方宠物**（位于 `themes/`，默认 **奶包**）。在 **设置 → 主题** 中切换，亦可导入 Codex Pet 压缩包。运行 `npm run create-theme -- my-theme` 并参阅 **[主题创作指南](docs/guides/guide-theme-creation.md)**。事件与动画对应关系见 [状态映射](docs/guides/state-mapping.zh-CN.md)。

<sub>上方 GIF 表保留 <code>assets/gif/</code> 下的历史文件名以便链接稳定；实际内置宠物素材在 <code>themes/</code>。</sub>

社区工具：[Live2Pet](https://github.com/receyuki/live2pet)（作者 @receyuki）可以把 Live2D 模型转换成 PingPet 主题。

## 文档

| 文档 | 内容 |
|---|---|
| [功能特性](docs/guides/features.zh-CN.md) | 所有功能的详细说明 |
| [安装指南](docs/guides/setup-guide.zh-CN.md) | 源码构建、agent 配置、Windows / macOS / Linux 说明 |
| [权限处理](docs/guides/setup-guide.zh-CN.md#权限处理自动化) | 每次询问、仅问题提示或自动放行 |
| [Remote SSH](docs/guides/guide-remote-ssh.zh-CN.md) | 远程服务器上的 agent 状态和权限气泡 |
| [Codex + WSL](docs/guides/codex-wsl-clarification.zh-CN.md) | PingPet 对 WSL 中 Codex 的支持边界 |
| [远程审批](docs/guides/telegram-approval.md) | Telegram，以及 [飞书 / Lark](docs/guides/feishu-lark-remote-approval.md) 和 [Slack 通知](docs/guides/slack-notifications.md) |
| [活动回顾](docs/guides/recap.md) | 只存在本机的活动回顾 |
| [自定义 HTTP agent](docs/guides/custom-agent-http.md) | 接入 PingPet 尚未集成的工具 |
| [已知限制](docs/guides/known-limitations.zh-CN.md) | 各 agent 的功能差异 |
| [主题创作](docs/guides/guide-theme-creation.md) | 制作并校验自己的主题 |
| [贡献外部主题](docs/guides/contributing-themes.zh-CN.md) | 投稿、许可、审核收录与更新 |

## 反馈

遇到问题或想提建议，请提交到 [GitHub Issues](https://github.com/Yvestiny-aipm/pingpet/issues)。

## 参与贡献

PingPet 是一个社区驱动的项目。欢迎提 Bug、提需求、提 PR —— 在 [Issues](https://github.com/Yvestiny-aipm/pingpet/issues) 里聊或直接提交 PR。从源码运行、加翻译、接入新 agent 的做法见 [参与贡献指南](CONTRIBUTING.zh-CN.md)。

## 致谢

- README 动画示意 GIF 使用 `assets/gif/` 下的历史文件名；正式内置宠物见 `themes/`。
- 本项目在 [LINUX DO](https://linux.do/) 社区推广

## 许可证

源代码基于 [GNU Affero General Public License v3.0](LICENSE)（AGPL-3.0）开源。

**美术素材和内置主题素材（包括 `assets/` 与 `themes/*/assets/`）不适用 AGPL-3.0 许可。** 所有权利归各自版权持有人所有，详见 [assets/LICENSE](assets/LICENSE) 及下列说明。

- **PingPet 官方宠物主题**（`themes/*/`）——美术与动画为 PingPet 官方素材，具体作者与条款见各主题 `theme.json`。
- **第三方画师作品**：版权归各自作者所有。
