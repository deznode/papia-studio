"""ZeroMQ server for Electron IPC communication.

DEPRECATED: This server is legacy, kept for potential Electron desktop revival.
For the active web-first architecture (ADR-0007), use http_server.py instead:

    uv run python -m src.http_server
"""

import logging
import sys
from pathlib import Path

import zmq

from .transcriber import transcribe

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


def create_server(port: int = 5555) -> None:
    """Start the ZeroMQ REP server.

    Args:
        port: Port to bind to (default 5555)
    """
    context = zmq.Context()
    socket = context.socket(zmq.REP)
    socket.bind(f"tcp://127.0.0.1:{port}")

    logger.info(f"Inference server started on port {port}")

    while True:
        try:
            message = socket.recv_json()
            logger.info(f"Received request: {message.get('action')}")

            response = handle_request(message)
            socket.send_json(response)

        except KeyboardInterrupt:
            logger.info("Shutting down server...")
            break
        except Exception as e:
            logger.exception(f"Error handling request: {e}")
            socket.send_json({"error": str(e)})

    socket.close()
    context.term()


def handle_request(message: dict) -> dict:
    """Handle incoming requests from Electron.

    Args:
        message: JSON message with 'action' and optional 'data' keys

    Returns:
        Response dictionary
    """
    action = message.get("action")

    if action == "ping":
        return {"status": "ok", "message": "pong"}

    elif action == "transcribe":
        audio_path = message.get("audio_path")
        if not audio_path:
            return {"error": "audio_path is required"}

        if not Path(audio_path).exists():
            return {"error": f"File not found: {audio_path}"}

        model = message.get("model", "mlx-community/whisper-large-v3-mlx")
        language = message.get("language", "pt")

        result = transcribe(audio_path, model=model, language=language)
        return {"status": "ok", "result": result}

    elif action == "shutdown":
        logger.info("Shutdown requested")
        sys.exit(0)

    else:
        return {"error": f"Unknown action: {action}"}


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Papia ASR Inference Server")
    parser.add_argument("--port", type=int, default=5555, help="Port to bind to")
    args = parser.parse_args()

    create_server(port=args.port)
