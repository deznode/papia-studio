import { SettingsProvider } from "@/context/SettingsContext";
import { StorageModeProvider } from "@/components/storage/StorageModeProvider";
import { SonnerToaster } from "@/components/ui/SonnerToaster";
import { DemoSeedLoader } from "@/components/DemoSeedLoader";
import { PanuDiTerra } from "@/components/PanuDiTerra";
import { FlagBarFooter } from "@/components/FlagBar";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <PanuDiTerra />
      <FlagBarFooter />
      <SettingsProvider>
        <StorageModeProvider>{children}</StorageModeProvider>
      </SettingsProvider>
      <SonnerToaster />
      <DemoSeedLoader />
    </>
  );
}
