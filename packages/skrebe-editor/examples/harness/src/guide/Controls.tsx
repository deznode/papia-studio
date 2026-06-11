import type { GuideConfig } from "./config";

interface ControlsProps {
  config: GuideConfig;
  onChange: (next: GuideConfig) => void;
}

const FLAG_KEYS: Array<keyof GuideConfig["features"]> = [
  "lint",
  "glossary",
  "segments",
  "reviewLog",
  "versionHistory",
  "ai",
];

/** The playground control panel. Every input drives one field of GuideConfig. */
export function Controls({ config, onChange }: ControlsProps) {
  const set = <K extends keyof GuideConfig>(key: K, value: GuideConfig[K]) =>
    onChange({ ...config, [key]: value });

  const setFlag = (key: keyof GuideConfig["features"], value: boolean) =>
    onChange({ ...config, features: { ...config.features, [key]: value } });

  return (
    <div className="guide-controls">
      <label>
        Mode
        <select
          data-testid="ctl-mode"
          value={config.mode}
          onChange={(e) => set("mode", e.target.value as GuideConfig["mode"])}
        >
          <option value="bilingual">bilingual</option>
          <option value="monolingual">monolingual</option>
        </select>
      </label>

      <label>
        Variant
        <select
          data-testid="ctl-variant"
          value={config.variant}
          onChange={(e) =>
            set("variant", e.target.value as GuideConfig["variant"])
          }
        >
          <option value="sotavento">sotavento</option>
          <option value="barlavento">barlavento</option>
          <option value="general">general</option>
        </select>
      </label>

      <label>
        Theme
        <select
          data-testid="ctl-theme"
          value={config.theme}
          onChange={(e) => set("theme", e.target.value as GuideConfig["theme"])}
        >
          <option value="light">light</option>
          <option value="dark">dark</option>
        </select>
      </label>

      <label>
        Height
        <select
          data-testid="ctl-height"
          value={String(config.height)}
          onChange={(e) => {
            const v = e.target.value;
            set(
              "height",
              v === "viewport" ? "viewport" : (Number(v) as 360 | 520 | 720)
            );
          }}
        >
          <option value="360">360</option>
          <option value="520">520</option>
          <option value="720">720</option>
          <option value="viewport">viewport</option>
        </select>
      </label>

      <fieldset className="guide-flags">
        <legend>features</legend>
        {FLAG_KEYS.map((key) => (
          <label key={key}>
            <input
              type="checkbox"
              data-testid={`ctl-flag-${key}`}
              checked={config.features[key]}
              onChange={(e) => setFlag(key, e.target.checked)}
            />
            {key}
          </label>
        ))}
      </fieldset>

      <label>
        <input
          type="checkbox"
          data-testid="ctl-ai-adapter"
          checked={config.aiAdapter}
          onChange={(e) => set("aiAdapter", e.target.checked)}
        />
        pass translate adapter
      </label>

      <label>
        <input
          type="checkbox"
          data-testid="ctl-readonly"
          checked={config.readOnly}
          onChange={(e) => set("readOnly", e.target.checked)}
        />
        readOnly
      </label>
    </div>
  );
}
