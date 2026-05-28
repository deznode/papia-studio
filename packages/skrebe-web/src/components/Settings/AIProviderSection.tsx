"use client";

import { useState, useCallback, type ReactNode, type ChangeEvent } from "react";
import { Key, Eye, EyeOff, Cpu } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SettingsCard, SettingsRow } from "./SettingsCard";
import { useSettings } from "@/context/SettingsContext";
import type { AIProvider } from "@/lib/ai-providers";
import { PROVIDER_CONFIGS } from "@/lib/ai-providers";
import { getApiKey, setApiKey, removeApiKey } from "@/lib/api-key-store";

interface AIProviderSectionProps {
  onSettingChange: () => void;
}

const PROVIDERS = (
  Object.entries(PROVIDER_CONFIGS) as [
    AIProvider,
    (typeof PROVIDER_CONFIGS)[AIProvider],
  ][]
).map(([value, config]) => ({ value, label: config.name }));

function getStatusBadge(provider: AIProvider, hasSavedKey: boolean): ReactNode {
  if (hasSavedKey) {
    return <Badge variant="success">Active</Badge>;
  }
  if (PROVIDER_CONFIGS[provider].hasServerKey) {
    return <Badge variant="warning">Demo</Badge>;
  }
  return <Badge variant="secondary">Required</Badge>;
}

export function AIProviderSection({
  onSettingChange,
}: AIProviderSectionProps): ReactNode {
  const { settings, setAIProvider, setAIModel } = useSettings();
  const config = PROVIDER_CONFIGS[settings.aiProvider];

  const [key, setKey] = useState("");
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Sentinel `null` so the first client render seeds from localStorage;
  // SSR renders pass through since `getApiKey` is SSR-safe (returns null).
  const [lastProvider, setLastProvider] = useState<AIProvider | null>(null);

  // Load stored key when provider changes — compute-during-render per
  // React 19 idiom (replaces a `setState in effect` prop-sync).
  if (lastProvider !== settings.aiProvider) {
    setLastProvider(settings.aiProvider);
    const storedKey = getApiKey(settings.aiProvider);
    setKey(storedKey ?? "");
    setSavedKey(storedKey);
    setShowKey(false);
    setError(null);
  }

  const saved = savedKey !== null;
  const isDirty = saved ? key !== savedKey : key.length > 0;

  const handleProviderChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      setAIProvider(e.target.value as AIProvider);
      onSettingChange();
    },
    [setAIProvider, onSettingChange]
  );

  const handleModelChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      setAIModel(e.target.value);
      onSettingChange();
    },
    [setAIModel, onSettingChange]
  );

  const handleSave = useCallback(() => {
    const trimmed = key.trim();
    if (!trimmed) return;
    try {
      setApiKey(settings.aiProvider, trimmed);
      setError(null);
      setKey(trimmed);
      setSavedKey(trimmed);
      onSettingChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid API key");
    }
  }, [key, settings.aiProvider, onSettingChange]);

  const handleRemove = useCallback(() => {
    removeApiKey(settings.aiProvider);
    setKey("");
    setSavedKey(null);
    setShowKey(false);
    onSettingChange();
  }, [settings.aiProvider, onSettingChange]);

  return (
    <SettingsCard title="AI Provider">
      <SettingsRow
        icon={Cpu}
        label="Provider"
        description="Choose your AI provider for translations"
      >
        <select
          value={settings.aiProvider}
          onChange={handleProviderChange}
          className="h-8 rounded-md border border-border bg-background px-2.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
        >
          {PROVIDERS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </SettingsRow>

      <SettingsRow
        label="Model"
        description={
          config.hasServerKey && !saved
            ? "Add your own API key to change models"
            : "AI model used for translations"
        }
      >
        <select
          value={settings.aiModel}
          onChange={handleModelChange}
          disabled={config.hasServerKey && !saved}
          className="h-8 rounded-md border border-border bg-background px-2.5 text-sm focus:ring-2 focus:ring-ring focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          {config.models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </SettingsRow>

      <SettingsRow
        icon={Key}
        label="API Key"
        description={
          config.hasServerKey
            ? "Use your own key for unlimited translations"
            : "API key required for this provider"
        }
      >
        {getStatusBadge(settings.aiProvider, savedKey !== null)}
      </SettingsRow>

      <div className="border-b border-border px-4 py-3 last:border-b-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Input
              type={showKey ? "text" : "password"}
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                setError(null);
              }}
              placeholder={config.keyPlaceholder}
              className="pr-9 font-mono text-xs"
              autoComplete="off"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-foreground-faint transition-colors hover:text-foreground-muted"
              aria-label={showKey ? "Hide API key" : "Show API key"}
            >
              {showKey ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {isDirty && (
            <Button size="sm" onClick={handleSave}>
              Save
            </Button>
          )}
          {saved && !isDirty && (
            <Button size="sm" variant="ghost" onClick={handleRemove}>
              Remove
            </Button>
          )}
        </div>

        {error && (
          <p className="mt-1.5 text-[11px] font-medium text-destructive">
            {error}
          </p>
        )}

        <p className="mt-2 text-[11px] leading-relaxed text-foreground-faint">
          Your key is stored locally in this browser and used by the server to
          authenticate with {config.name}. Only use on trusted devices.{" "}
          <a
            href={config.keyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            Get a key
          </a>
        </p>
      </div>
    </SettingsCard>
  );
}
