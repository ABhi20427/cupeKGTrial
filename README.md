# CuPe-KG

CuPe-KG is a college project that explores Indian cultural-tourism data through an interactive map, themed routes, historical timelines, multilingual content, and a Python API. The repository combines a React and Leaflet frontend with a Flask backend and optional Neo4j and MongoDB integrations.

![CuPe-KG map interface](docs/screenshots/home-map.png)

## What the project demonstrates

- Map-based exploration of 52 cultural and historical sites, each with a photo, a historical image and visiting info (best months, closed days, hours)
- Site story panels with history, culture, legends and timelines
- **Route planner:** pick themes, eras and dynasties (taken from the data) and an optional start point; stops are ordered with day-aware insertion plus 2-opt, and each stop shows why it was chosen
- **Day-by-day trip plans:** dated itineraries with road-adjusted travel times, stay length per stop, start date and travel mode, with warnings for closed days (and a suggested start date), off-season months and very long drives
- **Knowledge graph:** search, link-type and category filters, network or geographic layout and focus mode; click a link or a site to see why sites are connected (shared dynasty, architecture, pilgrimage circuit, faith, river, route, distance, era)
- **Heritage Guide chatbot:** understands sites, cities, states and themes (typo-tolerant), answers questions on hours, fees, best time, getting there, history, legends and comparisons, builds multi-day trip plans, remembers the conversation, and translates non-English questions
- Translated interface content for multiple Indian languages
- React frontend talking to a Flask REST API, deployable to Vercel as one project

The application includes local placeholder data so its main interface can be explored without a hosted database. Database-backed behavior depends on the services configured by the developer.

## Screenshots

**Site story panel:** history, culture and stories for each site

![Site story panel](docs/screenshots/site-story-panel.png)

**Knowledge graph:** how the sites connect

![Knowledge graph](docs/screenshots/knowledge-graph.png)

**Heritage Guide:** chat assistant for history and route questions

![Heritage Guide chat](docs/screenshots/heritage-guide-chat.png)

<table>
  <tr>
    <td width="72%"><b>Dark theme</b><br><img src="docs/screenshots/dark-theme.png" alt="Dark theme"></td>
    <td width="28%"><b>Mobile</b><br><img src="docs/screenshots/mobile.png" alt="Mobile view"></td>
  </tr>
</table>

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
|-- cupe-kg-backend/      # Flask API, models, services and tests
|-- api/                  # Vercel entry point that serves the Flask app
|-- docs/                 # Screenshots
|-- .env.example          # Configuration template
|-- vercel.json           # Vercel build and routing config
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

Open `http://localhost:3000`. The frontend calls the API at `/api`, which the development proxy forwards to Flask on port 5000.

## Deploy to Vercel

The repository deploys as a single Vercel project:

- `vercel.json` installs and builds `cupe-kg-frontend` and serves the build output.
- Requests to `/api/*` go to `api/index.py`, which loads the existing Flask app as a Python function. `api/requirements.txt` lists only the packages that function needs.
- On Vercel's read-only filesystem, Flask skips writing `app.log`.

```powershell
npm i -g vercel
vercel          # preview deployment
vercel --prod   # production deployment
```

Neo4j and MongoDB are optional; without them the deployed app uses the bundled local data.

## Configuration

`.env.example` documents the supported local variables. Do not commit `.env` or real database credentials. The included defaults are suitable only for local development.

## Tests and verification

```powershell
python -m compileall -q cupe-kg-backend
python -m pytest cupe-kg-backend/tests
cd cupe-kg-frontend
npm ci
npm test -- --watchAll=false
npm run build
```

Backend tests cover the chatbot service; frontend tests cover the route planner, trip plans, site connections and graph model.

## Current limitations

- This is a learning project, not a production tourism platform.
- Some analysis modules load large optional machine-learning dependencies.
- Route and trip-plan quality, travel times and visiting info have not been validated against real traveller outcomes; check opening hours before travelling.
- Translation quality and cultural descriptions require subject-matter review.
- Database-backed features require locally configured Neo4j or MongoDB services.

## License

MIT
