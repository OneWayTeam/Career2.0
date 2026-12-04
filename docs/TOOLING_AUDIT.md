# Tooling & Environment Audit — Career Navigator 2.0

**Audit Date:** 2026-12-04  
**Workspace:** `d:\navigate_mobile`  
**OS:** Windows (`Microsoft Windows NT 10.0.26300.0`)

---

## 1. Git & Repository State

| Item | Status / Value |
| --- | --- |
| Git CLI | `git version 2.42.0.windows.2` |
| Remote (`origin`) | `git@github.com:OneWayTeam/Career2.0.git` (SSH verified) |
| Default Branch (`main`) | Tracks `origin/main` (`99ace02` — MIT `LICENSE`, 2026 OneWayTeam) |
| Working Branch (`develop`) | Branched from `main`; active development branch (local-only, not pushed) |
| Git User Config | `Miusskii <gamedrop.rus@gmail.com>` |
| Base Commits on `develop` | `d9feeff` (`chore: initialize repository config and documentation base`), `a8a9402` (`docs: add deduplicated figma screen inventory skeleton`) |

**Status:** Clean and ready for Phase 1 & scaffolding commits on `develop`. Push to remote only on explicit user instruction.

---

## 2. Figma MCP & Plugin Status

| Item | Status |
| --- | --- |
| Figma Marketplace Plugin | **Connected & Verified** |
| Catalog ID | `antigravity-plugins-partners/plugin/figma` |
| MCP Server | `figma_figma` (`whoami` succeeded, OneWay team accessible) |
| Bundled Plugin Skill | `figma-design-to-code` (`C:\Users\Евгений\.gemini\config\plugins\figma\skills\figma-design-to-code\SKILL.md`) |
| Figma Target File Key | `ohznKR2wwoJZMHWuNwy5tW` (16 top-level pages discovered) |
| Tracked Screen Inventory | **173 unique nodes** (0 duplicates across 5 raw groups) in `docs/FIGMA_SCREEN_INVENTORY.md` |

**Operational Note:** Phase 1 Figma Audit is unblocked. Note that `figma_figma` MCP tools execute in the main coordinator session context rather than isolated swarm workers.

---

## 3. Local Toolchain Audit

| Tool | Detected Version / Path | Status | Notes |
| --- | --- | --- | --- |
| **Node.js** | `v22.22.3` | Ready | Active LTS; compatible with Expo SDK 52/53+ & React Native |
| **npm** | `10.9.8` | Ready | Bundled with Node v22.22.3 |
| **Corepack** | `0.34.6` | Ready | Can activate `pnpm` without global npm install |
| **pnpm** | Not on PATH | Actionable | Enable via `corepack enable pnpm` (recommended for monorepo workspaces) |
| **Yarn** | Not on PATH | Optional | Not needed if standardizing on `pnpm` |
| **Git** | `2.42.0.windows.2` | Ready | SSH authentication to GitHub verified |
| **Java (`JAVA_HOME`)** | `eclipse_adoptium-21-amd64-windows.2` (`C:\Users\Евгений\.gradle\jdks\...`) | Ready | JDK 21 — compatible with modern Gradle / Android builds |
| **Java (`PATH` default)** | OpenJDK `11.0.29` (Amazon Corretto) | **Warning** | `java` on `PATH` resolves to JDK 11 ahead of `JAVA_HOME` (JDK 21). Android Studio JBR is also present at `C:\Program Files\Android\Android Studio\jbr`. Ensure `%JAVA_HOME%\bin` precedes Corretto 11 before running Android CLI/Gradle tasks directly. |
| **Android SDK** | `D:\Android\Sdk` (`ANDROID_HOME` & `ANDROID_SDK_ROOT` set) | Ready | `adb` `1.0.41` (36.0.2), `platforms/android-36.1`, `build-tools/36.0.0` & `36.1.0`, `emulator`, `system-images` installed |
| **Watchman** | Not installed | OK on Windows | Optional on Windows; Metro bundler runs natively without Watchman |
| **Expo / EAS CLI** | Not installed globally | Recommended | Use local project commands (`pnpm exec expo`, `npx eas-cli`) per Expo best practices |

---

## 4. Installed & Recommended Agent Skills / Plugins

### 4.1 Currently Installed User Skills
- **`unslop`** (`C:\Users\Евгений\.gemini\config\skills\unslop\SKILL.md`, by Damir Sokolovsky / `@heydamir`, CC BY 4.0) — UI craft & anti-slop methodology; integrated into `docs/ANTI_SLOP_RULES.md`.
- **`find-skills`** (`C:\Users\Евгений\.agents\skills\find-skills\SKILL.md`) — Discovery workflow for verified skills via `skills.sh` and `npx skills`.

### 4.2 Built-in Antigravity Skills Available
- `agy-customizations`, `antigravity-guide`, `automation`, `conversations`, `generative_ui`, `mcp-app-development`, `migrate-agent-settings`, `migrate-workflows`, `plugin`, `run-workflow`, `ui-plugin-navigation`.

### 4.3 Official External Skills (Verified Sources — Not Yet Installed)
No React Native, Expo, TypeScript, or Mobile Testing skills are installed locally yet. When entering the scaffolding and mobile implementation phase, consider installing from official repositories only:

| Source (Official) | Skills | Install Command |
| --- | --- | --- |
| **Expo** (`github.com/expo/skills`) | `expo-project-structure`, `expo-router`, `expo-native-ui`, `expo-data-fetching`, `expo-tailwind-setup`, `eas-*` | `npx skills add https://github.com/expo/skills --skill <skill-name>` |
| **Vercel Labs** (`vercel-labs/agent-skills`) | `react-best-practices` | `npx skills add vercel-labs/agent-skills@react-best-practices` |

### 4.4 Marketplace Plugins Relevant to This Project
| Plugin | Catalog ID | Status / Priority | Purpose |
| --- | --- | --- | --- |
| **Figma** | `antigravity-plugins-partners/plugin/figma` | **Installed & Verified** | Read Figma file `ohznKR2wwoJZMHWuNwy5tW`, extract tokens, audit 173 nodes |
| **Android CLI** | `antigravity-plugins-official/plugin/android-cli-plugin` | Optional (Not installed) | Streamlined Android emulator, SDK, and build diagnostics |

---

## 5. Next Steps

1. **Complete Phase 1 Figma Audit:** Extract metadata, design tokens, and component specs for all 173 unique nodes in `ohznKR2wwoJZMHWuNwy5tW` via `figma_figma` MCP and populate `docs/FIGMA_SCREEN_INVENTORY.md` & `docs/FIGMA_DESIGN_AUDIT.md`.
2. **Enable `pnpm`:** Run `corepack enable pnpm` before initializing the Web + Mobile monorepo workspace (`pnpm-workspace.yaml`).
3. **Align Java PATH for Android Builds:** Verify `%JAVA_HOME%\bin` (JDK 21) takes precedence over Corretto JDK 11 in `PATH` before the first `expo run:android` / Gradle build.
4. **Install Official Expo Skills (Optional):** Add `expo-project-structure`, `expo-router`, and `expo-native-ui` from `github.com/expo/skills` prior to scaffolding `apps/mobile`.
5. **Enforce Anti-Slop Gates:** Configure ESLint, Prettier, TypeScript `strict: true`, and Jest + React Native Testing Library in CI/local scripts aligned with `docs/ANTI_SLOP_RULES.md`.
