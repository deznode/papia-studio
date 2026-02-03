'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { BackendToggle } from '@/components/papia/BackendToggle';
import { RecordingInterface } from '@/components/papia/RecordingInterface';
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
            {/* Papia ASR icon from Stitch */}
            <svg
              className="w-5 h-5 text-primary"
              fill="none"
              viewBox="0 0 48 48"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M42.4379 44C42.4379 44 36.0744 33.9038 41.1692 24C46.8624 12.9336 42.2078 4 42.2078 4L7.01134 4C7.01134 4 11.6577 12.932 5.96912 23.9969C0.876273 33.9029 7.27094 44 7.27094 44L42.4379 44Z"
                fill="currentColor"
              />
            </svg>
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
