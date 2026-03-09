A **Kriolu tokenizer + sentence segmenter** is a very practical next step for **Skrebe** because nearly every feature you described depends on correctly splitting text:

* ALUPEC linting
* dictionary lookup
* translation memory
* suggestions
* annotation spans
* review logs

If tokenization is wrong, everything downstream becomes unreliable.

Creole languages like **Cape Verdean Kriolu** also have patterns that typical English tokenizers handle poorly.

---

# Why a Custom Kriolu Tokenizer Matters

Most tokenizers assume **English grammar rules**.

But Kriolu includes:

* clitic-like structures (`pa bu`, `di nos`)
* frequent particles (`ta`, `sta`, `ba`)
* multi-word expressions (`pa modi`, `dja ki`)
* contractions (`N ta`, `N sta`)

Example sentence:

```id="tok1"
N ta bai kasa pa modi N ten trabadju.
```

Naive tokenization:

```id="tok2"
["N","ta","bai","kasa","pa","modi","N","ten","trabadju"]
```

Better linguistic tokenization:

```id="tok3"
["N","ta","bai","kasa","pa modi","N","ten","trabadju"]
```

Because **“pa modi” is a semantic unit** (“because”).

---

# Tokenization Pipeline for Skrebe

A simple but effective pipeline:

```id="tok4"
Raw Text
   ↓
Normalize punctuation
   ↓
Sentence segmentation
   ↓
Word tokenization
   ↓
Phrase detection
   ↓
Token metadata
```

---

# Step 1 — Text Normalization

Normalize common formatting differences before tokenization.

Examples:

```id="tok5"
smart quotes → "
multiple spaces → single space
line endings → consistent
```

Example code idea:

```ts id="tok6"
function normalizeText(text: string) {
  return text
    .replace(/[“”]/g,'"')
    .replace(/\s+/g,' ')
    .trim()
}
```

---

# Step 2 — Sentence Segmentation

Split text into sentences using punctuation.

Example:

```id="tok7"
Benvindu na Papia Studio. N ta bai kasa agora!
```

Segments:

```id="tok8"
[
 "Benvindu na Papia Studio.",
 "N ta bai kasa agora!"
]
```

Basic regex:

```ts id="tok9"
const sentences = text.split(/[.!?]+/)
```

You may also keep punctuation for better reconstruction.

---

# Step 3 — Word Tokenization

Split sentences into word tokens.

Example:

```id="tok10"
N ta bai kasa.
```

Tokens:

```id="tok11"
["N","ta","bai","kasa"]
```

Basic implementation:

```ts id="tok12"
const tokens = sentence.split(/\s+/)
```

But this is only the starting point.

---

# Step 4 — Phrase Detection (Important)

Some expressions should be treated as **single semantic units**.

Examples common in Kriolu:

```id="tok13"
pa modi
dja ki
pa ki
txeu bes
```

Implementation idea:

```ts id="tok14"
const multiWordExpressions = [
 "pa modi",
 "dja ki",
 "pa ki"
]
```

During tokenization:

```id="tok15"
["pa","modi"] → "pa modi"
```

This helps with:

* translation memory
* phrase suggestions
* grammar checks

---

# Step 5 — Token Metadata

Each token should carry metadata used by the linter and editor.

Example token structure:

```ts id="tok16"
type Token = {
  text: string
  start: number
  end: number
  type: "word" | "punctuation" | "phrase"
}
```

Example result:

```json id="tok17"
[
  { "text": "N", "start": 0, "end": 1 },
  { "text": "ta", "start": 2, "end": 4 },
  { "text": "bai", "start": 5, "end": 8 },
  { "text": "kasa", "start": 9, "end": 13 }
]
```

The **start/end positions** allow Skrebe to highlight text precisely.

---

# Where This Fits in Skrebe

This becomes the **foundation for the QC pipeline**.

```id="tok18"
Editor text
 ↓
Tokenizer
 ↓
ALUPEC linter
 ↓
Dictionary validation
 ↓
Translation memory lookup
 ↓
Suggestion engine
 ↓
Annotations → UI highlights
```

---

# Suggested Folder in `text-core`

Inside your monorepo:

```id="tok19"
packages/text-core/

tokenizer/
  normalize.ts
  segmentSentences.ts
  tokenizeWords.ts
  detectPhrases.ts
  tokenizer.ts
```

Main entry:

```ts id="tok20"
export function tokenize(text: string): Token[]
```

---

# Example End-to-End

Input:

```id="tok21"
Ben vindo na papia studio. N ta bai kasa pa modi N ten trabadju.
```

Output tokens:

```id="tok22"
[
 "Ben",
 "vindo",
 "na",
 "papia",
 "studio",
 ".",
 "N",
 "ta",
 "bai",
 "kasa",
 "pa modi",
 "N",
 "ten",
 "trabadju",
 "."
]
```

The system then runs:

* ALUPEC validation
* dictionary checks
* suggestions

---

# Why This Improves Skrebe Immediately

Without a good tokenizer:

```id="tok23"
lint rules break
dictionary lookup inaccurate
suggestions misaligned
highlights misplaced
```

With a tokenizer:

```id="tok24"
precise annotations
better suggestions
reliable linting
clean translation memory segments
```

---

# A Small but Powerful Enhancement

Track **token frequency** across documents.

Example:

```id="tok25"
txeu → used 142 times
muintu → used 31 times
```

This helps the system recommend **more common variants**.

---

If you'd like, I can also show you **one architectural improvement for Papia Studio that would make the entire system much easier to maintain**:
a **shared linguistic engine inside `text-core` that both Skrebe and Papia ASR use**, so transcription cleanup, linting, and suggestions all share the same language intelligence.
