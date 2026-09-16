// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, fireEvent, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { PanelSplitButton } from "@/components/PanelSplitButton";

afterEach(cleanup);

describe("PanelSplitButton", () => {
  it("renders a button labelled 'open a panel beside'", () => {
    renderIntl(<PanelSplitButton isActive={false} onClick={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: /open a panel beside/i })
    ).toBeTruthy();
  });

  it("reflects isActive via aria-pressed", () => {
    const { rerender } = renderIntl(
      <PanelSplitButton isActive={false} onClick={vi.fn()} />
    );
    expect(
      screen
        .getByRole("button", { name: /open a panel beside/i })
        .getAttribute("aria-pressed")
    ).toBe("false");

    rerender(<PanelSplitButton isActive onClick={vi.fn()} />);
    expect(
      screen
        .getByRole("button", { name: /open a panel beside/i })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("fires onClick when clicked", () => {
    const onClick = vi.fn();
    renderIntl(<PanelSplitButton isActive={false} onClick={onClick} />);
    fireEvent.click(
      screen.getByRole("button", { name: /open a panel beside/i })
    );
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
