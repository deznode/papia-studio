import type { CreateBundleInput } from "../storage/adapter";

const TITLE_MAX = 60;
const MIN_TRANSCRIPT_FOR_TITLE = 10;

/**
 * Build a {@link CreateBundleInput} from an ASR transcript.
 *
 * Produces a target-only (Kriolu) bundle with a sentence-style title derived
 * from the first ~60 chars of the transcript, falling back to
 * `Transcript HH:MM` for inputs too short to make a useful title (< 10 chars
 * after trim — typically accidental "sin"-style noise).
 *
 * `provenance: "asr"` is always set; the storage adapter writes it through
 * to `bundle.meta.source` for future audio-attach / re-transcribe features.
 */
export function buildTranscriptBundleInput(
  transcript: string,
  now: Date = new Date()
): CreateBundleInput {
  const trimmed = transcript.trim();
  const title =
    trimmed.length < MIN_TRANSCRIPT_FOR_TITLE
      ? `Transcript ${formatHHMM(now)}`
      : truncate(trimmed, TITLE_MAX);
  return { target: trimmed, title, provenance: "asr" };
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 1).trimEnd() + "…";
}

function formatHHMM(d: Date): string {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
