// Skrebe — App.jsx
const { useState: useStateApp } = React;

const SAMPLE_DRAFTS = [
  {
    title: "Welcome to Skrebe",
    body: "Skrebe is a friendly editor for translating English into Cape Verdean Kriolu. Draft, polish, share — you stay in control.",
    date: "Apr 28, 2026",
    chars: 214,
  },
  {
    title: "Untitled draft",
    body: "Kriolu é nos. Nu skrebe ku nos. Help us improve, word by word…",
    date: "May 02, 2026",
    chars: 87,
  },
  {
    title: "Notes for the diaspora newsletter",
    body: "Bu ta papia, nu ta skrebe. A short story about the islands and the words that travel with us.",
    date: "May 06, 2026",
    chars: 312,
  },
  {
    title: "Batuko lyrics — translation pass",
    body: "Working translation of a traditional song from Santiago. Needs review by a native speaker before sharing publicly.",
    date: "May 07, 2026",
    chars: 502,
  },
];

function App() {
  const [view, setView] = useStateApp({ name: "list" });

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--background)",
        color: "var(--foreground)",
      }}
    >
      <Header active={view.name === "list" ? "drafts" : ""} />
      {view.name === "list" && (
        <DraftsList
          drafts={SAMPLE_DRAFTS}
          onOpen={(i) => setView({ name: "editor", i })}
          onCreate={() => setView({ name: "editor", i: -1 })}
        />
      )}
      {view.name === "editor" && (
        <Editor
          draft={
            view.i >= 0
              ? SAMPLE_DRAFTS[view.i]
              : { title: "Untitled", body: "" }
          }
          onBack={() => setView({ name: "list" })}
        />
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
