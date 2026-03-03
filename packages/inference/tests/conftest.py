"""Shared fixtures for inference package tests."""

import pytest
from fastapi.testclient import TestClient

from src.http_server import app


@pytest.fixture
def client():
    """FastAPI TestClient for making requests without a live server."""
    return TestClient(app)
