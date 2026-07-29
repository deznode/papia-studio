import { ReactElement } from "react";

export function Header(): ReactElement {
  return (
    <header className="drag-region text-center pt-6 pb-4">
      <div className="flex justify-center mb-3">
        <div className="w-12 h-12 rounded-full border-2 border-primary/30 flex items-center justify-center">
          <svg
            className="w-6 h-6 text-primary"
            fill="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5z" />
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
          </svg>
        </div>
      </div>
      <h1 className="text-4xl font-bold text-primary tracking-wide mb-2">
        Papia ASR
      </h1>
      <p className="text-text-muted text-lg">
        Cape Verdean Kriolu Speech Recognition
      </p>
    </header>
  );
}
