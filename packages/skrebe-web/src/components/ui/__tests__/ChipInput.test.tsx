// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { ChipInput } from "../ChipInput";

function Controlled({
  initial = [] as string[],
  onSpy,
}: {
  initial?: string[];
  onSpy?: (next: string[]) => void;
}) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <ChipInput
      value={value}
      onChange={(next) => {
        setValue(next);
        onSpy?.(next);
      }}
      placeholder="Add target…"
      draftPlaceholder="Add another…"
    />
  );
}

describe("ChipInput", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders the empty-state placeholder when value is empty", () => {
    const { getByPlaceholderText } = render(<Controlled />);
    expect(getByPlaceholderText("Add target…")).toBeDefined();
  });

  it("Enter commits the trimmed draft and emits onChange", () => {
    const onSpy = vi.fn();
    const { getByPlaceholderText, getByText } = render(
      <Controlled onSpy={onSpy} />
    );
    const input = getByPlaceholderText("Add target…") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "  oi  " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSpy).toHaveBeenCalledWith(["oi"]);
    expect(getByText("oi")).toBeDefined();
  });

  it("comma commits the draft", () => {
    const onSpy = vi.fn();
    const { getByPlaceholderText } = render(<Controlled onSpy={onSpy} />);
    const input = getByPlaceholderText("Add target…") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "ola" } });
    fireEvent.keyDown(input, { key: "," });
    expect(onSpy).toHaveBeenCalledWith(["ola"]);
  });

  it("blur commits the draft", () => {
    const onSpy = vi.fn();
    const { getByPlaceholderText } = render(<Controlled onSpy={onSpy} />);
    const input = getByPlaceholderText("Add target…") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "kumida" } });
    fireEvent.blur(input);
    expect(onSpy).toHaveBeenCalledWith(["kumida"]);
  });

  it("Backspace at empty draft pops the last chip", () => {
    const onSpy = vi.fn();
    const { getByPlaceholderText } = render(
      <Controlled initial={["a", "b", "c"]} onSpy={onSpy} />
    );
    const input = getByPlaceholderText("Add another…") as HTMLInputElement;
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(onSpy).toHaveBeenCalledWith(["a", "b"]);
  });

  it("Backspace with non-empty draft does NOT pop chips", () => {
    const onSpy = vi.fn();
    const { getByPlaceholderText } = render(
      <Controlled initial={["a"]} onSpy={onSpy} />
    );
    const input = getByPlaceholderText("Add another…") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "b" } });
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(onSpy).not.toHaveBeenCalled();
  });

  it("✕ click on a chip removes it", () => {
    const onSpy = vi.fn();
    const { getByLabelText } = render(
      <Controlled initial={["oi", "ola"]} onSpy={onSpy} />
    );
    fireEvent.click(getByLabelText("Remove oi"));
    expect(onSpy).toHaveBeenCalledWith(["ola"]);
  });

  it("rejects duplicate commits silently (no onChange fire)", () => {
    const onSpy = vi.fn();
    const { getByPlaceholderText } = render(
      <Controlled initial={["oi"]} onSpy={onSpy} />
    );
    const input = getByPlaceholderText("Add another…") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "oi" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSpy).not.toHaveBeenCalled();
    // draft is cleared even when commit is rejected
    expect(input.value).toBe("");
  });

  it("ignores empty draft commits", () => {
    const onSpy = vi.fn();
    const { getByPlaceholderText } = render(<Controlled onSpy={onSpy} />);
    const input = getByPlaceholderText("Add target…") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSpy).not.toHaveBeenCalled();
  });
});
