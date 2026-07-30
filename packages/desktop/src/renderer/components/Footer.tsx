import { ReactElement } from "react";

export function Footer(): ReactElement {
  return (
    <footer className="text-center py-4 text-text-footer text-sm">
      <div className="flex items-center justify-center gap-6">
        <span className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-500"></span>
          mlx-whisper running locally
        </span>
        <span>Brava Dialect Model v1.2</span>
        <span>Apple Silicon Optimized</span>
      </div>
    </footer>
  );
}
