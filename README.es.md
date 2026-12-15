<p align="center">
  <img src="assets/icon.png" width="128" alt="PingPet">
</p>

<div align="center">
  <h1>PingPet</h1>
  <p><b>Una mascota de escritorio pixelada que reacciona en tiempo real a tu agente de programación con IA.</b></p>
  <p><a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ko-KR.md">한국어</a> · <a href="README.ja-JP.md">日本語</a> · Español</p>
  <a href="https://github.com/Yvestiny-aipm/pingpet/stargazers"><img src="https://img.shields.io/github/stars/Yvestiny-aipm/pingpet?style=flat-square" alt="Stars"></a>
  <a href="https://github.com/Yvestiny-aipm/pingpet/releases"><img src="https://img.shields.io/github/v/release/Yvestiny-aipm/pingpet?label=version&style=flat-square" alt="Version"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat-square" alt="Platform">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square" alt="License"></a>
  <a href="https://github.com/hesreallyhim/awesome-claude-code"><img src="https://awesome.re/mentioned-badge-flat.svg" alt="Mentioned in Awesome Claude Code"></a>
</div>

<p align="center">
  <img src="assets/hero.gif" alt="PingPet: una mascota de escritorio pixelada que reacciona en tiempo real a tu agente de programación con IA. La demostración animada muestra la mascota durmiendo, pensando mientras el modelo lee el código, escribiendo cuando se ejecutan herramientas, moviéndose con un subagente, haciendo malabares con varios subagentes, mostrando un globo de permisos y celebrando al completar 14 archivos y 312 pruebas. Funciona con Claude Code, Codex, Cursor, Copilot, Gemini, Antigravity, Qwen, CodeWhale, Pi, OMP, OpenClaw y más.">
</p>

Lanza una tarea larga, aléjate y vuelve cuando la mascota te avise de que terminó. PingPet piensa mientras escribes el prompt, teclea mientras se ejecutan herramientas, hace malabares cuando se acumulan subagentes, muestra una tarjeta cuando una herramienta necesita tu aprobación y se duerme cuando te vas.

## Funciones

- **Estado en vivo**: 12 estados animados impulsados por hooks y logs del agente, con seguimiento de la mirada, secuencia de sueño, reacciones al clic y un modo mini que asoma desde el borde de la pantalla
- **Funciona con tus herramientas**: Claude Code, Codex, Copilot, Gemini, Cursor, opencode, Kiro, Qwen y más de 20 más, con cada sesión seguida en paralelo
- **Globos de permisos**: permite o deniega solicitudes desde una tarjeta flotante o un atajo global, o cambia a aprobación automática
- **Sesiones de un vistazo**: un HUD junto a la mascota, un panel con cada sesión activa y salto directo a su terminal, anillos de cuota y un resumen privado local
- **Lejos del escritorio**: aprueba desde Telegram o Feishu/Lark, recibe notificaciones en Slack o sigue tus sesiones en el móvil con la PWA de solo lectura
- **A tu manera**: doce mascotas oficiales de PingPet incluidas (predeterminada **奶包 / Naibao**), importación de Codex Pet o un tema propio
- **Donde programes**: Windows (x64 y ARM64), macOS y Linux, además de Remote SSH y WSL, con la interfaz en 7 idiomas

Todas las funciones en detalle: **[docs/guides/features.es.md](docs/guides/features.es.md)**

## Inicio rápido

Descarga el instalador más reciente desde **[GitHub Releases](https://github.com/Yvestiny-aipm/pingpet/releases/latest)**:

| Plataforma | Descarga |
|---|---|
| Windows | `PingPet-Setup-<version>-x64.exe` o `-arm64.exe` |
| macOS | `.dmg`, o `download from GitHub Releases` |
| Linux | `.AppImage` (actualización desde la app), o `.deb` + [configuración y migración a APT](docs/guides/apt-setup.md) (Homebrew también funciona en x86_64) |

Abre PingPet y empieza a reaccionar de inmediato: Claude Code y Codex se conectan en el primer arranque. Cualquier otro agente se instala con un clic en **Ajustes → Herramientas de IA para código**.

<details>
<summary><strong>Ejecutar desde el código fuente</strong></summary>
<br/>

Solo hace falta para contribuir, probar código sin publicar o depurar integraciones. La instalación desde el código descarga Electron y herramientas de compilación, así que `node_modules` ocupa bastante.

```bash
# Clona el repositorio
git clone https://github.com/Yvestiny-aipm/pingpet.git
cd pingpet

# Instala las dependencias
npm install

# Inicia PingPet (registra automáticamente los hooks de Claude Code y Codex)
npm start
```

Requisitos, Remote SSH, WSL y notas para macOS / Linux: **[guía de configuración](docs/guides/setup-guide.md)**

</details>

## Agentes compatibles

> **Claude Code** · **Codex CLI** · **Copilot CLI** · **Gemini CLI** · **Antigravity CLI (agy)** · **Cursor Agent** · **CodeBuddy** · **WorkBuddy** · **Grok Build** · **Kiro CLI** · **KiroCrew** · **Kiro IDE** · **Kimi Code CLI (Kimi-CLI)** · **Qwen Code** · **ZCode** · **CodeWhale** · **opencode** · **MiMo Code** · **Pi** · **OMP** · **OpenClaw** · **Hermes Agent** · **Qoder** · **QoderWork** · **QwenWork (千问办公)** · **Reasonix CLI** · **DeepSeek Harness** · **TraeCode (Trae CN)** · **MiniMax Code**

Claude Code y Codex CLI se configuran en el primer arranque; instala cualquier otra integración desde **Ajustes → Herramientas de IA para código** y PingPet la mantiene sincronizada. Otras herramientas locales pueden informar a través del endpoint de [agentes HTTP personalizados](docs/guides/custom-agent-http.md). Los detalles de cada agente están en **[agentes compatibles](docs/guides/supported-agents.es.md)**, y las diferencias, como agentes sin globo de permisos, en **[limitaciones conocidas](docs/guides/known-limitations.md)**.

## Temas

<table>
  <tr>
    <td align="center"><img src="assets/gif/pingpet-idle.gif" width="100"><br><sub>Inactivo</sub></td>
    <td align="center"><img src="assets/gif/pingpet-thinking.gif" width="100"><br><sub>Burbuja de pensamiento</sub></td>
    <td align="center"><img src="assets/gif/pingpet-typing.gif" width="100"><br><sub>Escribiendo</sub></td>
    <td align="center"><img src="assets/gif/pingpet-building.gif" width="100"><br><sub>Construyendo</sub></td>
    <td align="center"><img src="assets/gif/pingpet-headphones-groove.gif" width="100"><br><sub>1 subagente</sub></td>
    <td align="center"><img src="assets/gif/pingpet-juggling.gif" width="100"><br><sub>2+ subagentes</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/calico-idle.gif" width="80"><br><sub>Demo 2 · Inactivo</sub></td>
    <td align="center"><img src="assets/gif/calico-thinking.gif" width="80"><br><sub>Demo 2 · Pensando</sub></td>
    <td align="center"><img src="assets/gif/calico-typing.gif" width="80"><br><sub>Demo 2 · Escribiendo</sub></td>
    <td align="center"><img src="assets/gif/calico-building.gif" width="80"><br><sub>Demo 2 · Construyendo</sub></td>
    <td align="center"><img src="assets/gif/calico-juggling.gif" width="80"><br><sub>Demo 2 · Malabares</sub></td>
    <td align="center"><img src="assets/gif/calico-conducting.gif" width="80"><br><sub>Demo 2 · Dirigiendo</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/gif/cloudling-idle.gif" width="120"><br><sub>Demo 3 · Inactivo</sub></td>
    <td align="center"><img src="assets/gif/cloudling-thinking.gif" width="120"><br><sub>Demo 3 · Pensando</sub></td>
    <td align="center"><img src="assets/gif/cloudling-typing.gif" width="120"><br><sub>Demo 3 · Escribiendo</sub></td>
    <td align="center"><img src="assets/gif/cloudling-building.gif" width="120"><br><sub>Demo 3 · Construyendo</sub></td>
    <td align="center"><img src="assets/gif/cloudling-juggling.gif" width="120"><br><sub>Demo 3 · Malabares</sub></td>
    <td align="center"><img src="assets/gif/cloudling-conducting.gif" width="120"><br><sub>Demo 3 · Dirigiendo</sub></td>
  </tr>
</table>

PingPet incluye **doce mascotas oficiales** en `themes/` (predeterminada **奶包 / Naibao**). Elígela en **Ajustes → Tema**, importa un zip de Codex Pet o crea la tuya con `npm run create-theme -- my-theme` y la **[guía de creación de temas](docs/guides/guide-theme-creation.md)**. Qué evento reproduce cada animación: [mapa de estados](docs/guides/state-mapping.md).

<sub>La tabla GIF conserva nombres heredados en <code>assets/gif/</code>; las mascotas incluidas viven en <code>themes/</code>.</sub>

Herramienta de la comunidad: [Live2Pet](https://github.com/receyuki/live2pet), de @receyuki, convierte modelos Live2D en temas de PingPet.

## Guías

| Guía | Contenido |
|---|---|
| [Funciones](docs/guides/features.es.md) | Todas las funciones en detalle |
| [Guía de configuración](docs/guides/setup-guide.md) | Compilación desde el código, agentes y notas para Windows / macOS / Linux |
| [Gestión de permisos](docs/guides/setup-guide.md#permission-handling-automation) | Preguntar siempre, solo preguntas o aprobación automática |
| [Remote SSH](docs/guides/guide-remote-ssh.md) | Estado y globos de permisos de agentes en un servidor remoto |
| [Codex + WSL](docs/guides/codex-wsl-clarification.md) | Qué admite PingPet para Codex dentro de WSL |
| [Aprobación remota](docs/guides/telegram-approval.md) | Telegram, más [Feishu / Lark](docs/guides/feishu-lark-remote-approval.md) y [notificaciones de Slack](docs/guides/slack-notifications.md) |
| [Resumen](docs/guides/recap.md) | Revisión privada y local de la actividad |
| [Agentes HTTP personalizados](docs/guides/custom-agent-http.md) | Conecta una herramienta que PingPet aún no integra |
| [Limitaciones conocidas](docs/guides/known-limitations.md) | Diferencias de funciones por agente |
| [Creación de temas](docs/guides/guide-theme-creation.md) | Crea y valida tu propio tema |

## Comunidad


## Comentarios

Informa de errores y sugerencias en [GitHub Issues](https://github.com/Yvestiny-aipm/pingpet/issues).

## Contribuir

PingPet es un proyecto impulsado por la comunidad. Los informes de errores, las ideas de funciones y los pull requests son bienvenidos: abre un [issue](https://github.com/Yvestiny-aipm/pingpet/issues) para conversar o envía directamente un PR.

## Agradecimientos

- Los GIF de demostración del README conservan nombres heredados en `assets/gif/`; las mascotas incluidas están en `themes/`.
- Compartido en la comunidad [LINUX DO](https://linux.do/)

## Licencia

El código fuente se distribuye bajo la [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0).

**Las ilustraciones y los recursos de temas incluidos (entre ellos `assets/` y `themes/*/assets/`) NO están cubiertos por AGPL-3.0.** Sus respectivos titulares conservan todos los derechos. Consulta [assets/LICENSE](assets/LICENSE) y los avisos siguientes para obtener más información.

- **Temas oficiales de mascotas PingPet** (`themes/*/`) — las ilustraciones y animaciones son activos oficiales de PingPet; consulta cada `theme.json`.
- **Contribuciones de terceros**: los derechos de autor pertenecen a cada artista.

**Sin criptomonedas.** Este proyecto no tiene token, moneda, NFT ni airdrop, y no está afiliado a ningún proyecto de criptomonedas.
