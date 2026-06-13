"""Tests for the parent-PID orphan guard (src/watchdog.py)."""

import os

import src.watchdog as watchdog


class TestParentIsInit:
    """The reparent predicate that triggers the hard exit."""

    def test_true_when_reparented_to_init(self, monkeypatch):
        monkeypatch.setattr(os, "getppid", lambda: 1)
        assert watchdog.parent_is_init() is True

    def test_false_under_a_live_parent(self, monkeypatch):
        monkeypatch.setattr(os, "getppid", lambda: 4242)
        assert watchdog.parent_is_init() is False


class TestStartGating:
    """The watchdog only starts under a shell-managed POSIX launch."""

    def test_no_watchdog_without_token(self, monkeypatch):
        monkeypatch.delenv("PAPIA_SIDECAR_TOKEN", raising=False)
        assert watchdog.start_orphan_watchdog() is None

    def test_no_watchdog_on_non_posix(self, monkeypatch):
        monkeypatch.setenv("PAPIA_SIDECAR_TOKEN", "x")
        monkeypatch.setattr(os, "name", "nt")
        assert watchdog.start_orphan_watchdog() is None

    def test_starts_as_daemon_with_token_on_posix(self, monkeypatch):
        monkeypatch.setenv("PAPIA_SIDECAR_TOKEN", "x")
        monkeypatch.setattr(os, "name", "posix")
        # Guard against the (unlikely) case that the test runner's ppid is 1,
        # which would make the watchdog hard-exit the test process.
        monkeypatch.setattr(os, "getppid", lambda: 9999)
        # A long poll so the thread sleeps immediately instead of busy-looping.
        thread = watchdog.start_orphan_watchdog(poll_interval_s=3600)
        assert thread is not None
        assert thread.daemon is True
        assert thread.is_alive()
