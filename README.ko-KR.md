<p align="center">
  <img src="assets/icon.png" width="128" alt="PingPet">
</p>

<div align="center">
  <h1>PingPet</h1>
  <p><b>AI 코딩 에이전트의 상태에 실시간으로 반응하는 픽셀 데스크톱 펫.</b></p>
  <p><a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · 한국어 · <a href="README.ja-JP.md">日本語</a> · <a href="README.es.md">Español</a></p>
  <a href="https://github.com/Yvestiny-aipm/pingpet/stargazers"><img src="https://img.shields.io/github/stars/Yvestiny-aipm/pingpet?style=flat-square" alt="Stars"></a>
  <a href="https://github.com/Yvestiny-aipm/pingpet/releases"><img src="https://img.shields.io/github/v/release/Yvestiny-aipm/pingpet?label=version&style=flat-square" alt="Version"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat-square" alt="Platform">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square" alt="License"></a>
  <a href="https://github.com/hesreallyhim/awesome-claude-code"><img src="https://awesome.re/mentioned-badge-flat.svg" alt="Mentioned in Awesome Claude Code"></a>
</div>

<p align="center">
  <img src="assets/hero.gif" alt="PingPet 애니메이션 데모: 픽셀 크랩이 AI 코딩 에이전트 상태에 맞춰 잠자기, 생각하기, 도구 실행 중 타이핑, 서브에이전트 1개일 때 헤드폰 그루브, 여러 서브에이전트 병렬 작업 중 세 개 공 저글링, 권한 요청 알림, 작업 완료 축하로 실시간 전환합니다. Claude Code, Codex, Cursor, Copilot, Gemini, Antigravity, Qwen, Pi, OMP, OpenClaw 등을 지원합니다.">
</p>

긴 작업을 시작하고 자리를 비웠다가, 크랩이 끝났다고 알려 주면 돌아오세요. 프롬프트를 보내면 생각하고, 도구가 실행되면 타이핑하고, 서브에이전트가 늘어나면 저글링하고, 승인이 필요하면 카드를 띄우고, 자리를 비우면 잠듭니다.

## 기능

- **실시간 상태**: 에이전트 hook과 로그로 움직이는 12가지 애니메이션 상태, 시선 추적, 수면 시퀀스, 클릭 반응, 화면 가장자리에서 빼꼼 내다보는 미니 모드
- **주요 도구 지원**: Claude Code, Codex, Copilot, Gemini, Cursor, opencode, Kiro, Qwen 등 20개 이상, 세션마다 따로 추적
- **권한 말풍선**: 떠 있는 카드나 전역 단축키로 도구 요청을 Allow / Deny하거나 자동 승인으로 전환
- **세션 한눈에 보기**: 펫 옆의 HUD, 터미널로 바로 이동할 수 있는 실시간 세션 대시보드, 할당량 링, 로컬에만 저장되는 활동 리캡
- **자리를 비워도**: Telegram이나 Feishu/Lark로 원격 승인, Slack 알림, 읽기 전용 모바일 PWA로 휴대폰에서 세션 확인
- **나만의 펫**: PingPet 공식 펫 12종 기본 내장(기본 **奶包 / Naibao**), Codex Pet 가져오기, 직접 만든 테마
- **어디서 코딩하든**: Windows(x64, ARM64), macOS, Linux, Remote SSH와 WSL 지원, UI는 7개 언어

전체 기능 설명: **[docs/guides/features.ko-KR.md](docs/guides/features.ko-KR.md)**

## 빠른 시작

**[GitHub Releases](https://github.com/Yvestiny-aipm/pingpet/releases/latest)**에서 최신 설치 파일을 받으세요:

| 플랫폼 | 다운로드 |
|---|---|
| Windows | `PingPet-Setup-<version>-x64.exe` 또는 `-arm64.exe` |
| macOS | `.dmg` 또는 `download from GitHub Releases` |
| Linux | `.AppImage` (앱 내 업데이트) 또는 `.deb` + [APT 설정 및 이전 안내](docs/guides/apt-setup.md) (x86_64에서는 Homebrew도 가능) |

PingPet를 실행하면 바로 반응하기 시작합니다. 첫 실행 때 Claude Code와 Codex가 자동으로 연결되고, 다른 에이전트는 **Settings → AI 코딩 도구**에서 클릭 한 번으로 설치합니다.

<details>
<summary><strong>소스에서 실행</strong></summary>
<br/>

기여, 미출시 코드 테스트, 통합 디버깅이 필요할 때만 사용하세요. 소스 설치는 Electron과 빌드 도구를 내려받기 때문에 `node_modules`가 커집니다.

```bash
# 저장소 복제
git clone https://github.com/Yvestiny-aipm/pingpet.git
cd pingpet

# 의존성 설치
npm install

# PingPet 시작 (실행 시 Claude Code와 Codex hooks 자동 등록)
npm start
```

사전 요구 사항, Remote SSH, WSL, macOS / Linux 참고 사항: **[설정 가이드](docs/guides/setup-guide.md)**

</details>

## 지원 에이전트

> **Claude Code** · **Codex CLI** · **Copilot CLI** · **Gemini CLI** · **Antigravity CLI (agy)** · **Cursor Agent** · **CodeBuddy** · **WorkBuddy** · **Grok Build** · **Kiro CLI** · **KiroCrew** · **Kiro IDE** · **Kimi Code CLI (Kimi-CLI)** · **Qwen Code** · **ZCode** · **CodeWhale** · **opencode** · **MiMo Code** · **Pi** · **OMP** · **OpenClaw** · **Hermes Agent** · **Qoder** · **QoderWork** · **QwenWork (千问办公)** · **Reasonix CLI** · **DeepSeek Harness** · **TraeCode (Trae CN)** · **MiniMax Code**

Claude Code와 Codex CLI는 첫 실행 때 연결됩니다. 다른 통합은 **Settings → AI 코딩 도구**에서 설치하면 PingPet가 계속 동기화합니다. 그 밖의 로컬 도구는 [커스텀 HTTP 에이전트](docs/guides/custom-agent-http.md) 엔드포인트로 상태를 보낼 수 있습니다. 에이전트별 세부 사항은 **[지원 에이전트](docs/guides/supported-agents.ko-KR.md)**, 권한 말풍선이 없는 에이전트 같은 차이는 **[알려진 제한 사항](docs/guides/known-limitations.md)**에 있습니다.

## 테마

<table>
  <tr>
    <td align="center"><img src="assets/gif/pingpet-idle.gif" width="100"><br><sub>대기</sub></td>
    <td align="center"><img src="assets/gif/pingpet-thinking.gif" width="100"><br><sub>생각 말풍선</sub></td>
    <td align="center"><img src="assets/gif/pingpet-typing.gif" width="100"><br><sub>타이핑</sub></td>
    <td align="center"><img src="assets/gif/pingpet-building.gif" width="100"><br><sub>건설</sub></td>
    <td align="center"><img src="assets/gif/pingpet-headphones-groove.gif" width="100"><br><sub>1개 서브에이전트</sub></td>
    <td align="center"><img src="assets/gif/pingpet-juggling.gif" width="100"><br><sub>2+ 서브에이전트</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/calico-idle.gif" width="80"><br><sub>Demo 2 · 대기</sub></td>
    <td align="center"><img src="assets/gif/calico-thinking.gif" width="80"><br><sub>Demo 2 · 생각</sub></td>
    <td align="center"><img src="assets/gif/calico-typing.gif" width="80"><br><sub>Demo 2 · 타이핑</sub></td>
    <td align="center"><img src="assets/gif/calico-building.gif" width="80"><br><sub>Demo 2 · 건설</sub></td>
    <td align="center"><img src="assets/gif/calico-juggling.gif" width="80"><br><sub>Demo 2 · 저글링</sub></td>
    <td align="center"><img src="assets/gif/calico-conducting.gif" width="80"><br><sub>Demo 2 · 지휘</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/cloudling-idle.gif" width="120"><br><sub>Demo 3 · 대기</sub></td>
    <td align="center"><img src="assets/gif/cloudling-thinking.gif" width="120"><br><sub>Demo 3 · 생각</sub></td>
    <td align="center"><img src="assets/gif/cloudling-typing.gif" width="120"><br><sub>Demo 3 · 타이핑</sub></td>
    <td align="center"><img src="assets/gif/cloudling-building.gif" width="120"><br><sub>Demo 3 · 건설</sub></td>
    <td align="center"><img src="assets/gif/cloudling-juggling.gif" width="120"><br><sub>Demo 3 · 저글링</sub></td>
    <td align="center"><img src="assets/gif/cloudling-conducting.gif" width="120"><br><sub>Demo 3 · 지휘</sub></td>
  </tr>
</table>

`themes/`에 **공식 펫 12종**이 포함되어 있습니다(기본 **奶包 / Naibao**). **Settings → 테마**에서 선택하거나 Codex Pet zip을 가져오고, `npm run create-theme -- my-theme`와 **[테마 제작 가이드](docs/guides/guide-theme-creation.md)**로 직접 만들 수 있습니다. 이벤트별 애니메이션: [상태 매핑](docs/guides/state-mapping.md).

<sub>위 GIF 표는 <code>assets/gif/</code>의 레거시 파일명을 유지합니다. 실제 번들 펫은 <code>themes/</code>에 있습니다.</sub>

커뮤니티 도구: @receyuki의 [Live2Pet](https://github.com/receyuki/live2pet)은 Live2D 모델을 PingPet 테마로 변환합니다.

## 가이드

| 가이드 | 내용 |
|---|---|
| [기능](docs/guides/features.ko-KR.md) | 모든 기능의 상세 설명 |
| [설정 가이드](docs/guides/setup-guide.md) | 소스 빌드, 에이전트 설정, Windows / macOS / Linux 참고 사항 |
| [권한 처리](docs/guides/setup-guide.md#permission-handling-automation) | 매번 묻기, 질문 프롬프트만, 자동 승인 |
| [Remote SSH](docs/guides/guide-remote-ssh.md) | 원격 서버 에이전트의 상태와 권한 말풍선 |
| [Codex + WSL](docs/guides/codex-wsl-clarification.ko-KR.md) | WSL 안의 Codex에 대한 PingPet 지원 범위 |
| [원격 승인](docs/guides/telegram-approval.md) | Telegram, 그리고 [Feishu / Lark](docs/guides/feishu-lark-remote-approval.md)와 [Slack 알림](docs/guides/slack-notifications.md) |
| [리캡](docs/guides/recap.md) | 로컬에만 저장되는 활동 리캡 |
| [커스텀 HTTP 에이전트](docs/guides/custom-agent-http.md) | 아직 통합되지 않은 도구 연결 |
| [알려진 제한 사항](docs/guides/known-limitations.md) | 에이전트별 기능 차이 |
| [테마 제작](docs/guides/guide-theme-creation.md) | 나만의 테마 만들기와 검증 |

## 커뮤니티


## 피드백

버그나 기능 요청은 [GitHub Issues](https://github.com/Yvestiny-aipm/pingpet/issues)에 남겨 주세요.

## 기여하기

PingPet는 커뮤니티 주도 프로젝트입니다. 버그 리포트, 기능 아이디어, PR 모두 환영합니다. [issue](https://github.com/Yvestiny-aipm/pingpet/issues)를 열어 논의하거나 바로 PR을 보내 주세요.

## 감사의 말

- README 애니메이션 GIF는 `assets/gif/`의 레거시 파일명을 유지합니다. 번들 펫은 `themes/`를 참고하세요.
- [LINUX DO](https://linux.do/) 커뮤니티에서 공유됨

## 라이선스

소스 코드는 [GNU Affero General Public License v3.0](LICENSE)(AGPL-3.0)로 배포됩니다.

**아트워크와 번들 테마 에셋(`assets/` 및 `themes/*/assets/` 포함)은 AGPL-3.0 라이선스 대상이 아닙니다.** 각 저작권자의 권리가 유지되며 자세한 내용은 [assets/LICENSE](assets/LICENSE)와 아래 고지를 참고하세요.

- **PingPet 공식 펫 테마** (`themes/*/`) — 아트워크와 애니메이션은 PingPet 공식 자산입니다. 자세한 내용은 각 테마의 `theme.json`을 참고하세요.
- **서드파티 기여**: 저작권은 각 작가에게 있습니다.
