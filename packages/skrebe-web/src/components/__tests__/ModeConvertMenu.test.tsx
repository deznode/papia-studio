// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { ModeConvertMenu } from "../ModeConvertMenu";

afterEach(cleanup);

describe("ModeConvertMenu", () => {
  it("renders the current mode as selected", () => {
    render(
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
    render(
      <ModeConvertMenu
        currentMode="monolingual"
        onConvert={onConvert}
        onClose={() => {}}
      />
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /bilingual/i }));
    expect(onConvert).toHaveBeenCalledWith("bilingual");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens a destructive ConfirmDialog when picking bilingual→monolingual", () => {
    const onConvert = vi.fn();
    render(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={() => {}}
      />
    );
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /monolingual/i })
    );
    expect(onConvert).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText(/permanently deleted/i)).toBeTruthy();
  });

  it("commits the destructive conversion on Confirm", () => {
    const onConvert = vi.fn();
    render(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={() => {}}
      />
    );
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /monolingual/i })
    );
    fireEvent.click(
      screen.getByRole("button", { name: /convert to monolingual/i })
    );
    expect(onConvert).toHaveBeenCalledWith("monolingual");
  });

  it("aborts the destructive conversion on Cancel", () => {
    const onConvert = vi.fn();
    render(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={() => {}}
      />
    );
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /monolingual/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onConvert).not.toHaveBeenCalled();
  });

  it("is a no-op when picking the current mode", () => {
    const onConvert = vi.fn();
    const onClose = vi.fn();
    render(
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
