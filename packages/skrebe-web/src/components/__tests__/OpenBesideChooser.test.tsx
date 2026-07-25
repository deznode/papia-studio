// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { OpenBesideChooser } from "@/components/OpenBesideChooser";

afterEach(cleanup);

describe("OpenBesideChooser", () => {
  it("names the primary and offers only its companions", () => {
    render(
      <OpenBesideChooser primary="issues" onPick={vi.fn()} onClose={vi.fn()} />
    );
    expect(screen.getByText("OPEN BESIDE")).toBeTruthy();
    // issues → wordlist (Dictionary), glossary
    expect(screen.getByText(/Pair/).textContent).toContain("Issues");
    expect(screen.getByRole("button", { name: /Dictionary/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Glossary/ })).toBeTruthy();
    // no action companion offered for an action primary
    expect(screen.queryByRole("button", { name: /Proofread/ })).toBeNull();
  });

  it("offers actions when a reference panel is primary", () => {
    render(
      <OpenBesideChooser
        primary="glossary"
        onPick={vi.fn()}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByRole("button", { name: /Issues/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Proofread/ })).toBeTruthy();
  });

  it("fires onPick with the chosen companion key", () => {
    const onPick = vi.fn();
    render(
      <OpenBesideChooser primary="issues" onPick={onPick} onClose={vi.fn()} />
    );
    fireEvent.click(screen.getByRole("button", { name: /Dictionary/ }));
    expect(onPick).toHaveBeenCalledWith("wordlist");
  });

  it("fires onClose from the header close button", () => {
    const onClose = vi.fn();
    render(
      <OpenBesideChooser primary="issues" onPick={vi.fn()} onClose={onClose} />
    );
    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
