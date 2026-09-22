"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ScopePillToggle } from "@/components/ui/ScopePillToggle";

type GlossaryScope = "global" | "bundle";

interface ImportScopeDialogProps {
  onConfirm: (scope: GlossaryScope) => void;
  onCancel: () => void;
}

/**
 * ImportScopeDialog — scope picker shown before glossary CSV/JSON import.
 * Adopts the shared `<ScopePillToggle>` primitive (Spec 052 W2/T-11).
 */
export function ImportScopeDialog({
  onConfirm,
  onCancel,
}: ImportScopeDialogProps) {
  const t = useTranslations("importScope");
  const tCommon = useTranslations("common");
  // Scope labels are the same two the Wave 2b glossary composer already owns.
  const tScope = useTranslations("glossaryEntry.scope");
  const [scope, setScope] = useState<GlossaryScope>("global");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onCancel}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("ariaLabel")}
        className="relative w-96 max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl"
      >
        <h3 className="text-sm font-bold text-foreground">{t("title")}</h3>
        <p className="mt-2 text-[12px] text-foreground-muted">
          {t("question")}
        </p>

        <div className="mt-3">
          <ScopePillToggle<GlossaryScope>
            value={scope}
            onChange={setScope}
            ariaLabel={t("scopeLabel")}
            options={[
              {
                value: "global",
                label: tScope("global"),
                icon: (
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                ),
              },
              {
                value: "bundle",
                label: tScope("bundle"),
                icon: (
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                ),
              },
            ]}
          />
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
          >
            {tCommon("cancel")}
          </button>
          <button
            onClick={() => onConfirm(scope)}
            className="rounded-md bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
          >
            {t("chooseFile")}
          </button>
        </div>
      </div>
    </div>
  );
}
