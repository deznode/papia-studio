// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TranscriptPanel } from "../TranscriptPanel";

afterEach(cleanup);

describe("TranscriptPanel — Open in Editor button", () => {
  it("does not render the button when onOpenInEditor is undefined", () => {
    render(
      <TranscriptPanel
        transcript="Hello world"
        audioBlob={null}
        onTryAgain={() => {}}
      />
    );
    expect(
      screen.queryByRole("button", { name: /open in editor/i })
    ).toBeNull();
  });

  it("does not render the button when transcript is null", () => {
    render(
      <TranscriptPanel
        transcript={null}
        audioBlob={null}
        onTryAgain={() => {}}
        onOpenInEditor={() => {}}
        isEmpty
      />
    );
    expect(
      screen.queryByRole("button", { name: /open in editor/i })
    ).toBeNull();
  });

  it("renders the button when transcript and onOpenInEditor are both provided", () => {
    render(
      <TranscriptPanel
        transcript="Hello world"
        audioBlob={null}
        onTryAgain={() => {}}
        onOpenInEditor={() => {}}
      />
    );
    expect(
      screen.getByRole("button", { name: /open in editor/i })
    ).toBeTruthy();
  });

  it("calls onOpenInEditor when clicked", async () => {
    const user = userEvent.setup();
    const handler = vi.fn();
    render(
      <TranscriptPanel
        transcript="Hello world"
        audioBlob={null}
        onTryAgain={() => {}}
        onOpenInEditor={handler}
      />
    );
    await user.click(screen.getByRole("button", { name: /open in editor/i }));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("disables the button when isOpeningInEditor is true", () => {
    render(
      <TranscriptPanel
        transcript="Hello world"
        audioBlob={null}
        onTryAgain={() => {}}
        onOpenInEditor={() => {}}
        isOpeningInEditor
      />
    );
    expect(
      (
        screen.getByRole("button", {
          name: /open in editor/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });
});
