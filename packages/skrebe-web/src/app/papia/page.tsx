'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { BackendToggle } from '@/components/papia/BackendToggle';
import { RecordingInterface } from '@/components/papia/RecordingInterface';

export default function PapiaPage() {
  return (
    <div className="min-h-screen bg-[#fafafa]">
      {/* Header */}
      <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-background">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 p-1.5 hover:bg-background-tertiary rounded-md text-foreground-muted hover:text-foreground transition-colors"
            title="Volta pa Skrebe"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-xs font-medium hidden sm:inline">Volta</span>
          </Link>
          <div className="h-4 w-px bg-border" />
          <h1 className="text-sm font-bold text-foreground">Papia ASR</h1>
        </div>

        {/* Backend toggle */}
        <BackendToggle />
      </header>

      {/* Main content */}
      <main className="flex flex-col items-center">
        <div className="w-full max-w-[600px] mx-auto">
          <RecordingInterface />
        </div>
      </main>
    </div>
  );
}
