# Wave 4 Context — ADR-0027 Desktop Shell (Phase 1)

**Spec:** 054-adr0027-desktop-shell
**Wave:** 4 of 4 — Packaging + docs + ADR close
**Branch:** `feat/adr0027-desktop-shell` (worktree)
**Date:** 2026-06-11

---

## Feature summary

Final wave: an unsigned macOS (arm64) electron-builder packaging config that produces a real `.dmg`,
the package README + root CLAUDE.md entry, and the ADR-0027 status flip to Accepted (Phase 1) plus the
CHANGELOG `[Unreleased]` notes. This closes Phase 1 of ADR-0027.

## Completed tasks

| Task | Title                                 | Status                            |
| ---- | ------------------------------------- | --------------------------------- |
| T-15 | electron-builder unsigned macOS build | COMPLETED (GUI launch = user-run) |
| T-16 | README + CLAUDE.md                    | COMPLETED                         |
| T-17 | ADR-0027 status + CHANGELOG           | COMPLETED                         |

## Files changed

```
A packages/desktop-shell/electron-builder.yml         (NEW — mac arm64 dmg, identity:null, Phase-2 stub)
M packages/desktop-shell/package.json                 (dist script + author + pnpm.onlyBuiltDependencies)
A packages/desktop-shell/README.md                    (NEW)
M CLAUDE.md                                            (Key Packages 1b: packages/desktop-shell)
M docs/adr/0027-desktop-shell-managed-localhost-agent.md  (Accepted Phase 1; OQ1 resolved; scope footer)
M CHANGELOG.md                                         ([Unreleased]: desktop-shell + inference 127.0.0.1)
```

## Quality gates (fresh evidence)

- **Packaging (real build):** `pnpm dist` → `dist/Papia Studio-0.1.0-arm64.dmg` (94 MB) +
  `dist/mac-arm64/Papia Studio.app`. electron-builder logged `appId=studio.papia.desktop`,
  `skipped macOS code signing reason=identity explicitly is set to null`, `arch=arm64`, `target=DMG`.
- **App bundle id:** Info.plist `CFBundleIdentifier=studio.papia.desktop`.
- **Asar contents (the review's packaged-path concern):** `app.asar` contains `/build/tray-Template.png`,
  `/out/main/index.js`, `/out/preload/index.js`, `/package.json` + runtime deps — the tray asset lands at
  exactly the runtime path `tray.ts` resolves (`app.asar/out/main` → `../../build/`).
- **Standalone install:** `pnpm install --ignore-workspace` auto-runs Electron's postinstall via the
  package-local `pnpm.onlyBuiltDependencies` (verified: removed the binary, reinstalled, Electron.app
  re-fetched — no manual step).
- **Doc accuracy:** review cross-checked all 6 documented claims (preload surface, `papia://` contract,
  URL resolution, hotkey, security posture, sidecar/CORS/CSP) against the real code — all accurate.

## Confessions — Wave 4

### T-15: electron-builder

- **Shortcuts**: GUI launch of the built `.app` not executed (non-interactive env) — same manual caveat
  as T-10. The dmg/app are structurally valid (asar verified, Info.plist correct).
- **Assumptions**: `buildResources: build-resources` (≠ `build`) so electron-builder doesn't auto-exclude
  the runtime tray asset from app files — confirmed correct by the asar listing, not luck.
- **Uncertainties**: Prod host `papia.studio` still unverified (carry-forward risk). Packaging doesn't
  bake the URL (resolved at runtime), so the dmg is unaffected; matters for a real shipped build.
- **Deviations**: Added `pnpm.onlyBuiltDependencies` + `author` to package.json (review fixes) beyond the
  literal AC files — both improve the documented install DX and remove the builder warning.

### T-16: README + CLAUDE.md

- **Shortcuts**: None. **Assumptions**: None. **Uncertainties**: None.
- **Deviations**: Initial README told users to run `pnpm approve-builds electron` — review caught this as
  misleading (root `.npmrc`/package-local allowlist handles it; `approve-builds` targets the wrong
  pnpm-workspace.yaml). Replaced with the verified `--ignore-workspace` auto-build note.

### T-17: ADR + CHANGELOG

- **Shortcuts**: None.
- **Assumptions**: CHANGELOG entry sits under the existing `[Unreleased]` (no version cut here — umbrella
  release is a separate ceremony).
- **Uncertainties**: None. **Deviations**: None.

## Wave Review Result

Single focused doc-accuracy + config review, agent `core:code-reviewer`.
Verdict: **docs highly accurate (all 6 code-vs-doc cross-checks PASS), packaging config sound, 0 Critical,
1 Important + 1 Minor (both fixed).**

- **Important (fixed):** README `pnpm approve-builds electron` step was misleading/wrong — replaced with
  the verified package-local `onlyBuiltDependencies` auto-build (+ added that field so it's true).
- **Minor (fixed):** `package.json` missing `author` → electron-builder warning + empty app metadata;
  added `"author": "Joaquim Costa"`.
- **Config (passed):** `buildResources: build-resources` split, `files` globs, `identity: null`, appId,
  arm64 dmg target, and the commented Phase-2 `extraResources` stub all correct.

## Phase 1 — DONE. Carry-forward to ADR Phase 2/3

- **Prod host identity** (`papia.studio` vs Fly.io) — **verify before any real shipped build**;
  `config.ts` `PROD_TARGET_URL` + the skrebe-web CSP origin must match the live deploy.
- **User-run GUI smokes:** T-10 (token round-trip in devtools + ASR `Authorization` header) and T-15's
  "app launches and loads URL" — run `open "dist/mac-arm64/Papia Studio.app"` (right-click → Open the
  first time for Gatekeeper) and `DESKTOP_DEV_URL=http://localhost:3001 pnpm dev`.
- **ADR Phase 2:** managed/spawned sidecar, token **validation**, supervision loop, Python runtime
  bundling (uncomment `extraResources`), Windows Job Objects, token scope/rotation (OQ5).
- **Backlog:** `token.ts`/`config.ts` pure-function unit tests; `papia:navigate` IPC for SPA soft-nav on
  deep links (instead of full `loadURL` reload); `src/shared/channels.ts` if channels grow.

## Resume / next step

All four waves implemented. The spec's only open items are the two **user-run GUI smokes** (T-10, T-15
launch) and committing the branch. Waves 1–4 are **not yet committed** on `feat/adr0027-desktop-shell`.

```
/core:develop @arkhe/specs/054-adr0027-desktop-shell/
```

Worktree: `.claude/worktrees/adr0027-desktop-shell`.
