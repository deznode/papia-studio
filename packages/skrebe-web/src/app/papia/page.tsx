'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { BackendToggle } from '@/components/papia/BackendToggle';
import { RecordingInterface } from '@/components/papia/RecordingInterface';
import { PapiaIcon } from '@/components/icons/PapiaIcon';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function PapiaPage() {
  return (
    <div className="min-h-screen bg-background-secondary">
      {/* Header - matches editor header style */}
      <header className="h-14 border-b border-border flex items-center justify-between px-4 bg-background shrink-0 select-none">
        {/* Left section: Back + Branding */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 p-1.5 hover:bg-background-tertiary rounded-md text-foreground-muted hover:text-foreground transition-colors"
            title="Back to Skrebe"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-xs font-medium hidden sm:inline">Back</span>
          </Link>
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-2">
            <PapiaIcon className="w-5 h-5" />
            <h1 className="text-sm font-bold text-foreground">Papia ASR</h1>
          </div>
        </div>

        {/* Right section: Theme toggle + Backend toggle */}
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <BackendToggle />
        </div>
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
