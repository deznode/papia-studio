# Design Document — `prefer` policy in GlossaryEntryModal

**Spec:** 056-prefer-glossary-policy · **Created:** 2026-06-15
**Design philosophy:** Obsidian Light + Linear (content-first, minimal chrome) — per
`docs/skrebe/10-product/design-system.md` §6 (Modal pattern). This is an **extension**, not a
redesign: every primitive already exists from spec-052.

## Why a design doc, not a prototype gallery

The surface is a locked, shipped modal built from shared primitives (`ModalHeader`,
`SegmentedPolicy`, `ChipInput`, `PolicyChip`). The design space has exactly two open decisions
— the `prefer` color token and the per-policy field copy. A divergent 3-variant gallery would
fight the design system. This document fixes the treatment so implementation is mechanical.

## 1. Semantic color token

Existing policy tints (`SegmentedPolicy.POLICY_VAR` / `PolicyChip.POLICY_TOKEN`):

| Policy     | Token           | Hue      | Meaning                                 |
| ---------- | --------------- | -------- | --------------------------------------- |
| must       | `--success`     | green    | required                                |
| should     | `--warning`     | amber    | preferred-but-soft                      |
| avoid      | `--destructive` | red      | forbidden                               |
| **prefer** | **`--primary`** | **blue** | **positive steer toward a better form** |

`--primary` (the Obsidian-Light blue accent) reads as a constructive nudge — neither a hard
error (red) nor a soft maybe (amber). It is the only unused semantic token and is already part
of the palette, so chip + segment tinting come for free via the existing
`oklch(from var(<token>) l c h / 0.12)` recipe.

`PolicyChip` label: **`PREFER`** (uppercase, matching `MUST`/`SHOULD`/`AVOID`).

## 2. Segmented control

`SegmentedPolicy` already renders `grid-cols-{n}` and supports a 4-option layout
(`grid-cols-4` is in its static class map). Order: `must · should · avoid · prefer`
(prefer last — it is the newest and the only Kriolu→Kriolu one). On mobile it collapses to a
4-col grid (existing behavior); labels stay single-word so they fit.

```
┌───────────────────────────────────────────────┐
│ ● must   ● should   ● avoid   ● prefer          │   ← active pill tinted by token
└───────────────────────────────────────────────┘
```

## 3. Per-policy field relabeling (the one genuinely new behavior)

Today the modal hardcodes two labels: **"English source"** and **"Kriolu targets"**. For
`prefer`, both fields are Kriolu and the source is a _disfavored_ form. Relabel by policy:

| Field       | must / should            | avoid                             | **prefer**                                                                                              |
| ----------- | ------------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `source`    | "English source" _(req)_ | "English source" _(optional)_     | **"Disfavored form"** _(req, Kriolu)_                                                                   |
| `targets`   | "Kriolu targets" _(req)_ | "Kriolu term(s) to avoid" _(req)_ | **"Preferred form"** _(req, Kriolu, first wins)_                                                        |
| helper line | —                        | —                                 | "Both fields are Kriolu. The disfavored form is flagged; the preferred form is suggested / auto-fixed." |

Layout (prefer mode):

```
┌─ Add glossary policy ───────────────────────────── ✕ ┐
│  Policy   [ must  should  avoid  ‹prefer› ]            │
│                                                       │
│  DISFAVORED FORM *            (Kriolu)                 │
│  [ y                                        ]         │
│                                                       │
│  PREFERRED FORM *             (Kriolu, first wins)     │
│  [ ku ] [+ Add another…]                              │
│  ⓘ Both fields are Kriolu. The disfavored form is     │
│    flagged; the preferred form is suggested.          │
│                                                       │
│  Context (optional)   [ …                    ]        │
│  Notes (optional)     [ …                    ]        │
│                                  [ Cancel ] [ Save ]  │
└───────────────────────────────────────────────────────┘
```

Implementation note: drive labels from a small per-policy lookup
(`FIELD_LABELS[policy].source / .targets / .helper`) rather than scattering `policy === …`
ternaries through the JSX. Keep the existing `avoid`-optional-source logic; `prefer` makes the
disfavored form **required** (FR-005).

## 4. Accessibility & states

- `aria-required` reflects the per-policy requirement (prefer: both required).
- `aria-label` on `SegmentedPolicy` stays "Policy"; each option keeps `aria-pressed`.
- Duplicate-guard banner: key on the (lowercased) `source`/disfavored form, same as today.
- Focus ring, 768px Modal↔BottomSheet swap, and footer come from the shared shell — unchanged.

## 5. Out of scope (visual)

- No new icons. No animation beyond existing transitions.
- No change to `must`/`should`/`avoid` copy or layout.
- Glossary list/detail (`/glossary`) inherits the new `PREFER` chip automatically via `PolicyChip`.
