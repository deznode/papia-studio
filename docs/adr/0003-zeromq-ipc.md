# ADR-0003: ZeroMQ for Electron-Python IPC

## Status

Accepted

## Context

The Papia ASR desktop app has an Electron frontend that needs to communicate with a Python inference server for speech recognition. The Python server runs Whisper models and must handle audio data efficiently.

Options considered:

1. **HTTP/REST** (Python Flask/FastAPI server)
2. **gRPC** (protobuf-based RPC)
3. **ZeroMQ** (lightweight message queue)
4. **Unix domain sockets** (raw socket communication)
5. **Child process stdio** (stdin/stdout pipes)

## Decision

Use **ZeroMQ** with a request-reply (REQ-REP) pattern over TCP port 5555.

Architecture:

```
Electron Main Process
    │
    ├──[spawn]──> Python Inference Server (sidecar)
    │                    │
    └──[ZeroMQ REQ]──────┴──[ZeroMQ REP]
```

## Consequences

### Positive

- Language-agnostic: works well with both TypeScript (zeromq.js) and Python (pyzmq)
- Low latency for local communication
- Simple request-reply pattern fits transcription workflow
- No HTTP overhead (headers, connection pooling)
- Handles binary audio data efficiently

### Negative

- Another dependency in both ecosystems
- ZeroMQ has a learning curve for message patterns
- Debugging requires ZeroMQ-aware tools

### Neutral

- Uses TCP (localhost:5555) rather than Unix sockets for cross-platform compatibility
- Electron main process owns the ZeroMQ client; renderer uses Electron IPC
