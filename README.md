<p align="center">
  <img src="assets/icon.png" width="128" alt="PingPet">
</p>

<div align="center">
  <h1>PingPet</h1>
  <p><b>A pixel desktop pet that reacts to your AI coding agent in real time.</b></p>
  <p>English · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ko-KR.md">한국어</a> · <a href="README.ja-JP.md">日本語</a> · <a href="README.es.md">Español</a></p>
  <a href="https://github.com/Yvestiny-aipm/pingpet/stargazers"><img src="https://img.shields.io/github/stars/Yvestiny-aipm/pingpet?style=flat-square" alt="Stars"></a>
  <a href="https://github.com/Yvestiny-aipm/pingpet/releases"><img src="https://img.shields.io/github/v/release/Yvestiny-aipm/pingpet?label=version&style=flat-square" alt="Version"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat-square" alt="Platform">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square" alt="License"></a>
  <a href="https://github.com/hesreallyhim/awesome-claude-code"><img src="https://awesome.re/mentioned-badge-flat.svg" alt="Mentioned in Awesome Claude Code"></a>
</div>

<p align="center">
  <img src="assets/hero.gif" alt="PingPet — a pixel desktop pet that reacts to your AI coding agent in real time. Animated demo: the pet cycles through sleeping, thinking while the model reads the codebase, typing as edit/bash tools run, grooving for one subagent, juggling when multiple subagents run, raising a permission bubble, and celebrating when 14 files / 312 tests are complete. Works with Claude Code, Codex, Cursor, Copilot, Gemini, Antigravity, Qwen, CodeWhale, Pi, OMP, OpenClaw and more.">
</p>

Start a long task, walk away, and come back when the pet tells you it's done. PingPet thinks while you prompt, types while tools run, juggles when subagents pile up, pops a card when a tool needs your approval, and dozes off when you step away.

## Features

- **Live agent status**: 12 animated states driven by agent hooks and logs, plus eye tracking, a sleep sequence, click reactions, and a mini mode that peeks from the screen edge
- **Works with your tools**: Claude Code, Codex, Copilot, Gemini, Cursor, opencode, Kiro, Qwen and 20+ more, each session tracked side by side
- **Permission bubbles**: Allow or Deny tool requests from a floating card or a global hotkey, or switch to auto-approve
- **Sessions at a glance**: a HUD next to the pet, a dashboard of every live session with one-click jump to its terminal, quota rings, and a private local recap
- **Away from your desk**: approve from Telegram or Feishu/Lark, get Slack notifications, or follow sessions on your phone with the read-only mobile PWA
- **Make it yours**: twelve official PingPet pets built in (default **奶包 / Naibao**), Codex Pet imports, or a theme of your own
- **Runs where you code**: Windows (x64 and ARM64), macOS and Linux, plus Remote SSH and WSL, with the UI in 7 languages

Every feature in detail: **[docs/guides/features.md](docs/guides/features.md)**

## Quick Start

Download the latest installer from **[GitHub Releases](https://github.com/Yvestiny-aipm/pingpet/releases/latest)**:

| Platform | Download |
|---|---|
| Windows | `PingPet-Setup-<version>-x64.exe` or `-arm64.exe` |
| macOS | `.dmg`, or `download from GitHub Releases` |
| Linux | `.AppImage` (in-app updates), or `.deb` with [APT setup / migration](docs/guides/apt-setup.md) (Homebrew also works on x86_64) |

Launch PingPet and it starts reacting right away: Claude Code and Codex are connected on first launch. Every other agent is one click away in **Settings → AI Coding Tools**.

<details>
<summary><strong>Run from source</strong></summary>
<br/>

Only needed for contributing, testing unreleased code, or debugging integrations. Source installs download Electron and build tooling, so `node_modules` gets large.

```bash
# Clone the repo
git clone https://github.com/Yvestiny-aipm/pingpet.git
cd pingpet

# Install dependencies
npm install

# Start PingPet (auto-registers Claude Code and Codex hooks on launch)
npm start
```

Prerequisites, Remote SSH, WSL, and macOS / Linux notes: **[setup guide](docs/guides/setup-guide.md)**

</details>

## Supported Agents

> **Claude Code** · **Codex CLI** · **Copilot CLI** · **Gemini CLI** · **Antigravity CLI (agy)** · **Cursor Agent** · **CodeBuddy** · **WorkBuddy** · **Grok Build** · **Kiro CLI** · **KiroCrew** · **Kiro IDE** · **Kimi Code CLI (Kimi-CLI)** · **Qwen Code** · **ZCode** · **CodeWhale** · **opencode** · **MiMo Code** · **Pi** · **OMP** · **OpenClaw** · **Hermes Agent** · **Qoder** · **QoderWork** · **QwenWork (千问办公)** · **Reasonix CLI** · **DeepSeek Harness** · **TraeCode (Trae CN)** · **MiniMax Code**

Claude Code and Codex CLI are set up on first launch; install any other integration from **Settings → AI Coding Tools** and PingPet keeps it synced. Other local tools can report through the [custom HTTP agent](docs/guides/custom-agent-http.md) endpoint. Per-agent details are in **[supported agents](docs/guides/supported-agents.md)**, and gaps such as agents without permission bubbles are in **[known limitations](docs/guides/known-limitations.md)**.

## Themes

<table>
  <tr>
    <td align="center"><img src="assets/gif/pingpet-idle.gif" width="100"><br><sub>Idle</sub></td>
    <td align="center"><img src="assets/gif/pingpet-thinking.gif" width="100"><br><sub>Thought Bubble</sub></td>
    <td align="center"><img src="assets/gif/pingpet-typing.gif" width="100"><br><sub>Typing</sub></td>
    <td align="center"><img src="assets/gif/pingpet-building.gif" width="100"><br><sub>Building</sub></td>
    <td align="center"><img src="assets/gif/pingpet-headphones-groove.gif" width="100"><br><sub>1 Subagent</sub></td>
    <td align="center"><img src="assets/gif/pingpet-juggling.gif" width="100"><br><sub>2+ Subagents</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/calico-idle.gif" width="80"><br><sub>Demo 2 · Idle</sub></td>
    <td align="center"><img src="assets/gif/calico-thinking.gif" width="80"><br><sub>Demo 2 · Thinking</sub></td>
    <td align="center"><img src="assets/gif/calico-typing.gif" width="80"><br><sub>Demo 2 · Typing</sub></td>
    <td align="center"><img src="assets/gif/calico-building.gif" width="80"><br><sub>Demo 2 · Building</sub></td>
    <td align="center"><img src="assets/gif/calico-juggling.gif" width="80"><br><sub>Demo 2 · Juggling</sub></td>
    <td align="center"><img src="assets/gif/calico-conducting.gif" width="80"><br><sub>Demo 2 · Conducting</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/cloudling-idle.gif" width="120"><br><sub>Demo 3 · Idle</sub></td>
    <td align="center"><img src="assets/gif/cloudling-thinking.gif" width="120"><br><sub>Demo 3 · Thinking</sub></td>
    <td align="center"><img src="assets/gif/cloudling-typing.gif" width="120"><br><sub>Demo 3 · Typing</sub></td>
    <td align="center"><img src="assets/gif/cloudling-building.gif" width="120"><br><sub>Demo 3 · Building</sub></td>
    <td align="center"><img src="assets/gif/cloudling-juggling.gif" width="120"><br><sub>Demo 3 · Juggling</sub></td>
    <td align="center"><img src="assets/gif/cloudling-conducting.gif" width="120"><br><sub>Demo 3 · Conducting</sub></td>
  </tr>
</table>

PingPet ships with **twelve official pets** under `themes/` (default **奶包 / Naibao**). Pick one in **Settings → Theme**, import a Codex Pet zip, or author your own with `npm run create-theme -- my-theme` and the **[theme creation guide](docs/guides/guide-theme-creation.md)**. Which event plays which animation: [state mapping](docs/guides/state-mapping.md).

<sub>The GIF table above uses legacy filenames under <code>assets/gif/</code> for stable links; bundled pets ship from <code>themes/</code>.</sub>

Community tool: [Live2Pet](https://github.com/receyuki/live2pet) by @receyuki turns Live2D models into PingPet themes.

## Guides

| Guide | What it covers |
|---|---|
| [Features](docs/guides/features.md) | Every feature in detail |
| [Setup guide](docs/guides/setup-guide.md) | Source builds, agent setup, Windows / macOS / Linux notes |
| [Permission handling](docs/guides/setup-guide.md#permission-handling-automation) | Ask every time, question prompts only, or auto-approve |
| [Remote SSH](docs/guides/guide-remote-ssh.md) | State and permission bubbles from agents on a remote server |
| [Codex + WSL](docs/guides/codex-wsl-clarification.md) | What PingPet supports for Codex inside WSL |
| [Remote approval](docs/guides/telegram-approval.md) | Telegram, plus [Feishu / Lark](docs/guides/feishu-lark-remote-approval.md) and [Slack notifications](docs/guides/slack-notifications.md) |
| [Recap](docs/guides/recap.md) | Private local activity review |
| [Custom HTTP agents](docs/guides/custom-agent-http.md) | Connect a tool PingPet doesn't integrate with yet |
| [Known limitations](docs/guides/known-limitations.md) | Per-agent feature gaps |
| [Theme creation](docs/guides/guide-theme-creation.md) | Build and validate your own theme |
| [Contributing themes](docs/guides/contributing-themes.md) | Submissions, licenses, catalog review, and updates |

## Feedback

Please report bugs and feature requests through [GitHub Issues](https://github.com/Yvestiny-aipm/pingpet/issues).

## Contributing

PingPet is a community-driven project. Bug reports, feature ideas, and pull requests are all welcome — open an [issue](https://github.com/Yvestiny-aipm/pingpet/issues) to discuss or submit a PR directly. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to run from source, add a translation, or integrate a new agent.

## Acknowledgments

- README animation demos use legacy GIF filenames under `assets/gif/`; shipped official pets live in `themes/`.
- Shared on [LINUX DO](https://linux.do/) community

## License

Source code is licensed under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0).

**Artwork and bundled theme assets (including `assets/` and `themes/*/assets/`) are NOT covered by AGPL-3.0.** All rights reserved by their respective copyright holders. See [assets/LICENSE](assets/LICENSE) and the notices below for details.

- **Official PingPet pet themes** (`themes/*/`) — artwork and animations are PingPet official assets unless noted otherwise in each theme's `theme.json`.
- **Third-party contributions**: copyright retained by respective artists.

**No cryptocurrency.** This project has no token, coin, NFT, or airdrop, and is not affiliated with any cryptocurrency project.
