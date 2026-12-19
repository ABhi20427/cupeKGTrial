import os

from dotenv import load_dotenv


load_dotenv()


class Config:
    """Runtime configuration loaded from environment variables."""

    # The fallback is for local development only. Set FLASK_SECRET_KEY anywhere
    # sessions or other signed values need real protection.
    SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "dev-only-change-me")

    MONGO_URI = os.environ.get("MONGO_URI", "mongodb://localhost:27017/cupekg")
    NEO4J_URI = os.environ.get("NEO4J_URI", "bolt://localhost:7687")
    NEO4J_USER = os.environ.get("NEO4J_USER", "neo4j")
    NEO4J_PASSWORD = os.environ.get("NEO4J_PASSWORD")

    API_PREFIX = "/api"
