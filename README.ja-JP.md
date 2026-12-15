<p align="center">
  <img src="assets/icon.png" width="128" alt="PingPet">
</p>

<div align="center">
  <h1>PingPet</h1>
  <p><b>AI コーディングエージェントの状態にリアルタイムで反応する、ピクセルのデスクトップペット。</b></p>
  <p><a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ko-KR.md">한국어</a> · 日本語 · <a href="README.es.md">Español</a></p>
  <a href="https://github.com/Yvestiny-aipm/pingpet/stargazers"><img src="https://img.shields.io/github/stars/Yvestiny-aipm/pingpet?style=flat-square" alt="Stars"></a>
  <a href="https://github.com/Yvestiny-aipm/pingpet/releases"><img src="https://img.shields.io/github/v/release/Yvestiny-aipm/pingpet?label=version&style=flat-square" alt="Version"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat-square" alt="Platform">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square" alt="License"></a>
  <a href="https://github.com/hesreallyhim/awesome-claude-code"><img src="https://awesome.re/mentioned-badge-flat.svg" alt="Mentioned in Awesome Claude Code"></a>
</div>

<p align="center">
  <img src="assets/hero.gif" alt="PingPet のアニメーションデモ。AI コーディングエージェントの状態に合わせて、ピクセルペットが睡眠、思考、ツール実行中のタイピング、サブエージェント 1 個ではヘッドホングルーヴ、複数では3ボールジャグリング、権限リクエストの通知、タスク完了後のお祝いへリアルタイムに切り替わります。Claude Code、Codex、Cursor、Copilot、Gemini、Antigravity、Qwen、Pi、OMP、OpenClaw などに対応しています。">
</p>

長いタスクを始めたら席を外し、ペットが完了を知らせたら戻るだけ。プロンプトを送ると考え、ツールが動くとタイピングし、サブエージェントが増えるとジャグリングし、承認が必要ならカードを出し、離席すると眠ります。

## 機能

- **リアルタイムの状態表示**: エージェントの hook とログで動く 12 種類のアニメーション、視線追従、睡眠シーケンス、クリック反応、画面端から覗くミニモード
- **主要ツールに対応**: Claude Code、Codex、Copilot、Gemini、Cursor、opencode、Kiro、Qwen など 20 以上、セッションごとに並行して追跡
- **権限バブル**: フローティングカードやグローバルホットキーでツール要求を Allow / Deny、または自動承認に切り替え
- **セッションを一目で**: ペットの横の HUD、ターミナルへ一発で戻れるライブセッションのダッシュボード、クォータリング、ローカルだけに保存されるリキャップ
- **席を外していても**: Telegram や Feishu/Lark からリモート承認、Slack 通知、読み取り専用のモバイル PWA でスマホからセッションを確認
- **自分好みに**: 12 種類の PingPet 公式ペットを内蔵（デフォルト **奶包 / Naibao**）、Codex Pet のインポート、自作テーマ
- **どこでコードを書いても**: Windows（x64 / ARM64）、macOS、Linux、Remote SSH と WSL に対応、UI は 7 言語

機能の詳細: **[docs/guides/features.ja-JP.md](docs/guides/features.ja-JP.md)**

## クイックスタート

**[GitHub Releases](https://github.com/Yvestiny-aipm/pingpet/releases/latest)** から最新のインストーラーをダウンロードしてください:

| プラットフォーム | ダウンロード |
|---|---|
| Windows | `PingPet-Setup-<version>-x64.exe` または `-arm64.exe` |
| macOS | `.dmg`、または `download from GitHub Releases` |
| Linux | `.AppImage`（アプリ内更新）、または `.deb` + [APT 設定・移行ガイド](docs/guides/apt-setup.md)（x86_64 では Homebrew も可） |

PingPet を起動すればすぐに反応し始めます。初回起動時に Claude Code と Codex が自動で接続され、ほかのエージェントは **Settings → AI コーディングツール** からワンクリックでインストールできます。

<details>
<summary><strong>ソースから実行</strong></summary>
<br/>

コントリビュート、未リリースコードのテスト、連携のデバッグをするときだけ必要です。ソースインストールでは Electron とビルドツールをダウンロードするため、`node_modules` が大きくなります。

```bash
# リポジトリを clone
git clone https://github.com/Yvestiny-aipm/pingpet.git
cd pingpet

# 依存関係をインストール
npm install

# PingPet を起動（起動時に Claude Code と Codex の hooks を自動登録）
npm start
```

前提条件、Remote SSH、WSL、macOS / Linux の注意点: **[セットアップガイド](docs/guides/setup-guide.md)**

</details>

## 対応エージェント

> **Claude Code** · **Codex CLI** · **Copilot CLI** · **Gemini CLI** · **Antigravity CLI (agy)** · **Cursor Agent** · **CodeBuddy** · **WorkBuddy** · **Grok Build** · **Kiro CLI** · **KiroCrew** · **Kiro IDE** · **Kimi Code CLI (Kimi-CLI)** · **Qwen Code** · **ZCode** · **CodeWhale** · **opencode** · **MiMo Code** · **Pi** · **OMP** · **OpenClaw** · **Hermes Agent** · **Qoder** · **QoderWork** · **QwenWork（千问办公）** · **Reasonix CLI** · **DeepSeek Harness** · **TraeCode (Trae CN)** · **MiniMax Code**

Claude Code と Codex CLI は初回起動時に接続されます。ほかの連携は **Settings → AI コーディングツール** からインストールすると、PingPet が同期を保ちます。そのほかのローカルツールは [カスタム HTTP エージェント](docs/guides/custom-agent-http.md) のエンドポイントから状態を送れます。エージェントごとの詳細は **[対応エージェント](docs/guides/supported-agents.ja-JP.md)**、権限バブルがないエージェントなどの違いは **[既知の制限](docs/guides/known-limitations.md)** を参照してください。

## テーマ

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

`themes/` に **12 種類の公式ペット**（デフォルト **奶包 / Naibao**）を同梱しています。**Settings → テーマ** で選択するか、Codex Pet の zip をインポート、`npm run create-theme -- my-theme` と **[テーマ作成ガイド](docs/guides/guide-theme-creation.md)** で自作できます。イベントとアニメーションの対応: [状態マッピング](docs/guides/state-mapping.md)。

<sub>上の GIF 表はリンク安定のため <code>assets/gif/</code> のレガシー名を使用。同梱ペットは <code>themes/</code> から配布。</sub>

コミュニティツール: @receyuki による [Live2Pet](https://github.com/receyuki/live2pet) は、Live2D モデルを PingPet のテーマに変換します。

## ガイド

| ガイド | 内容 |
|---|---|
| [機能](docs/guides/features.ja-JP.md) | すべての機能の詳細 |
| [セットアップガイド](docs/guides/setup-guide.md) | ソースビルド、エージェント設定、Windows / macOS / Linux の注意点 |
| [権限の扱い](docs/guides/setup-guide.md#permission-handling-automation) | 毎回確認、質問プロンプトのみ、自動承認 |
| [Remote SSH](docs/guides/guide-remote-ssh.md) | リモートサーバー上のエージェントの状態と権限バブル |
| [Codex + WSL](docs/guides/codex-wsl-clarification.md) | WSL 内の Codex に対する PingPet の対応範囲 |
| [リモート承認](docs/guides/telegram-approval.md) | Telegram、[Feishu / Lark](docs/guides/feishu-lark-remote-approval.md)、[Slack 通知](docs/guides/slack-notifications.md) |
| [リキャップ](docs/guides/recap.md) | ローカルだけに保存されるアクティビティの振り返り |
| [カスタム HTTP エージェント](docs/guides/custom-agent-http.md) | まだ連携していないツールをつなぐ |
| [既知の制限](docs/guides/known-limitations.md) | エージェントごとの機能差 |
| [テーマ作成](docs/guides/guide-theme-creation.md) | 自作テーマの作成と検証 |

## コミュニティ


## フィードバック

不具合やご要望は [GitHub Issues](https://github.com/Yvestiny-aipm/pingpet/issues) までお知らせください。

## コントリビュート

PingPet はコミュニティ主導のプロジェクトです。バグ報告、機能案、Pull Request を歓迎します。相談したい場合は [issue](https://github.com/Yvestiny-aipm/pingpet/issues) を開くか、直接 PR を送ってください。

## 謝辞

- README のアニメーション GIF は `assets/gif/` のレガシー名を使用。同梱ペットは `themes/` を参照。
- [LINUX DO](https://linux.do/) コミュニティで共有されました

## ライセンス

ソースコードは [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0) のもとでライセンスされています。

**Artwork および同梱テーマアセット（`assets/` と `themes/*/assets/` を含む）は AGPL-3.0 の対象外です。** すべての権利は各著作権者に帰属します。詳細は [assets/LICENSE](assets/LICENSE) と以下の注記を参照してください。

- **PingPet 公式ペットテーマ**（`themes/*/`）— アートとアニメーションは PingPet 公式素材です。詳細は各 `theme.json` を参照してください。
- **サードパーティのコントリビューション**: 著作権は各アーティストに帰属します。
