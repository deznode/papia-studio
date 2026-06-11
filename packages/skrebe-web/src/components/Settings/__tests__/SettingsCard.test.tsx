// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { Moon } from "lucide-react";
import { SettingsCard, SettingsRow } from "../SettingsCard";

describe("SettingsCard / SettingsRow", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders the card eyebrow title", () => {
    const { getByText } = render(
      <SettingsCard title="Theme">
        <SettingsRow label="Dark mode" control={<span>ctl</span>} />
      </SettingsCard>
    );
    expect(getByText("Theme")).toBeTruthy();
  });

  it("renders icon, title, description, and control", () => {
    const { getByText } = render(
      <SettingsCard title="Theme">
        <SettingsRow
          icon={Moon}
          label="Dark mode"
          description="Use dark color theme"
          control={<span>switch-here</span>}
        />
      </SettingsCard>
    );
    expect(getByText("Dark mode")).toBeTruthy();
    expect(getByText("Use dark color theme")).toBeTruthy();
    expect(getByText("switch-here")).toBeTruthy();
  });

  it("renders the extra block when provided", () => {
    const { getByText } = render(
      <SettingsCard title="AI">
        <SettingsRow
          label="API key"
          control={<span>badge</span>}
          extra={<span>key-input</span>}
        />
      </SettingsCard>
    );
    expect(getByText("key-input")).toBeTruthy();
  });

  it("still supports legacy children as the control", () => {
    const { getByText } = render(
      <SettingsCard title="Legacy">
        <SettingsRow label="Old row">
          <span>legacy-ctl</span>
        </SettingsRow>
      </SettingsCard>
    );
    expect(getByText("legacy-ctl")).toBeTruthy();
  });
});
