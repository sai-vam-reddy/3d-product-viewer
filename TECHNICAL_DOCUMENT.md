# 3D Product Viewer — Technical Document

## 1. Introduction
This project is a web-based 3D product viewer. A user can upload a GLB or GLTF product model, view it in the browser, rotate, zoom and pan around it, change the background colour, switch wireframe mode on or off, and save the viewer settings. The aim is to show a product clearly from every angle, like a product page in an online store.

## 2. Architecture
The application has two parts. The frontend is built with React and Vite. It uses Three.js for 3D rendering. The backend is built with Node.js and Express. It handles file uploads with Multer and stores model details and viewer settings in MongoDB using Mongoose.

Flow of data:
1. User selects a GLB file in the React page.
2. The file is shown immediately in the browser using a local object URL, so there is no waiting.
3. The same file is uploaded to the Express server with a multipart form request.
4. The server saves the file in `server/uploads` and saves its name, size and URL in MongoDB.
5. When the user clicks Save Settings, the frontend sends background colour, wireframe state, auto-rotate state and camera position as JSON to the server.
6. Load Saved Settings fetches the latest settings and applies them to the scene.

If no MongoDB URI is provided, the server falls back to in-memory storage. This keeps the demo easy to run for review, while the same API works with a real MongoDB database by only setting one environment variable.

## 3. Frontend Design
The main component is `src/App.jsx`. It creates a Three.js scene, a perspective camera and a WebGL renderer. Two lights are added: an ambient light for overall brightness and a directional light for depth and shadows on the model surface. OrbitControls gives rotate, zoom and pan controls with damping, which makes movement smooth.

Models are loaded with GLTFLoader. After loading, the model is centred using its bounding box and scaled to a fixed size, so small and large models both fit the screen. A demo cube is shown first so the page is never empty.

Extra features were added to make the viewer more useful: a model info panel showing file name, file size, mesh count and triangle count; auto-rotate for product presentation; reset view; and screenshot download using the renderer canvas.

## 4. Backend and API Design
The backend is a single Express file, `server/index.js`, kept simple so it is easy to explain and maintain.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Check server and storage type |
| POST | `/api/models/upload` | Upload a GLB/GLTF model |
| GET | `/api/models` | List uploaded models |
| POST | `/api/settings` | Save viewer settings |
| GET | `/api/settings/latest` | Get latest saved settings |

Upload validation checks the file extension and limits file size to 50 MB. Uploaded files are served as static files from `/uploads`.

## 5. Database Schema
Two Mongoose schemas are used.

Model: `originalName`, `fileName`, `url`, `size`, `createdAt`.

Settings: `modelId`, `background`, `wireframe`, `autoRotate`, `camera` with `x`, `y`, `z`, and `createdAt`.

This schema is enough for the current features and can be extended with user accounts, product names, prices and categories later.

## 6. Challenges and Solutions
The first challenge was model size. Different GLB files have very different scales, so a model can appear too small or too large. This was solved by measuring the bounding box and scaling every model to the same view size.

The second challenge was upload waiting time. Loading only from the server would feel slow for large files. The solution was to show the local file immediately and upload it to the server in the background.

The third challenge was database setup during review. A reviewer may not have MongoDB running. The in-memory fallback solves this without changing the API.

Screenshot download needed `preserveDrawingBuffer: true` in the renderer, otherwise the canvas image can come out blank.

## 7. Assumptions
- Models are valid GLB or GLTF files.
- One latest settings record is enough for this assignment; user login is not required.
- Uploaded files are stored on the server disk. For a large production system, cloud storage such as S3 would be better.

## 8. Future Improvements
- Product library page with thumbnails and search
- User login and per-user saved views
- Environment lighting / HDRI for realistic materials
- Hotspots and annotations on product parts
- AR view on mobile
- Cloud file storage and CDN delivery
- Model compression support, for example Draco

## 9. Conclusion
The project covers the complete flow of a 3D product viewer: frontend rendering, user controls, file upload, backend APIs and database storage. The code is kept in small, clear parts so each feature can be explained and extended easily.
