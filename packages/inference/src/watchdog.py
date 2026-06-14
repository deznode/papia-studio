"""Parent-PID orphan guard (ADR-0027 Phase 2, spec 055 / FR-003, POSIX).

When the desktop shell that spawned this sidecar dies, the OS reparents the
sidecar to init (its ppid becomes ``1``). A daemon thread polls ``os.getppid()``
and hard-exits on reparent so no orphaned Python process lingers (covers the
shell-crash case `SIGTERM`-shutdown cannot).

Enabled **only** under a shell-managed launch — gated on ``PAPIA_SIDECAR_TOKEN``
being present — so a plain ``pnpm dev:inference`` / ``uv run`` dev server (no
token) is unaffected. POSIX only; Windows Job Objects are deferred.
"""

import os
import threading
import time

# How often the watchdog re-checks the parent PID.
_POLL_INTERVAL_S = 2.0


def parent_is_init() -> bool:
    """True once this process has been reparented to init (ppid == 1) — i.e. the
    spawning shell has died. Extracted for testability (``os._exit`` cannot be)."""
    return os.getppid() == 1


def _watch(poll_interval_s: float) -> None:
    while True:
        if parent_is_init():
            # Hard exit: skip atexit/finalizers — the parent is gone, just die.
            os._exit(0)
        time.sleep(poll_interval_s)


def start_orphan_watchdog(
    poll_interval_s: float = _POLL_INTERVAL_S,
) -> threading.Thread | None:
    """Start the orphan-guard daemon thread, or return ``None`` if not applicable.

    Returns ``None`` (no watchdog) when not on POSIX or when no
    ``PAPIA_SIDECAR_TOKEN`` is set (i.e. an unmanaged dev launch).
    """
    if os.name != "posix":
        return None
    if not os.environ.get("PAPIA_SIDECAR_TOKEN"):
        return None

    thread = threading.Thread(
        target=_watch,
        args=(poll_interval_s,),
        daemon=True,
        name="papia-orphan-watchdog",
    )
    thread.start()
    return thread
