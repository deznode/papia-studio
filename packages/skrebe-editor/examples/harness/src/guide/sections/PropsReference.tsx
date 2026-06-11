interface Row {
  prop: string;
  type: string;
  def: string;
  note: string;
}

const ROWS: Row[] = [
  {
    prop: "bundle",
    type: "DocumentBundle",
    def: "—",
    note: "Required. The controlled document (host owns it).",
  },
  {
    prop: "onBundleChange",
    type: "(next) => void",
    def: "—",
    note: "Required. Called with the updated bundle on every edit.",
  },
  {
    prop: "variant",
    type: '"sotavento" | "barlavento" | "general"',
    def: "—",
    note: "Required. Dialect preference for linting.",
  },
  {
    prop: "onVariantChange",
    type: "(v) => void",
    def: "undefined",
    note: "Optional notifier; the prop stays the source of truth.",
  },
  {
    prop: "glossary",
    type: "EffectiveGlossaryEntry[]",
    def: "undefined",
    note: "Host-resolved glossary (run useEffectiveGlossary in the host).",
  },
  {
    prop: "saveStatus",
    type: "SaveStatus",
    def: "undefined",
    note: 'Host-reported. "host-managed" renders no indicator.',
  },
  {
    prop: "adapters",
    type: "{ translate?, suggest? }",
    def: "undefined",
    note: "Presence-driven: absent adapter hides its AI affordance.",
  },
  {
    prop: "features",
    type: "FeatureFlags",
    def: "all on (when omitted)",
    note: "Omit for the full surface; pass to narrow (unlisted = off; lint defaults true).",
  },
  {
    prop: "readOnly",
    type: "boolean",
    def: "false",
    note: "Disables all mutating affordances.",
  },
  {
    prop: "className",
    type: "string",
    def: "undefined",
    note: "Appended to the .skrebe-editor root.",
  },
  {
    prop: "ref",
    type: "SkrebeEditorHandle",
    def: "—",
    note: "get/setViewState for host autosave-on-switch (per-pane cursor + scroll).",
  },
];

export function PropsReference() {
  return (
    <section className="guide-section" id="props">
      <h2>Props reference</h2>
      <p>
        v0.1 is <b>controlled</b>: the host owns the bundle, persistence, and
        the autosave loop. (<code>store</code>/<code>bundleId</code> are typed
        but guarded off until v0.2.)
      </p>
      <table className="guide-props">
        <thead>
          <tr>
            <th>Prop</th>
            <th>Type</th>
            <th>Default</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.prop}>
              <td>
                <code>{r.prop}</code>
              </td>
              <td>
                <code>{r.type}</code>
              </td>
              <td>{r.def}</td>
              <td>{r.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
