# Glossary

Shared terminology for the Papia Studio ecosystem.

## Kriolu Language Terms

| Term           | Definition                                                                                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Kriolu**     | Cape Verdean Creole (Kabuverdianu), the national language of Cape Verde. ISO 639-3: `kea`.                                                                                                                                                                         |
| **ALUPEC**     | Alfabeto Unificado para a Escrita do Caboverdiano — the unified alphabet for writing Kriolu, officially recognized by Resolução n.º 48/2005.                                                                                                                       |
| **Brava**      | A dialect of Kriolu spoken on Brava island. Papia Studio uses Brava as the preferred dialect when available.                                                                                                                                                       |
| **Badiu**      | Dialects spoken on Santiago and Maio islands (Sotavento group).                                                                                                                                                                                                    |
| **Sampadjudu** | Dialects spoken on Barlavento islands (Santo Antao, Sao Vicente, etc.).                                                                                                                                                                                            |
| **calque**     | An unnatural translation that copies English structure instead of using idiomatic Kriolu.                                                                                                                                                                          |
| **`ku`**       | Conjunction "and / with" — the preferred Kriolu form for noun-phrase coordination (`pai ku mai` "father and mother"; `Pandas ku NumPy`). Per APiCS Survey 31 (Brava).                                                                                              |
| **`y`**        | Conjunction "and" — the ALUPEC-spec form for clausal coordination (Decreto-Lei n.º 67/98 reserves the letter `y` for the copulative conjunction, Spanish-style).                                                                                                   |
| **`i`**        | Conjunction "and" — widely used in community writing for clausal coordination (e.g. `Fásil di lé i skrebi` "easy to read and write"); not the spec form but accepted in practice.                                                                                  |
| **`e`**        | Copula "is" (e.g. `El e bon` "He is good"). **Never** use as the "and" conjunction — that's a Portuguese-influenced bug that flips meaning (`Fásil di lé e skrebi` would read "easy to read IS write"). See [ADR-0013](adr/0013-alupec-and-conjunction-design.md). |

## Product Names

| Name             | Meaning                    | Product                  |
| ---------------- | -------------------------- | ------------------------ |
| **Papia**        | "Speak" / "Talk" in Kriolu | Speech recognition (ASR) |
| **Skrebe**       | "Write" in Kriolu          | Translation editor       |
| **Papia Studio** | Umbrella name              | The combined suite       |

## Technical Terms

| Term              | Definition                                                                           |
| ----------------- | ------------------------------------------------------------------------------------ |
| **ASR**           | Automatic Speech Recognition — converting speech audio to text.                      |
| **TM**            | Translation Memory — database of previously approved translations for reuse.         |
| **ALUPEC linter** | A quality checker that flags non-ALUPEC spellings in Kriolu text.                    |
| **Segment**       | A unit of text (sentence or paragraph) that can be translated independently.         |
| **Bundle**        | A `.papia.json` file containing source, target, segments, annotations, and glossary. |

## Architecture Terms

| Term            | Definition                                                                            |
| --------------- | ------------------------------------------------------------------------------------- |
| **Local-first** | Data stored locally (IndexedDB) with optional sync, prioritizing offline capability.  |
| **Sidecar**     | A child process (Python inference server) spawned by the main application (Electron). |
| **ZeroMQ**      | Messaging library used for IPC between Electron and Python processes.                 |

## Resources

- [Omniglot: Cape Verdean Creole](https://www.omniglot.com/writing/caboverdean.htm) — ALUPEC quick reference
- [APiCS: Cape Verdean Creole of Brava](https://apics-online.info/contributions/31) — Brava dialect grammar
- [Peace Corps Kriolu Dictionary](https://files.peacecorps.gov/multimedia/pdf/library/CV_Kriolu.pdf) — English-Kriolu word list
