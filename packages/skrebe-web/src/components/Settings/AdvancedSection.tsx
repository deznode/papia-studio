"use client";

/**
 * AdvancedSection — Settings → Advanced (spec-043 T-21).
 *
 * Today this hosts a single power-user knob: the marketplace catalog URL.
 * Save validates the entered URL by calling `fetchIndex` (text-core T-03) and
 * catching the typed errors so we can render specific copy:
 *   - CatalogUnavailableError       → "Could not reach this URL"
 *   - CatalogSchemaVersionError     → "Unsupported schemaVersion"
 *   - CatalogParseError / Payload   → "Catalog payload is invalid"
 *
 * "Reset to default" restores `DEFAULT_CATALOG_URL` and persists it so the
 * stored value always round-trips through `settingsService.getCatalogUrl`.
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link as LinkIcon } from "lucide-react";

import {
  CatalogParseError,
  CatalogPayloadError,
  CatalogSchemaVersionError,
  CatalogUnavailableError,
  DEFAULT_CATALOG_URL,
  fetchIndex,
} from "@papia/text-core";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { settingsService } from "@/services/settingsService";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface AdvancedSectionProps {
  onSettingChange: () => void;
}

type SaveStatus =
  | { kind: "idle" }
  | { kind: "validating" }
  | { kind: "error"; message: string }
  | { kind: "saved" };

function describeError(err: unknown): string {
  if (err instanceof CatalogSchemaVersionError) {
    return `Unsupported catalog schemaVersion ${err.observed} (expected ${err.expected}). Update Skrebe or use a different catalog.`;
  }
  if (err instanceof CatalogUnavailableError) {
    return "Could not reach this URL. Check the address and your network connection.";
  }
  if (err instanceof CatalogPayloadError) {
    return "Catalog payload is invalid (wrong content type or too large).";
  }
  if (err instanceof CatalogParseError) {
    return "Catalog payload did not match the expected schema.";
  }
  if (err instanceof Error) return err.message;
  return "Catalog validation failed.";
}

export function AdvancedSection({
  onSettingChange,
}: AdvancedSectionProps): ReactNode {
  const [savedUrl, setSavedUrl] = useState<string>(DEFAULT_CATALOG_URL);
  const [draft, setDraft] = useState<string>(DEFAULT_CATALOG_URL);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<SaveStatus>({ kind: "idle" });
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await settingsService.getCatalogUrl();
      if (cancelled) return;
      setSavedUrl(stored);
      setDraft(stored);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const trimmed = draft.trim();
  const isDirty = loaded && trimmed !== savedUrl;
  const isCustom = loaded && savedUrl !== DEFAULT_CATALOG_URL;
  const isValidating = status.kind === "validating";

  const handleSave = useCallback(async () => {
    if (!trimmed) return;
    setStatus({ kind: "validating" });
    try {
      await fetchIndex(trimmed);
    } catch (err) {
      if (!mountedRef.current) return;
      setStatus({ kind: "error", message: describeError(err) });
      return;
    }
    try {
      await settingsService.setCatalogUrl(trimmed);
    } catch (err) {
      if (!mountedRef.current) return;
      setStatus({
        kind: "error",
        message:
          err instanceof Error ? err.message : "Failed to save catalog URL.",
      });
      return;
    }
    if (!mountedRef.current) return;
    setSavedUrl(trimmed);
    setStatus({ kind: "saved" });
    onSettingChange();
  }, [trimmed, onSettingChange]);

  const handleReset = useCallback(async () => {
    setStatus({ kind: "validating" });
    try {
      await settingsService.setCatalogUrl(DEFAULT_CATALOG_URL);
    } catch (err) {
      if (!mountedRef.current) return;
      setStatus({
        kind: "error",
        message:
          err instanceof Error ? err.message : "Failed to reset catalog URL.",
      });
      return;
    }
    if (!mountedRef.current) return;
    setSavedUrl(DEFAULT_CATALOG_URL);
    setDraft(DEFAULT_CATALOG_URL);
    setStatus({ kind: "saved" });
    onSettingChange();
  }, [onSettingChange]);

  return (
    <SettingsCard title="Advanced">
      <SettingsRow
        icon={LinkIcon}
        label="Catalog URL"
        description="Override the marketplace catalog index. Must respond with schemaVersion: 1."
      >
        {isCustom ? (
          <span className="rounded-full bg-warning/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-warning uppercase">
            Custom
          </span>
        ) : (
          <span className="text-[11px] text-foreground-faint">Default</span>
        )}
      </SettingsRow>

      <div className="border-b border-border px-4 py-3 last:border-b-0">
        <div className="flex items-center gap-2">
          <Input
            type="url"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (status.kind !== "idle") setStatus({ kind: "idle" });
            }}
            placeholder={DEFAULT_CATALOG_URL}
            className="flex-1 font-mono text-xs"
            autoComplete="off"
            spellCheck={false}
            aria-label="Catalog URL"
            disabled={!loaded || isValidating}
          />

          {isDirty && (
            <Button
              size="sm"
              onClick={() => void handleSave()}
              disabled={isValidating || trimmed.length === 0}
            >
              {isValidating ? "Validating…" : "Save"}
            </Button>
          )}
          {!isDirty && isCustom && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleReset()}
              disabled={isValidating}
            >
              Reset to default
            </Button>
          )}
        </div>

        {status.kind === "error" && (
          <p
            role="alert"
            className="mt-1.5 text-[11px] font-medium text-destructive"
          >
            {status.message}
          </p>
        )}
        {status.kind === "saved" && (
          <p className="mt-1.5 text-[11px] font-medium text-success">
            Catalog URL saved.
          </p>
        )}

        <p className="mt-2 text-[11px] leading-relaxed text-foreground-faint">
          Skrebe fetches preset metadata from this URL. The default points at{" "}
          <code className="font-mono">deznode/papia-presets</code>. Use a fork
          to pin a specific catalog snapshot or stage new presets before they
          land upstream.
        </p>
      </div>
    </SettingsCard>
  );
}
