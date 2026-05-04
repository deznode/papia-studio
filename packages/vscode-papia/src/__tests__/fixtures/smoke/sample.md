---
title: vscode-papia smoke fixture
description: One ALUPEC violation per major rule category for manual smoke (T-28).
language: kea
dialect: general
---

# Smoke Test Fixture

Use this file inside the Extension Development Host. Each line below carries
one (or more) violations from a different rule category. Code fences, inline
code, and frontmatter must NOT produce diagnostics.

## Forbidden characters (`forbidden-char`)

The cedilla in **fração** must surface a `ALUPEC_CHAR_CEDILLA` error.
The o-tilde in **opinião** must surface a `ALUPEC_CHAR_TILDE_O` error.
The a-tilde in **mãn** should surface a `ALUPEC_CHAR_TILDE_A` warning.

## Function words (`function-word`)

This sentence carries a real **mas** violation outside code (warning: prefer `ma`).
And here we say **pra** comer (warning: prefer `pa`).

## Calques (`calque`)

This is wrong **porque** sounds Portuguese (warning: prefer `pamodi`).

## Digraphs (`digraph`)

Maybe **txora** here triggers ch→tx (the engine fix should rewrite to `txora`).

## Negation (`ka-negation`)

He is **não** going (should be `ka`).

## Inline code and fences must be IGNORED

Inline code: `mas que coisa` — do NOT lint this.

```ts
// fenced code: also do NOT lint
const blocked = "mas que coisa";
const ignored = "porque";
```

    indented code line — should NOT lint either: mas

## Round-trip section

End paragraph — used to verify region offsets round-trip cleanly.
