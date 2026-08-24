import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { SettingsProvider } from "@/context/SettingsContext";
import { StorageModeProvider } from "@/components/storage/StorageModeProvider";
import { SonnerToaster } from "@/components/ui/SonnerToaster";
import { DemoSeedLoader } from "@/components/DemoSeedLoader";
import { PanuDiTerra } from "@/components/PanuDiTerra";
import { FlagBarFooter } from "@/components/FlagBar";
import {
  APP_CLIENT_NAMESPACES,
  pickNamespaces,
} from "@/i18n/client-namespaces";

/**
 * The app tree's catalog boundary (spec 070 T-01).
 *
 * The mirror image of the marketing tree: the editor surface is overwhelmingly
 * client-rendered — 458 of its 649 user-facing strings live in `"use client"`
 * files — so as waves 2a-2c extract copy, `APP_NAMESPACES` is where it lands.
 * Keeping that set here rather than in `[locale]/layout.tsx` is what stops the
 * marketing surface from paying for a catalog it never renders.
 *
 * The provider wraps the context providers rather than sitting inside them, so
 * every client component beneath `SettingsProvider` / `StorageModeProvider` —
 * which is all of them — can resolve translations.
 *
 * `APP_CLIENT_NAMESPACES` is a **union** with the shared set, not just
 * `APP_NAMESPACES`: `use-intl`'s provider replaces messages rather than merging
 * with the parent's, so anything shared must be re-supplied here or it vanishes
 * from this subtree. `LocaleSwitcher` in `AppHeader`/`Sidebar` is the immediate
 * casualty when that is forgotten.
 */
export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const messages = await getMessages();

  return (
    <NextIntlClientProvider
      messages={pickNamespaces(messages, APP_CLIENT_NAMESPACES)}
    >
      <PanuDiTerra />
      <FlagBarFooter />
      <SettingsProvider>
        <StorageModeProvider>{children}</StorageModeProvider>
      </SettingsProvider>
      <SonnerToaster />
      <DemoSeedLoader />
    </NextIntlClientProvider>
  );
}
