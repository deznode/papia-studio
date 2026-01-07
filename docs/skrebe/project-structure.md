Got it — you’re **already** a pnpm workspace monorepo with everything under `packages/`. In that case, you **don’t need to refactor**. The clean move is:

* keep `papia-asr` as the umbrella repo
* add **Skrebe as another workspace package** under `packages/`
* add (optional but recommended) **shared TS packages** under `packages/` too

## Best fit for your current structure

### ✅ Add the web app here

Create:

```
packages/
  skrebe-web/        # Next.js app (new)
```

This matches how you already organize things (`packages/desktop`, `packages/inference`, etc.) and keeps a single repo.

---

## What I would add (minimal + future-proof)

### 1) `packages/skrebe-web` (Next.js app)

* Local-first (IndexedDB)
* Markdown Editor
* Bundle import/export

### 2) (Optional, but high leverage) shared TS packages under `packages/`

So you don’t duplicate logic between Electron renderer and the web app later:

```
packages/
  text-core/         # bundle schema + types + segmentation utils
  alupec/            # ALUPEC lint + autofix rules
  text-qc/           # glossary + preservation checks
```

You can start with **just `text-core`** and keep the rest inside `skrebe-web` until it’s worth extracting.

---

## pnpm workspace changes (likely tiny)

### `pnpm-workspace.yaml`

You probably already have something like:

```yaml
packages:
  - "packages/*"
```

If so, you don’t need to change anything—`packages/skrebe-web` will be picked up automatically.

---

## How to keep “single user, no accounts” but not lose the long-term plan

Inside `packages/skrebe-web`, implement the **Document Bundle** and keep it as the canonical artifact. Even if everything is local, you’ll be ready to add sync/collaboration later.

**Local storage:** IndexedDB (Dexie)
**Portability:** export/import `.papia.json` bundles

That’s the “don’t lose the vision” guarantee.

---

## Concrete next step inside your repo

### Step A — Create the package

From repo root:

* `packages/skrebe-web/` with a standard Next.js setup
* Ensure `packages/skrebe-web/package.json` has a unique name, e.g. `"name": "@papia/skrebe-web"`

### Step B — Add a shared core package (recommended minimum)

Add:

```
packages/text-core/
  package.json
  src/
    bundle.ts
    annotations.ts
    glossary.ts
    index.ts
```

Then both:

* `packages/desktop/src/renderer` (later)
* `packages/skrebe-web`

can import `@papia/text-core`.

---

## How this avoids future pain

* You can later ship an Electron “Skrebe desktop” by either:

  1. embedding the web build, or
  2. reusing the same shared packages and building a desktop UI route.
* You can integrate Papia ASR transcripts by exporting a `.papia.json` bundle from the ASR app and importing it in Skrebe-web.

No directory refactor required.

---

## What should you do *next* (the one thing)

**Add `packages/skrebe-web` as a Next.js app** and wire up:

1. a minimal “My Drafts” screen
2. a bundle stored in IndexedDB
3. a CodeMirror Markdown editor bound to `bundle.target.text`

If you tell me whether your repo is using **ESM or CJS** at the root and what Node version you’re targeting, I’ll give you the exact `package.json` scripts and tsconfig settings that play nicely with your existing `packages/desktop` setup.



or maybe refactor to this structure?

Given your current `papia-asr` repo layout, you have two good paths. The best choice depends on whether you want **Skrebe (web editor)** to move fast independently, or whether you want a **single “Papia” monorepo** long-term.

### My recommendation

**Keep it in the same repository as a new top-level app**, but **do not** nest it inside `desktop/`. In other words: evolve `papia-asr` into a **monorepo** with multiple apps.

That keeps shared language tooling (ALUPEC, segmentation, glossary, QC) in one place, and it makes the eventual “Papia Studio” unification easy.

---

## Option 1 (recommended): Monorepo with `apps/` + `packages/`

You keep `desktop/` as your Electron app, and add a Next.js web app alongside it.

### Proposed structure

```
papia-asr/
├── apps/
│   ├── desktop/              # (move current desktop/ here)
│   └── skrebe-web/           # Next.js app (new)
├── packages/
│   ├── core/                 # shared TS: bundle types, segmentation, annotations
│   ├── alupec/               # shared TS: lint + autofix
│   └── text-qc/              # shared TS: glossary + preservation checks
├── inference/                # python (keep)
├── training/                 # python (keep)
├── data-pipeline/            # python (keep)
└── README.md
```

### Why this is the best “don’t lose ideas” setup

* The web editor (Skrebe) can ship fast.
* Electron can later embed the web UI or reuse the same packages.
* Shared logic doesn’t get duplicated between products.

### Minimal change approach (no big refactor yet)

If you don’t want to move folders right now, you can do:

```
papia-asr/
├── desktop/
├── skrebe-web/        # new Next.js app at root
├── packages/          # new shared TS packages (optional at first)
├── inference/
├── training/
└── data-pipeline/
```

This is perfectly fine for MVP.

---

## Option 2: Separate repository (only if you need hard separation)

Create a new repo `skrebe` (or `skrebe-web`) and keep `papia-asr` separate.

**Pros**

* Clean separation; web editor isn’t coupled to ASR work.
* Faster onboarding for web contributors.

**Cons**

* You’ll duplicate shared logic (ALUPEC linting, bundle schema, QC checks) unless you publish shared packages.
* Harder to unify later.

If you choose this option, you should still extract shared tooling into a third repo like `papia-core` or publish `@papia/*` packages.

---

## What I would do in your situation (concrete next action)

### 1) Add `skrebe-web/` at the root of `papia-asr`

Do **not** move `desktop/` yet.

Result:

```
papia-asr/
├── desktop/
├── skrebe-web/   <-- new
├── inference/
├── training/
└── data-pipeline/
```

### 2) Add a tiny shared folder for the spine (even before “packages/”)

Create:

```
papia-asr/
└── shared/
    └── text-core/
        ├── bundle.ts
        ├── annotations.ts
        └── glossary.ts
```

Later you can turn `shared/text-core` into a proper `packages/core`.

This prevents “we lost the original plan” because the canonical schema lives in one place from day one.

---

## How the web editor later connects back to Electron (zero waste)

When you’re ready:

* Electron can load either:

  * a local Next.js build (packaged), or
  * the hosted web app
* Both use the same **Document Bundle** and the same **ALUPEC/QC packages**

So building `skrebe-web` now does not conflict with the Electron path.

---

## Priority order for repo integration

1. Create `skrebe-web/` (Next.js) at repo root
2. Add `shared/text-core` with bundle schema + types
3. Implement local-first IndexedDB storage in `skrebe-web`
4. Later: promote `shared/*` into `packages/*` (workspaces)

---

If you tell me whether you use **pnpm**, **yarn**, or **npm**, I’ll propose the exact workspace setup (or a “no-workspaces-yet” setup) and the first folders/files to create so `skrebe-web` can import the shared schema cleanly.
