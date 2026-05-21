import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const MANIFEST_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../package.json"
);

interface ContributedCommand {
  command: string;
  title: string;
  category?: string;
}

interface Manifest {
  name: string;
  displayName: string;
  version: string;
  publisher: string;
  contributes: {
    commands: ContributedCommand[];
    configuration: {
      title: string;
      properties: Record<string, unknown>;
    };
  };
  capabilities?: {
    untrustedWorkspaces?: {
      restrictedConfigurations?: string[];
    };
  };
}

function loadManifest(): Manifest {
  return JSON.parse(readFileSync(MANIFEST_PATH, "utf-8")) as Manifest;
}

const EXPECTED_COMMANDS = [
  "papia.lint",
  "papia.lintWorkspace",
  "papia.fix",
  "papia.suggest",
  "papia.selectDialect",
  "papia.addToVocabulary",
  "papia.suggestUpstream",
  "papia.ignoreCspellHere",
  "papia.setupCspell",
  "papia.openConfig",
] as const;

const EXPECTED_SETTINGS = [
  "papia.configPath",
  "papia.alupec.dialect",
  "papia.alupec.strictSpec",
  "papia.alupec.detectKriolu",
  "papia.alupec.debounceMs",
  "papia.alupec.treatWarningsAsErrors",
  "papia.alupec.enableLLMSuggest",
  "papia.alupec.lintWorkspaceConcurrency",
  "papia.alupec.suggestCspellIntegration",
] as const;

describe("feature-registration manifest contract (spec 044)", () => {
  it("declares the Papia Studio brand at top level", () => {
    const m = loadManifest();
    expect(m.displayName).toBe("Papia Studio");
    expect(m.contributes.configuration.title).toBe("Papia Studio");
    expect(m.publisher).toBe("joaquimscosta");
  });

  it("declares exactly the 10 expected papia.* command IDs", () => {
    const m = loadManifest();
    const ids = m.contributes.commands.map((c) => c.command).sort();
    expect(ids).toEqual([...EXPECTED_COMMANDS].sort());
  });

  it("removes every legacy alupec.* command ID (clean break)", () => {
    const m = loadManifest();
    const legacy = m.contributes.commands.filter((c) =>
      c.command.startsWith("alupec.")
    );
    expect(legacy).toEqual([]);
  });

  it('strips the embedded "ALUPEC:" prefix from every command title', () => {
    const m = loadManifest();
    for (const c of m.contributes.commands) {
      expect(c.title).not.toMatch(/^ALUPEC:/);
      expect(c.title).not.toMatch(/^Papia:/);
    }
  });

  it("uses the ALUPEC category for orthography commands and Papia for openConfig", () => {
    const m = loadManifest();
    const byId = new Map(m.contributes.commands.map((c) => [c.command, c]));
    for (const id of EXPECTED_COMMANDS) {
      if (id === "papia.openConfig") {
        expect(byId.get(id)?.category).toBe("Papia");
      } else {
        expect(byId.get(id)?.category).toBe("ALUPEC");
      }
    }
  });

  it("declares exactly the 9 expected settings under papia.* keys", () => {
    const m = loadManifest();
    const keys = Object.keys(m.contributes.configuration.properties).sort();
    expect(keys).toEqual([...EXPECTED_SETTINGS].sort());
  });

  it("removes every legacy alupec.* setting key (clean break)", () => {
    const m = loadManifest();
    const legacy = Object.keys(m.contributes.configuration.properties).filter(
      (k) => k.startsWith("alupec.")
    );
    expect(legacy).toEqual([]);
  });

  it("trust-gates papia.configPath via restrictedConfigurations", () => {
    const m = loadManifest();
    expect(
      m.capabilities?.untrustedWorkspaces?.restrictedConfigurations
    ).toEqual(["papia.configPath"]);
  });

  it("preserves the alupec diagnostic source in extension.ts", () => {
    const extensionPath = resolve(
      dirname(fileURLToPath(import.meta.url)),
      "../extension.ts"
    );
    const src = readFileSync(extensionPath, "utf-8");
    expect(src).toMatch(/createDiagnosticCollection\("alupec"\)/);
  });
});
