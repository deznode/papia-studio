// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import type { SidecarStatus } from "@/lib/desktop/shell";
import { SidecarStatusBannerView } from "../SidecarStatusBanner";

afterEach(cleanup);

describe("SidecarStatusBannerView", () => {
  it.each<SidecarStatus | null>(["healthy", "starting", "stopped", null])(
    "renders nothing for %s",
    (status) => {
      const { container } = render(<SidecarStatusBannerView status={status} />);
      expect(container.innerHTML).toBe("");
      expect(screen.queryByRole("status")).toBeNull();
    }
  );

  it("shows the unmanaged copy", () => {
    render(<SidecarStatusBannerView status="unmanaged" />);
    expect(screen.getByRole("status").textContent).toMatch(
      /running outside Papia/i
    );
  });

  it("shows the restarting copy", () => {
    render(<SidecarStatusBannerView status="restarting" />);
    expect(screen.getByRole("status").textContent).toMatch(
      /restarting the speech server/i
    );
  });

  it("shows the unhealthy copy", () => {
    render(<SidecarStatusBannerView status="unhealthy" />);
    expect(screen.getByRole("status").textContent).toMatch(/reconnecting/i);
  });

  it("shows the unavailable copy with a destructive tone", () => {
    render(<SidecarStatusBannerView status="unavailable" />);
    const banner = screen.getByRole("status");
    expect(banner.textContent).toMatch(/unavailable/i);
    expect(banner.className).toMatch(/destructive/);
  });

  it("marks the banner as a polite live region", () => {
    render(<SidecarStatusBannerView status="restarting" />);
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
  });
});
