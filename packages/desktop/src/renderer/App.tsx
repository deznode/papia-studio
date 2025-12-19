import React, { useState, useCallback } from 'react';

type TranscriptionState = 'idle' | 'recording' | 'transcribing';

export default function App(): React.ReactElement {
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
    <div className="app">
      <header className="header">
        <h1>Papia ASR</h1>
        <p>Cape Verdean Kriolu Speech Recognition</p>
      </header>

      <main className="main">
        <div className="controls">
          <button
            className={`record-button ${state}`}
            onClick={handleRecord}
            disabled={state === 'transcribing'}
          >
            {state === 'idle' && '🎤 Start Recording'}
            {state === 'recording' && '⏹ Stop Recording'}
            {state === 'transcribing' && '⏳ Transcribing...'}
          </button>
        </div>

        {error && <div className="error">{error}</div>}

        <div className="transcript">
          <h2>Transcript</h2>
          <div className="transcript-text">
            {transcript || 'Record audio to see transcription here.'}
          </div>
        </div>
      </main>

      <footer className="footer">
        <p>Brava dialect • mlx-whisper on Apple Silicon</p>
      </footer>
    </div>
  );
}
