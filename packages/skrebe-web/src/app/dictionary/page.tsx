import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DictionaryPage } from '@/components/Dictionary/DictionaryPage';

export const metadata: Metadata = {
  title: 'Dictionary | Skrebe',
  description: 'Browse and correct ALUPEC dictionary entries',
};

export default function Dictionary(): React.ReactNode {
  return (
    <Suspense>
      <DictionaryPage />
    </Suspense>
  );
}
