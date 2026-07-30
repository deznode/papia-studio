import { ReactElement, useRef } from "react";

interface WaveformPlaceholderProps {
  isRecording: boolean;
  isActive: boolean;
}

export function WaveformPlaceholder({
  isRecording,
  isActive,
}: WaveformPlaceholderProps): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);

  const barCount = 40;
  const bars = Array.from({ length: barCount }, (_, i) => {
    const centerDistance = Math.abs(i - barCount / 2) / (barCount / 2);
    const baseHeight = 0.3 + (1 - centerDistance) * 0.7;
    return baseHeight;
  });

  return (
    <div className="w-full max-w-xl px-4">
      <div
        ref={containerRef}
        className="
          w-full h-24
          bg-glass
          backdrop-blur-sm
          border border-glass-border
          rounded-2xl
          flex items-center
          px-4
          gap-0.5
        "
      >
        <span className="text-text-muted text-xs mr-3 font-mono">0:00</span>
        <div className="flex-1 flex items-center justify-center gap-0.5 h-full py-4">
          {bars.map((height, i) => (
            <div
              key={i}
              className={`
                w-1 rounded-full
                transition-all duration-150
                ${
                  isRecording
                    ? "bg-recording"
                    : isActive
                      ? "bg-primary/60"
                      : "bg-text-muted/30"
                }
              `}
              style={{
                height: `${height * 100}%`,
                opacity: isRecording
                  ? 0.8 + Math.random() * 0.2
                  : isActive
                    ? 0.6
                    : 0.3,
              }}
            />
          ))}
        </div>
        <span className="text-text-muted text-xs ml-3 font-mono">--:--</span>
      </div>
    </div>
  );
}
