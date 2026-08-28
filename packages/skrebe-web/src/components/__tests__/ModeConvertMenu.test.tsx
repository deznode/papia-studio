// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, screen, fireEvent } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { ModeConvertMenu } from "../ModeConvertMenu";

afterEach(cleanup);

/**
 * ModeConvertMenu contract (post 2026-06-03 mobile-parity follow-up):
 * the component is now a thin radio-menu shell. Picking the current mode
 * is a silent no-op; picking the other mode immediately fires `onConvert`
 * and closes the dropdown. The destructive bilingual → monolingual
 * `ConfirmDialog` was lifted into `editor/[id]/page.tsx`
 * (`handleConvertMode`) so the mobile OverflowMenu's Convert action goes
 * through the same flow.
 */
describe("ModeConvertMenu", () => {
  it("renders the current mode as selected", () => {
    renderIntl(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={() => {}}
        onClose={() => {}}
      />
    );
    const bilingual = screen.getByRole("menuitemradio", { name: /bilingual/i });
    const monolingual = screen.getByRole("menuitemradio", {
      name: /monolingual/i,
    });
    expect(bilingual.getAttribute("aria-checked")).toBe("true");
    expect(monolingual.getAttribute("aria-checked")).toBe("false");
  });

  it("calls onConvert directly when picking the non-destructive direction (mono→bilingual)", () => {
    const onConvert = vi.fn();
    const onClose = vi.fn();
    renderIntl(
      <ModeConvertMenu
        currentMode="monolingual"
        onConvert={onConvert}
        onClose={onClose}
      />
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /bilingual/i }));
    expect(onConvert).toHaveBeenCalledWith("bilingual");
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("calls onConvert directly when picking the destructive direction (bilingual→monolingual) — the page-level handler now owns the confirm", () => {
    const onConvert = vi.fn();
    const onClose = vi.fn();
    renderIntl(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={onClose}
      />
    );
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /monolingual/i })
    );
    expect(onConvert).toHaveBeenCalledWith("monolingual");
    expect(onClose).toHaveBeenCalled();
    // No internal ConfirmDialog anymore — it's mounted by page.tsx.
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is a no-op when picking the current mode", () => {
    const onConvert = vi.fn();
    const onClose = vi.fn();
    renderIntl(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={onClose}
      />
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /bilingual/i }));
    expect(onConvert).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
