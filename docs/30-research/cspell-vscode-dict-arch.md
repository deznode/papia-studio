---
title: "cSpell VS Code Extension Custom Dictionary Distribution for No-package.json Workspaces"
version: "1.0.0"
status: Published
created: 2026-05-21
last_updated: 2026-05-21
slug: cspell-vscode-dict-arch
aliases:
  [
    "cspell dictionary extension API",
    "vscode-spell-checker registerConfig",
    "cspell no npm workspace dictionary",
  ]
tags: ["cspell", "vscode", "extension-api", "dictionary", "kriolu", "papia"]
promoted_at: 2026-05-21T03:55:54.619194Z
last_refreshed: 2026-05-21T03:21:23.140514+00:00
sources: []
---

## <!-- AUTO-GENERATED: Start -->

slug: cspell-vscode-dict-arch
title: cSpell VS Code Extension Custom Dictionary Distribution for No-package.json Workspaces
aliases: ["cspell dictionary extension API", "vscode-spell-checker registerConfig", "cspell no npm workspace dictionary"]
tags: ["cspell", "vscode", "extension-api", "dictionary", "kriolu", "papia"]
researched_at: 2026-05-20T00:00:00Z
expires_at: 2026-06-19T00:00:00Z
sources:

- url: https://github.com/streetsidesoftware/vscode-cspell-dict-extensions/blob/master/extensions/russian/src/extension.ts
  title: Russian cSpell dict extension - full source (canonical pattern)
- url: https://github.com/streetsidesoftware/vscode-spell-checker/commit/f39af9a3a6f2a939a57171a24161ed735d41c575
  title: cSpell commit showing ServerNotificationsAPI.registerConfigurationFile doc comment
- url: https://github.com/streetsidesoftware/vscode-cspell-dict-extensions/blob/master/extensions/russian/package.json
  title: Russian extension package.json - extensionDependencies and commands
- url: https://cspell.org/docs/dictionaries/custom-dictionaries
  title: cSpell custom dictionary documentation
- url: https://streetsidesoftware.com/vscode-spell-checker/docs/configuration/languages-and-dictionaries
  title: VS Code Spell Checker language and dictionary settings

---

# cSpell VS Code Extension: Custom Dictionary Distribution for No-package.json Workspaces

## Bottom Line Up Front

**Architecture C wins, and it exists.** The `streetsidesoftware.code-spell-checker` extension exports a real, stable, intentionally-public extension API that includes `registerConfig(absolutePath: string)`. This is exactly how all 50+ official language companion extensions in `vscode-cspell-dict-extensions` register their dictionaries. It requires zero workspace files — no `package.json`, no `.cspell.json`, no npm install. Bundle `kea.txt` into the `.vsix`, ship a `cspell-ext.json` next to it, call `registerConfig` from `activate()`. Done.

## Q1: Does the Extension API Exist? Yes, Definitively

The cSpell extension exports an `ExtensionApi` from its `activate()` call. The interface (as typed by the official language extensions) is:

```typescript
interface CodeSpellCheckerExtension {
  registerConfig(path: string): Promise<void>;
  enableLocal(isGlobal: boolean, locale: string): Promise<void>;
  disableLocal(isGlobal: boolean, locale: string): Promise<void>;
  // plus: enableLocale, disableLocale, enableLanguageId, addWordToUserDictionary, etc.
}
```

The `registerConfig` method calls `client.registerConfiguration(path)` internally, which sends a `registerConfigurationFile` server notification to the cSpell language server. The doc comment in the server source reads: _"Register a configuration file to be loaded. This is how to add a configuration file to the spell checker. It is mainly used to add language dictionaries."_

The path must be **absolute**. The official pattern uses `context.asAbsolutePath('./cspell-ext.json')` to produce the absolute path at activate time.

## Q2: How Official Language Companion Extensions Work

The full source of the Russian companion extension is 50 lines:

```typescript
import * as vscode from "vscode";

interface CodeSpellCheckerExtension {
  registerConfig(path: string): Promise<void>;
  enableLocal(isGlobal: boolean, locale: string): Promise<void>;
  disableLocal(isGlobal: boolean, locale: string): Promise<void>;
}

export async function activate(context: vscode.ExtensionContext) {
  const configLocation = context.asAbsolutePath("./cspell-ext.json");
  const extension = vscode.extensions.getExtension<CodeSpellCheckerExtension>(
    "streetsidesoftware.code-spell-checker"
  );
  const ext = await extension?.activate();
  if (ext) {
    ext?.registerConfig?.(configLocation);
  }

  // ... command registrations for enable/disable locale
}
```

The companion's `cspell-ext.json` (also bundled in the `.vsix`) is minimal:

```json
{
  "version": "0.2",
  "readonly": true,
  "import": ["@cspell/dict-ru_ru/cspell-ext.json"]
}
```

For vscode-papia, you would not use `import` (that requires npm). Instead, the `cspell-ext.json` defines the dictionary directly:

```json
{
  "version": "0.2",
  "readonly": true,
  "dictionaryDefinitions": [
    {
      "name": "kriolu-kea",
      "path": "./kea.txt",
      "description": "Cape Verdean Kriolu (Kabuverdianu) word list"
    }
  ],
  "dictionaries": ["kriolu-kea"],
  "languageSettings": [
    {
      "languageId": "*",
      "locale": "kea",
      "dictionaries": ["kriolu-kea"]
    }
  ]
}
```

Both files (`cspell-ext.json` and `kea.txt`) sit at the root of the extension directory inside the `.vsix`. Paths in `cspell-ext.json` are resolved relative to that file's location — which is the extension install directory.

The `package.json` manifest requires:

```json
{
  "extensionDependencies": ["streetsidesoftware.code-spell-checker"],
  "activationEvents": ["onStartupFinished"],
  "capabilities": {
    "virtualWorkspaces": true,
    "untrustedWorkspaces": { "supported": true }
  }
}
```

`extensionDependencies` ensures cSpell is installed and activated before your extension runs — no version negotiation needed.

**UX for no-package.json workspaces:** The dictionary is active immediately upon VS Code startup with zero user action. The user installs `vscode-papia` and Kriolu words stop being flagged. No `.cspell.json`, no npm, no terminal commands.

## Q3: Official Guidance for Writing-Only Repos

cSpell.org recommends `cspell.json` at the workspace root for project-specific dictionaries. For user-global words, `cSpell.userWords` in VS Code user settings works but has list-merge problems in multi-root workspaces.

There is no official "no config file" recommendation for custom language dictionaries — the extension API pattern (Architecture C) _is_ the answer for this case. The official companion extensions are the documented path.

`cSpell.customDictionaries` written to `ConfigurationTarget.Global` via the VS Code settings API is technically possible as a fallback but is inferior: it uses absolute paths baked into user settings (not portable), and it pollutes the user's global settings file.

## Q4: Bundling ~100KB Static Text in a .vsix

- Place `kea.txt` at the extension root (or a subdirectory like `dict/`).
- In `package.json`, ensure `vsce.files` or `.vscodeignore` does not exclude it. By default, vsce includes everything not in `.vscodeignore`.
- Read at runtime via `context.asAbsolutePath('kea.txt')` if you ever need the path in TS. For `cspell-ext.json`, reference it with a relative path (`"./kea.txt"`) — cSpell resolves dictionary paths relative to the config file.
- No esbuild copy-file plugin needed. esbuild is for JS bundling; static assets are just files.
- 100KB is trivial for a `.vsix`. The Russian dict npm package (`@cspell/dict-ru_ru`) is ~2MB of compressed trie files. A plain `.txt` is smaller and works fine — cSpell internally converts it to a trie at load time.

## Architecture Ranking

### 1. Architecture C — Extension API via `registerConfig` (RECOMMENDED)

**How:** Bundle `kea.txt` + `cspell-ext.json` in the `.vsix`. In `activate()`, call `ext.registerConfig(context.asAbsolutePath('./cspell-ext.json'))`. Add `extensionDependencies: ["streetsidesoftware.code-spell-checker"]`.

**Pros:**

- Zero workspace file writes — pure in-memory registration with cSpell's language server.
- Works in every workspace type: no `package.json`, no `.cspell.json`, untrusted, virtual, remote.
- Follows the exact pattern used by 50+ official extensions — it's stable, tested, intentional API surface.
- Enable/disable via `enableLocal`/`disableLocal` gives UX parity with official companion extensions.
- No user action required after installing the extension.

**Cons:**

- Requires `streetsidesoftware.code-spell-checker` to be installed (acceptable — it's an `extensionDependency`).
- The `CodeSpellCheckerExtension` interface is not published as a typed npm package; you copy the interface definition inline (as the official extensions do). This is a 4-line interface; it's fine.

### 2. Architecture A — Bundle and copy to workspace (AVOID)

Copy `kea.txt` into the workspace (`.kriolu/cspell-kea/kea.txt`) and write/patch `.cspell.json`.

**Pros:** Works with cSpell CLI (not just VS Code). Committed to repo, so teammates inherit it.

**Cons:**

- Writes files into the user's workspace — surprising and messy.
- Requires write permissions and a trusted workspace.
- If the user has no workspace folder open (single file mode), there's nowhere to write.
- Duplicates the dictionary per workspace. When you ship `kea.txt` v2, the copied files are stale.
- Still doesn't work in truly no-workspace scenarios.

### 3. Architecture B — Auto-scaffold `package.json` (AVOID)

Create a minimal `package.json` and run `npm install`.

**Cons:**

- Requires internet access and npm at activation time.
- Writing `package.json` to a writer's content repo is highly inappropriate.
- npm install is slow (~5s+), blocking, and can fail.
- A scaffolded `package.json` will confuse any tool that detects project type.

## Keeping the npm-install path for Node projects

Keep your existing flow for workspaces that have a `package.json`. Branch in the setup command:

```typescript
const hasPackageJson = await fileExists(join(workspaceRoot, "package.json"));
if (hasPackageJson) {
  // existing: npm install @papia/cspell-kea, patch .cspell.json import
} else {
  // new: nothing to do — registerConfig already handled it at activate()
  // Optionally write .cspell.json with dictionaryDefinitions for CLI use
}
```

For the no-`package.json` case, the "Set Up cSpell Integration" command can either be a no-op (dictionary already active via `registerConfig`) or write a minimal `.cspell.json` so the cSpell CLI also works:

```json
{
  "version": "0.2",
  "dictionaryDefinitions": [
    { "name": "kriolu-kea", "path": "${workspaceFolder}/.kriolu/kea.txt" }
  ],
  "dictionaries": ["kriolu-kea"]
}
```

and copy `kea.txt` once — but only if the user explicitly invokes the command and only for CLI parity. The VS Code experience already works without this.

## Anti-Patterns to Avoid

1. **`"import": ["@papia/cspell-kea/cspell-ext.json"]` in VS Code settings without a local install.** Node module resolution starts from the config file's directory. A global npm install is not on this path. This is your current bug.

2. **`cSpell.dictionaryDefinitions` as an array in VS Code settings.** Arrays at User scope are completely overwritten by Workspace/Folder-scope arrays of the same name. Use `cSpell.customDictionaries` (object shape) if writing to VS Code settings, because VS Code merges objects shallowly.

3. **Absolute paths in `cSpell.dictionaryDefinitions` written to user `settings.json`.** These are machine-specific and break for anyone else who shares the workspace.

4. **`configstore` global registration** (mentioned in old issues). This was the pre-2019 approach using a `link.js` script. It is not supported in modern cSpell and VS Code environments. Do not use it.

5. **Registering via `cSpell.import` in VS Code settings pointing at the extension install path.** The extension install path is not stable across VS Code updates, and users should never hardcode it.

<!-- AUTO-GENERATED: End -->

<!-- TEAM-NOTES: Start -->

## Team Context

_Add project-specific notes, implementation references, and team knowledge here._

<!-- TEAM-NOTES: End -->
