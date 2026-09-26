/**
 * MarketplaceSection — Settings card for marketplace-related actions
 * (spec-043 T-20). T-21 and T-23 will extend this section with catalog-URL
 * and preset-priority controls; T-20 ships just the re-run onboarding row.
 */

"use client";

import { useCallback, useState, type ReactNode } from "react";
import { useRouter } from "@/i18n/navigation";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { settingsService } from "@/services/settingsService";
import { SettingsCard, SettingsRow } from "./SettingsCard";

export function MarketplaceSection(): ReactNode {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const handleReRun = useCallback(async (): Promise<void> => {
    setPending(true);
    try {
      // Clearing the flag re-opens the gate on `/marketplace`. We also push
      // the user directly to the onboarding route so the action has visible
      // effect even if they're already viewing Settings full-screen.
      await settingsService.setMarketplaceOnboardedAt(null);
      router.push("/marketplace/onboarding");
    } finally {
      setPending(false);
    }
  }, [router]);

  return (
    <SettingsCard title="Marketplace">
      <SettingsRow
        icon={Sparkles}
        label="Re-run marketplace onboarding"
        description="Show the first-run domain picker again to install featured presets."
      >
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void handleReRun();
          }}
          disabled={pending}
        >
          {pending ? "Opening…" : "Re-run"}
        </Button>
      </SettingsRow>
    </SettingsCard>
  );
}
