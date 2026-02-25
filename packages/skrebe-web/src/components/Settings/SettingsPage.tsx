'use client';

import { useState, useRef, useCallback, useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { UserMenu } from '@/components/UserMenu';
import { AIProviderSection } from './AIProviderSection';
import { AppearanceSection } from './AppearanceSection';
import { EditorSection } from './EditorSection';
import { QualitySection } from './QualitySection';

export function SettingsPage(): ReactNode {
  const router = useRouter();
  const [showSaved, setShowSaved] = useState(false);
  const savedTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleSettingChange = useCallback(() => {
    setShowSaved(true);

    if (savedTimeoutRef.current) {
      clearTimeout(savedTimeoutRef.current);
    }

    savedTimeoutRef.current = setTimeout(() => {
      setShowSaved(false);
    }, 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (savedTimeoutRef.current) {
        clearTimeout(savedTimeoutRef.current);
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.back()}
              aria-label="Go back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-lg font-semibold">Settings</h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Saved indicator */}
            <div
              className={`flex items-center gap-1.5 text-sm text-success transition-opacity duration-200 ${
                showSaved ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <Check className="h-4 w-4" />
              <span>Saved</span>
            </div>
            <UserMenu isCollapsed={true} popoverDirection="down" />
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-2xl px-6 py-8">
        <div className="space-y-8">
          <AppearanceSection onSettingChange={handleSettingChange} />
          <EditorSection onSettingChange={handleSettingChange} />
          <QualitySection onSettingChange={handleSettingChange} />
          <AIProviderSection onSettingChange={handleSettingChange} />
        </div>
      </main>
    </div>
  );
}
