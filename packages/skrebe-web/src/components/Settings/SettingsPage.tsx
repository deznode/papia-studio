"use client";

import { useCallback, type ReactNode } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { AppHeader } from "@/components/AppHeader";
import { useIsMobile } from "@/hooks/useIsMobile";
import { SettingsDesktop } from "./SettingsDesktop";
import { SettingsMobile } from "./SettingsMobile";

export function SettingsPage(): ReactNode {
  const isMobile = useIsMobile(960);

  // Single feedback model (audit I3): the header carries a constant calm
  // "All changes saved" status; every mutation additionally fires a transient
  // toast that auto-dismisses (~2s, sonner default).
  const handleSettingChange = useCallback(() => {
    toast.success("Saved", { duration: 2000 });
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        actions={
          <div className="flex items-center gap-1.5 text-sm text-success">
            <Check className="h-4 w-4" />
            <span className="hidden sm:inline">All changes saved</span>
          </div>
        }
      />
      {isMobile ? (
        <SettingsMobile onSettingChange={handleSettingChange} />
      ) : (
        <SettingsDesktop onSettingChange={handleSettingChange} />
      )}
    </div>
  );
}
