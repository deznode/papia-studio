import "./guide.css";
import { Playground } from "./guide/Playground";
import { Install } from "./guide/sections/Install";
import { PropsReference } from "./guide/sections/PropsReference";
import { Recipes } from "./guide/sections/Recipes";
import { Theming } from "./guide/sections/Theming";

/**
 * Developer guide + live playground for `@papia/skrebe-editor`.
 *
 * Consumes the BUILT package (dist + exports map + styles.css) exactly like an
 * external embedder. Also the Playwright embeddable-contract gate.
 */
export function App() {
  return (
    <div className="guide-root">
      <h1>@papia/skrebe-editor</h1>
      <p className="guide-lede">
        Embeddable Kriolu (ALUPEC) document editor — live playground +
        integration guide.
      </p>

      <nav className="guide-nav">
        <a href="#install">Install</a>
        <a href="#props">Props</a>
        <a href="#recipes">Recipes</a>
        <a href="#theming">Theming</a>
      </nav>

      <Playground />
      <Install />
      <PropsReference />
      <Recipes />
      <Theming />
    </div>
  );
}
