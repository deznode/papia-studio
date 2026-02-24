'use client';

import { useState, useCallback, useEffect, type ReactNode } from 'react';
import { Key, Eye, EyeOff } from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SettingsCard, SettingsRow } from './SettingsCard';
import {
  getGeminiApiKey,
  setGeminiApiKey,
  removeGeminiApiKey,
} from '@/lib/api-key-store';

interface ApiKeySectionProps {
  onSettingChange: () => void;
}

export function ApiKeySection({ onSettingChange }: ApiKeySectionProps): ReactNode {
  const [key, setKey] = useState('');
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const storedKey = getGeminiApiKey();
    if (storedKey) {
      setKey(storedKey);
      setSavedKey(storedKey);
    }
  }, []);

  const saved = savedKey !== null;
  const isDirty = saved ? key !== savedKey : key.length > 0;

  const handleSave = useCallback(() => {
    const trimmed = key.trim();
    if (!trimmed) return;
    try {
      setGeminiApiKey(trimmed);
      setError(null);
      setKey(trimmed);
      setSavedKey(trimmed);
      onSettingChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid API key');
    }
  }, [key, onSettingChange]);

  const handleRemove = useCallback(() => {
    removeGeminiApiKey();
    setKey('');
    setSavedKey(null);
    setShowKey(false);
    onSettingChange();
  }, [onSettingChange]);

  return (
    <SettingsCard title="API Key">
      <SettingsRow
        icon={Key}
        label="Gemini API Key"
        description="Use your own key for unlimited translations"
      >
        <Badge variant={saved ? 'success' : 'secondary'}>
          {saved ? 'Active' : 'Not set'}
        </Badge>
      </SettingsRow>

      <div className="border-b border-border px-4 py-3 last:border-b-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Input
              type={showKey ? 'text' : 'password'}
              value={key}
              onChange={(e) => { setKey(e.target.value); setError(null); }}
              placeholder="AIza..."
              className="pr-9 font-mono text-xs"
              autoComplete="off"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground-faint hover:text-foreground-muted transition-colors"
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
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
          <p className="mt-1.5 text-[11px] text-destructive font-medium">{error}</p>
        )}

        <p className="mt-2 text-[11px] text-foreground-faint leading-relaxed">
          Your key is stored locally in this browser and used by the server to
          authenticate with Google. Only use on trusted devices.{' '}
          <a
            href="https://aistudio.google.com/apikey"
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
