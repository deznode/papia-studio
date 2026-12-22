// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { WebExplainerGate } from "../WebExplainerGate";

afterEach(() => {
  cleanup();
  delete window.electronAPI;
});

const ui = (
  <WebExplainerGate fallback={<p>coming soon</p>}>
    <p>recorder</p>
  </WebExplainerGate>
);

describe("<WebExplainerGate />", () => {
  it("shows the fallback in a browser tab", () => {
    const { queryByText } = render(ui);
    expect(queryByText("coming soon")).not.toBeNull();
    expect(queryByText("recorder")).toBeNull();
  });

  it("shows the recorder inside the desktop shell", () => {
    window.electronAPI = {
      getLoopbackToken: () => Promise.resolve("t"),
    } as unknown as typeof window.electronAPI;
    const { queryByText } = render(ui);
    expect(queryByText("recorder")).not.toBeNull();
    expect(queryByText("coming soon")).toBeNull();
  });
});
