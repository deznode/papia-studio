import { useState, useCallback, ReactElement } from 'react';
import {
  Header,
  Footer,
  RecordButton,
  TranscriptPanel,
  WaveformPlaceholder,
  ErrorBanner,
} from './components';

type TranscriptionState = 'idle' | 'recording' | 'transcribing';

export default function App(): ReactElement {
  const [state, setState] = useState<TranscriptionState>('idle');
  const [transcript, setTranscript] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const handleRecord = useCallback(() => {
    if (state === 'idle') {
      setState('recording');
      setError(null);
      // TODO: Start audio recording
    } else if (state === 'recording') {
      setState('transcribing');
      // TODO: Stop recording and send to Python backend
      setTimeout(() => {
        setTranscript('Kriolu transcription will appear here...');
        setState('idle');
      }, 1000);
    }
  }, [state]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 flex flex-col items-center gap-8 px-8 py-4">
        <RecordButton
          state={state}
          onClick={handleRecord}
          disabled={state === 'transcribing'}
        />

        <WaveformPlaceholder
          isRecording={state === 'recording'}
          isActive={state !== 'idle'}
        />

        <ErrorBanner error={error} onDismiss={() => setError(null)} />

        <TranscriptPanel transcript={transcript} />
      </main>

      <Footer />
    </div>
  );
}
