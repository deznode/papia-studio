import type { Metadata } from 'next';
import { SettingsPage } from '@/components/Settings/SettingsPage';

export const metadata: Metadata = {
  title: 'Settings | Skrebe',
  description: 'Configure your Skrebe preferences',
};

export default function Settings(): React.ReactNode {
  return <SettingsPage />;
}
