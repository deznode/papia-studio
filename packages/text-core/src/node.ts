// Node-only entry point. Anything that touches `node:fs`, `node:os`,
// `node:path`, keychain bindings, etc. lives behind this subpath so the
// main barrel (`@papia/text-core`) stays safe to import from browser /
// client-component bundles. Turbopack and other strict client bundlers
// refuse to chunk `node:*` externals, so leaking these into the main
// barrel breaks `next dev` for skrebe-web (see ADR-pending / spec 044).

export { findConfigUp, findVocabularyUp } from "./config/walk-up.js";
