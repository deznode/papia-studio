// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import {
  PAPIA_GLOSSARY_VERSION,
  PAPIA_TM_VERSION,
  type ProjectGlossary,
  type ProjectTM,
} from "@papia/text-core";
import { ProjectPanel } from "./ProjectPanel";

afterEach(cleanup);

function makeAdapter() {
  return {
    writeFile: vi.fn(async () => undefined),
  } as unknown as Parameters<typeof ProjectPanel>[0]["adapter"];
}

function emptyGlossary(): ProjectGlossary {
  return { version: PAPIA_GLOSSARY_VERSION, entries: [] };
}

function tmWithEntries(count: number): ProjectTM {
  return {
    version: PAPIA_TM_VERSION,
    entries: Array.from({ length: count }, (_, i) => ({
      source: `s${i}`,
      target: `t${i}`,
    })),
  };
}

describe("ProjectPanel", () => {
  it("renders 'Add glossary' and 'Add TM' CTAs when both null", () => {
    renderIntl(
      <ProjectPanel
        adapter={makeAdapter()}
        glossary={null}
        tm={null}
        onReload={async () => {}}
      />
    );

    expect(screen.queryByRole("button", { name: /add glossary/i })).not.toBe(
      null
    );
    expect(screen.queryByRole("button", { name: /add tm/i })).not.toBe(null);
  });

  it("renders entry counts when loaded", () => {
    const glossary: ProjectGlossary = {
      version: PAPIA_GLOSSARY_VERSION,
      entries: [
        { id: "a", source: "a", targets: ["a"], policy: "must" },
        { id: "b", source: "b", targets: ["b"], policy: "should" },
        { id: "c", source: "c", targets: ["c"], policy: "avoid" },
      ],
    };

    renderIntl(
      <ProjectPanel
        adapter={makeAdapter()}
        glossary={glossary}
        tm={tmWithEntries(7)}
        onReload={async () => {}}
      />
    );

    const glossaryRow = screen.getByRole("button", { name: /open glossary/i });
    const tmRow = screen.getByRole("button", { name: /open tm/i });
    expect(glossaryRow.textContent).toContain("3 entries");
    expect(tmRow.textContent).toContain("7 entries");
  });

  it("clicking 'Add glossary' writes a starter file and reloads", async () => {
    const adapter = makeAdapter();
    const onReload = vi.fn(async () => {});

    renderIntl(
      <ProjectPanel
        adapter={adapter}
        glossary={null}
        tm={null}
        onReload={onReload}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /add glossary/i }));
    await new Promise((r) => setTimeout(r, 0));

    expect(adapter.writeFile).toHaveBeenCalledWith(
      "papia.glossary.json",
      expect.stringContaining(`"version": "${PAPIA_GLOSSARY_VERSION}"`)
    );

    const writtenText = (adapter.writeFile as ReturnType<typeof vi.fn>).mock
      .calls[0]?.[1] as string;
    const parsed = JSON.parse(writtenText) as ProjectGlossary;
    expect(parsed.entries).toEqual([]);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("clicking 'Add TM' writes a starter file and reloads", async () => {
    const adapter = makeAdapter();
    const onReload = vi.fn(async () => {});

    renderIntl(
      <ProjectPanel
        adapter={adapter}
        glossary={emptyGlossary()}
        tm={null}
        onReload={onReload}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /add tm/i }));
    await new Promise((r) => setTimeout(r, 0));

    expect(adapter.writeFile).toHaveBeenCalledWith(
      "papia.tm.json",
      expect.stringContaining(`"version": "${PAPIA_TM_VERSION}"`)
    );

    const writtenText = (adapter.writeFile as ReturnType<typeof vi.fn>).mock
      .calls[0]?.[1] as string;
    const parsed = JSON.parse(writtenText) as ProjectTM;
    expect(parsed.entries).toEqual([]);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("disables CTA buttons while writing", () => {
    const adapter = {
      writeFile: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            setTimeout(resolve, 50);
          })
      ),
    } as unknown as Parameters<typeof ProjectPanel>[0]["adapter"];

    renderIntl(
      <ProjectPanel
        adapter={adapter}
        glossary={null}
        tm={null}
        onReload={async () => {}}
      />
    );

    const button = screen.getByRole("button", { name: /add glossary/i });
    fireEvent.click(button);
    expect(button.hasAttribute("disabled")).toBe(true);
  });

  it("calls onOpenGlossary when glossary row is clicked", () => {
    const onOpenGlossary = vi.fn();

    renderIntl(
      <ProjectPanel
        adapter={makeAdapter()}
        glossary={emptyGlossary()}
        tm={null}
        onReload={async () => {}}
        onOpenGlossary={onOpenGlossary}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /open glossary/i }));
    expect(onOpenGlossary).toHaveBeenCalledTimes(1);
  });

  it("calls onOpenTM when TM row is clicked", () => {
    const onOpenTM = vi.fn();

    renderIntl(
      <ProjectPanel
        adapter={makeAdapter()}
        glossary={null}
        tm={tmWithEntries(2)}
        onReload={async () => {}}
        onOpenTM={onOpenTM}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /open tm/i }));
    expect(onOpenTM).toHaveBeenCalledTimes(1);
  });

  it("uses singular 'entry' for count of 1, plural for others", () => {
    const glossary: ProjectGlossary = {
      version: PAPIA_GLOSSARY_VERSION,
      entries: [{ id: "x", source: "x", targets: ["x"], policy: "must" }],
    };
    renderIntl(
      <ProjectPanel
        adapter={makeAdapter()}
        glossary={glossary}
        tm={tmWithEntries(0)}
        onReload={async () => {}}
      />
    );

    const glossaryRow = screen.getByRole("button", { name: /open glossary/i });
    const tmRow = screen.getByRole("button", { name: /open tm/i });
    expect(glossaryRow.textContent).toContain("1 entry");
    expect(glossaryRow.textContent).not.toContain("1 entries");
    expect(tmRow.textContent).toContain("0 entries");
  });
});
