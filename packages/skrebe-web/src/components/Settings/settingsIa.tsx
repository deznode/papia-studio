"use client";

import type { ComponentType, ReactNode } from "react";
import {
  Palette,
  PenLine,
  Sparkles,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
import { useTheme } from "@/context/ThemeContext";
import { BRAND_OPTIONS } from "@/lib/settings/types";
import { PROVIDER_CONFIGS } from "@/lib/ai-providers";

import { AppearanceSection } from "./AppearanceSection";
import { AppearanceDisplaySection } from "./AppearanceDisplaySection";
import { EditorSection } from "./EditorSection";
import { QualitySection } from "./QualitySection";
import { DictionarySection } from "./DictionarySection";
import { AIProviderSection } from "./AIProviderSection";
import { TranslationMemorySection } from "./TranslationMemorySection";
import { SpeechSection } from "./SpeechSection";
import { MarketplaceSection } from "./MarketplaceSection";
import { LintingSection } from "./LintingSection";
import { AdvancedSection } from "./AdvancedSection";
import { PresetPriorityList } from "@/components/Marketplace/PresetPriorityList";

export type SettingsCategoryId =
  | "appearance"
  | "editor"
  | "translation"
  | "advanced";

interface GroupProps {
  onSettingChange: () => void;
}

/** A group renderer. Most take `{ onSettingChange }`; some take no props. */
type GroupComponent =
  | ComponentType<GroupProps>
  | ComponentType<Record<string, never>>;

export interface SettingsCategory {
  id: SettingsCategoryId;
  label: string;
  /** Right-pane description (desktop) + drill-in sub (mobile). */
  description: string;
  icon: LucideIcon;
  /** Mobile icon-tile tint (inline style values; track theme via oklch-from). */
  tileTint: { background: string; color: string };
  badge?: "Demo";
  groups: GroupComponent[];
}

export const SETTINGS_CATEGORIES: readonly SettingsCategory[] = [
  {
    id: "appearance",
    label: "Appearance",
    description: "Theme and display preferences for the interface.",
    icon: Palette,
    tileTint: {
      background: "oklch(from var(--primary) l c h / 0.12)",
      color: "var(--primary)",
    },
    groups: [AppearanceSection, AppearanceDisplaySection],
  },
  {
    id: "editor",
    label: "Editor & quality",
    description: "Editing defaults, quality checks, and the dictionary.",
    icon: PenLine,
    tileTint: {
      background: "oklch(from var(--success) l c h / 0.13)",
      color: "var(--success)",
    },
    groups: [EditorSection, QualitySection, DictionarySection],
  },
  {
    id: "translation",
    label: "Translation & AI",
    description: "Provider, translation memory, speech, and marketplace.",
    icon: Sparkles,
    tileTint: {
      background: "oklch(from var(--warning) l c h / 0.16)",
      color: "oklch(from var(--warning) calc(l - 0.18) c h)",
    },
    badge: "Demo",
    groups: [
      AIProviderSection,
      TranslationMemorySection,
      SpeechSection,
      MarketplaceSection,
    ],
  },
  {
    id: "advanced",
    label: "Advanced",
    description: "Power-user controls. Most people never need to change these.",
    icon: SlidersHorizontal,
    tileTint: {
      background: "var(--background-tertiary)",
      color: "var(--foreground-muted)",
    },
    groups: [LintingSection, PresetPriorityList, AdvancedSection],
  },
] as const;

/** Render one category's groups, passing `onSettingChange` to those that accept it. */
export function renderCategoryGroups(
  category: SettingsCategory,
  onSettingChange: () => void
): ReactNode {
  return category.groups.map((Group, i) => {
    const Comp = Group as ComponentType<GroupProps>;
    return (
      <Comp key={`${category.id}-${i}`} onSettingChange={onSettingChange} />
    );
  });
}

export const mobileGroups = [
  {
    title: "General",
    categoryIds: ["appearance", "editor"] as SettingsCategoryId[],
  },
  {
    title: "Power",
    categoryIds: ["translation", "advanced"] as SettingsCategoryId[],
  },
] as const;

export function categoryById(id: SettingsCategoryId): SettingsCategory {
  const found = SETTINGS_CATEGORIES.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown settings category: ${id}`);
  return found;
}

/** Live "current value" subtitles for the mobile Home category rows. */
export function useCategorySubtitles(): Record<SettingsCategoryId, string> {
  const { settings } = useSettings();
  const { theme, brandTheme } = useTheme();

  const brandLabel =
    BRAND_OPTIONS.find((o) => o.value === brandTheme)?.label ?? "Classic";
  const dialectLabel =
    settings.defaultDialect === "barlavento" ? "Barlavento" : "Sotavento";
  const providerName = PROVIDER_CONFIGS[settings.aiProvider]?.name ?? "—";

  return {
    appearance: `${theme === "dark" ? "Dark" : "Light"} · ${brandLabel}`,
    editor: `${dialectLabel} · ALUPEC ${settings.alupecEnabled ? "on" : "off"}`,
    translation: providerName,
    advanced: `Spec-strict ${settings.strictSpec ? "on" : "off"}`,
  };
}
