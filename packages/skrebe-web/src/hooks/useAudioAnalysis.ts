import { useCallback, useEffect, useRef, useState } from "react";

interface UseAudioAnalysisResult {
  /** Frequency data as normalized values (0-1) for each bar */
  frequencyData: number[];
  /** Whether analysis is active */
  isAnalyzing: boolean;
  /** Start analyzing an audio stream */
  startAnalysis: (stream: MediaStream) => void;
  /** Stop analysis and cleanup */
  stopAnalysis: () => void;
}

interface UseAudioAnalysisOptions {
  /** Number of frequency bars to display */
  barCount?: number;
  /** How often to update frequency data (ms) */
  updateInterval?: number;
}

/**
 * Hook for analyzing audio frequency data using Web Audio API.
 *
 * Usage:
 * ```tsx
 * const { frequencyData, startAnalysis, stopAnalysis } = useAudioAnalysis({ barCount: 16 });
 *
 * // When recording starts:
 * startAnalysis(stream);
 *
 * // When recording stops:
 * stopAnalysis();
 *
 * // Render bars:
 * {frequencyData.map((value, i) => (
 *   <div key={i} style={{ height: `${value * 100}%` }} />
 * ))}
 * ```
 */
export function useAudioAnalysis({
  barCount = 16,
  updateInterval = 50,
}: UseAudioAnalysisOptions = {}): UseAudioAnalysisResult {
  const [frequencyData, setFrequencyData] = useState<number[]>(() =>
    Array(barCount).fill(0)
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const stopAnalysis = useCallback(() => {
    // Cancel animation frame
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    // Clear interval
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // Disconnect source
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }

    // Close audio context
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(console.error);
      audioContextRef.current = null;
    }

    analyserRef.current = null;
    setIsAnalyzing(false);
    setFrequencyData(Array(barCount).fill(0));
  }, [barCount]);

  const startAnalysis = useCallback(
    (stream: MediaStream) => {
      // Stop any existing analysis
      stopAnalysis();

      try {
        // Create audio context
        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;

        // Create analyser node
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256; // Gives us 128 frequency bins
        analyser.smoothingTimeConstant = 0.8;
        analyserRef.current = analyser;

        // Connect stream to analyser
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        sourceRef.current = source;

        // Create data array for frequency data
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        // Update function
        const update = () => {
          if (!analyserRef.current) return;

          analyserRef.current.getByteFrequencyData(dataArray);

          // Sample frequency bins to get barCount values
          const step = Math.floor(dataArray.length / barCount);
          const bars: number[] = [];

          for (let i = 0; i < barCount; i++) {
            // Average a range of frequency bins for each bar
            const startIndex = i * step;
            const endIndex = startIndex + step;
            let sum = 0;

            for (let j = startIndex; j < endIndex; j++) {
              sum += dataArray[j]!;
            }

            // Normalize to 0-1 range
            const avg = sum / step;
            bars.push(avg / 255);
          }

          setFrequencyData(bars);
        };

        // Start update loop with interval (more efficient than RAF for this use case)
        intervalRef.current = setInterval(update, updateInterval);
        setIsAnalyzing(true);
      } catch (err) {
        console.error("Failed to start audio analysis:", err);
        stopAnalysis();
      }
    },
    [barCount, updateInterval, stopAnalysis]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAnalysis();
    };
  }, [stopAnalysis]);

  return {
    frequencyData,
    isAnalyzing,
    startAnalysis,
    stopAnalysis,
  };
}
