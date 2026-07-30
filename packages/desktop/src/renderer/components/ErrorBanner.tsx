import { ReactElement } from "react";

interface ErrorBannerProps {
  error: string | null;
  onDismiss?: () => void;
}

export function ErrorBanner({
  error,
  onDismiss,
}: ErrorBannerProps): ReactElement | null {
  if (!error) return null;

  return (
    <div
      className="
        w-full max-w-xl
        bg-error/20
        border border-error
        text-error
        px-4 py-3
        rounded-lg
        flex items-center justify-between
        gap-3
        animate-[fadeIn_0.2s_ease-out]
      "
    >
      <div className="flex items-center gap-3">
        <svg
          className="w-5 h-5 flex-shrink-0"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
        </svg>
        <span className="text-sm">{error}</span>
      </div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="
            no-drag
            text-error
            hover:text-error/80
            transition-colors
            p-1
            rounded
            hover:bg-error/10
          "
          aria-label="Dismiss error"
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        </button>
      )}
    </div>
  );
}
