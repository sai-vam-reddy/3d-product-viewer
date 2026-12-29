# 3D Product Viewer

A full-stack 3D product viewer built with React, Three.js, Node.js, Express and MongoDB.

## Live demo
- Frontend demo: https://sai-vam-reddy.github.io/3d-product-viewer/ (GitHub Pages, static)
- Note: GitHub Pages serves only the frontend. Model upload/settings APIs need the Node backend — run locally (below) or deploy this repo on Render using the included `render.yaml` (build: `npm install && npm run build`, start: `npm start`), which serves frontend + API together. On the static demo, local GLB viewing, sample model, rotate/zoom/pan, background and wireframe work fully; server upload/save will report the backend is unavailable.

## Features
- Load and view GLB/GLTF models
- One-click sample model (`public/sample-duck.glb`, Duck from Khronos glTF Sample Models) so reviewers can test instantly without their own file
- Rotate, zoom and pan with mouse/touch
- Ambient + directional lighting
- Local GLB upload, also uploaded to backend
- Background colour picker
- Wireframe toggle
- Bonus: model info panel (name, file size, mesh count, triangles), auto-rotate, reset view, screenshot download
- Save and load viewer settings through backend API

## Tech stack
- Frontend: React + Vite + Three.js
- Backend: Node.js + Express + Multer (file upload)
- Database: MongoDB with Mongoose. If `MONGODB_URI` is empty, the server uses an in-memory fallback so the demo still runs.

## Run locally
```bash
npm install
```
Terminal 1 (backend):
```bash
npm run server
```
Terminal 2 (frontend):
```bash
npm run dev
```
Open http://localhost:5173

Copy `.env.example` to `.env` and set `MONGODB_URI` if you want real MongoDB storage.

## API
- `GET /api/health` — server status and storage type
- `POST /api/models/upload` — upload model, form field name `model`
- `GET /api/models` — list uploaded models
- `POST /api/settings` — save viewer settings
- `GET /api/settings/latest` — fetch latest saved settings

## Build
```bash
npm run build
npm start
```
The Express server serves the built frontend from `dist/` in production.
