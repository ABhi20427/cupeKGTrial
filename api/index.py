"""Vercel entry point: serves the existing Flask backend as a Python function under /api."""
import os
import sys

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'cupe-kg-backend'))
sys.path.insert(0, BACKEND)

from app_backend import app  # noqa: E402,F401  (Vercel serves this WSGI app)
