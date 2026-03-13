'use client';

import { useState, useRef, useCallback, useEffect, type ReactNode } from 'react';
import { Check } from 'lucide-react';

import { PageHeader } from '@/components/PageHeader';
import { UserMenu } from '@/components/UserMenu';
import { AIProviderSection } from './AIProviderSection';
import { AppearanceSection } from './AppearanceSection';
import { EditorSection } from './EditorSection';
import { QualitySection } from './QualitySection';

export function SettingsPage(): ReactNode {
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
      <PageHeader
        title="Settings"
        maxWidth="max-w-2xl"
        actions={
          <>
            <div
              className={`flex items-center gap-1.5 text-sm text-success transition-opacity duration-200 ${
                showSaved ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <Check className="h-4 w-4" />
              <span>Saved</span>
            </div>
            <UserMenu isCollapsed={true} popoverDirection="down" />
          </>
        }
      />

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
