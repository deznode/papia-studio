"use client";

import {
  useState,
  useRef,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import { Check } from "lucide-react";

import { AppHeader } from "@/components/AppHeader";
import { PresetPriorityList } from "@/components/Marketplace/PresetPriorityList";
import { AdvancedSection } from "./AdvancedSection";
import { AIProviderSection } from "./AIProviderSection";
import { AppearanceSection } from "./AppearanceSection";
import { DictionarySection } from "./DictionarySection";
import { EditorSection } from "./EditorSection";
import { MarketplaceSection } from "./MarketplaceSection";
import { QualitySection } from "./QualitySection";
import { SpeechSection } from "./SpeechSection";
import { TranslationMemorySection } from "./TranslationMemorySection";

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
      <AppHeader
        title="Settings"
        actions={
          <div
            className={`flex items-center gap-1.5 text-sm text-success transition-opacity duration-200 ${
              showSaved ? "opacity-100" : "opacity-0"
            }`}
          >
            <Check className="h-4 w-4" />
            <span>Saved</span>
          </div>
        }
      />

      {/* Content */}
      <main className="mx-auto max-w-2xl px-6 py-8">
        <div className="space-y-8">
          <AppearanceSection onSettingChange={handleSettingChange} />
          <EditorSection onSettingChange={handleSettingChange} />
          <QualitySection onSettingChange={handleSettingChange} />
          <DictionarySection />
          <TranslationMemorySection onSettingChange={handleSettingChange} />
          <SpeechSection onSettingChange={handleSettingChange} />
          <AIProviderSection onSettingChange={handleSettingChange} />
          <MarketplaceSection />
          <PresetPriorityList />
          <AdvancedSection onSettingChange={handleSettingChange} />
        </div>
      </main>
    </div>
  );
}
