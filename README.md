# CuPe-KG

CuPe-KG is a college project that explores Indian cultural-tourism data through an interactive map, themed routes, historical timelines, multilingual content, and a Python API. The repository combines a React and Leaflet frontend with a Flask backend and optional Neo4j and MongoDB integrations.

![CuPe-KG map interface](docs/demo.png)

## What the project demonstrates

- Map-based exploration of cultural and historical locations
- Location details, timelines, nearby-place discovery, and themed routes
- Preference-based route scoring and ordering
- Search, chatbot-style queries, and cultural-context endpoints
- Translated interface content for multiple Indian languages
- React frontend communication with a Flask REST API

The application includes local placeholder data so its main interface can be explored without a hosted database. Database-backed behavior depends on the services configured by the developer.

## Technology

- Frontend: React, React Leaflet, i18next, CSS
- Backend: Python, Flask, Flask-CORS
- Data options: Neo4j, MongoDB, local JSON and Python datasets
- Analysis experiments: scikit-learn, sentence-transformers, TextBlob

## Repository layout

```text
cupeKGTrial/
|-- cupe-kg-frontend/     # React map interface
|   |-- public/
|   `-- src/
|-- cupe-kg-backend/      # Flask API, models, and services
|-- docs/                 # Portfolio screenshot
|-- .env.example          # Configuration template
`-- requirements.txt
```

Generated dependencies and build output are intentionally excluded. Install them locally using the lockfile.

## Run locally

### Backend

```powershell
git clone https://github.com/ABhi20427/cupeKGTrial.git
cd cupeKGTrial
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python cupe-kg-backend/app_backend.py
```

The API runs at `http://localhost:5000`; `GET /api/health` provides a basic health check.

### Frontend

In a second terminal:

```powershell
cd cupe-kg-frontend
npm ci
npm start
```

Open `http://localhost:3000`.

## Configuration

`.env.example` documents the supported local variables. Do not commit `.env` or real database credentials. The included defaults are suitable only for local development.

## Verification

```powershell
python -m compileall -q cupe-kg-backend
cd cupe-kg-frontend
npm ci
npm run build
```

## Current limitations

- This is a learning project, not a deployed tourism platform.
- Some analysis modules load large optional machine-learning dependencies.
- Route quality has not been validated against real traveller outcomes.
- Translation quality and cultural descriptions require subject-matter review.
- Database-backed features require locally configured Neo4j or MongoDB services.

## License

MIT
