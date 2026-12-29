import express from 'express';
import cors from 'cors';
import multer from 'multer';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(uploadDir));

// Serve built frontend in production (Render etc.)
const dist = path.join(__dirname, '..', 'dist');
if (fs.existsSync(dist)) app.use(express.static(dist));

// --- Database: MongoDB if URI given, else in-memory fallback ---
let useMongo = false;
const memory = { models: [], settings: [] };

const modelSchema = new mongoose.Schema({
  originalName: String, fileName: String, url: String, size: Number, createdAt: { type: Date, default: Date.now }
});
const settingsSchema = new mongoose.Schema({
  modelId: String, background: String, wireframe: Boolean, autoRotate: Boolean,
  camera: { x: Number, y: Number, z: Number }, createdAt: { type: Date, default: Date.now }
});
const Model = mongoose.models.Model || mongoose.model('Model', modelSchema);
const Settings = mongoose.models.Settings || mongoose.model('Settings', settingsSchema);

if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => { useMongo = true; console.log('MongoDB connected'); })
    .catch(err => console.log('MongoDB failed, using in-memory fallback:', err.message));
} else {
  console.log('No MONGODB_URI, using in-memory fallback');
}

// --- File upload: only .glb / .gltf, max 50 MB ---
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '_'))
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(glb|gltf)$/i.test(file.originalname);
    cb(ok ? null : new Error('Only .glb or .gltf files allowed'), ok);
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true, storage: useMongo ? 'mongodb' : 'memory' }));

// Upload a model
app.post('/api/models/upload', upload.single('model'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No model file received' });
  const data = {
    originalName: req.file.originalname,
    fileName: req.file.filename,
    url: `/uploads/${req.file.filename}`,
    size: req.file.size
  };
  if (useMongo) {
    const saved = await Model.create(data);
    return res.json({ id: saved._id, ...data });
  }
  const item = { id: String(Date.now()), ...data };
  memory.models.push(item);
  res.json(item);
});

// List uploaded models
app.get('/api/models', async (req, res) => {
  if (useMongo) return res.json(await Model.find().sort({ createdAt: -1 }));
  res.json([...memory.models].reverse());
});

// Save viewer settings
app.post('/api/settings', async (req, res) => {
  const data = {
    modelId: req.body.modelId || 'default',
    background: req.body.background || '#101828',
    wireframe: !!req.body.wireframe,
    autoRotate: !!req.body.autoRotate,
    camera: req.body.camera || { x: 0, y: 1.5, z: 5 }
  };
  if (useMongo) return res.json(await Settings.create(data));
  const item = { id: String(Date.now()), ...data };
  memory.settings.push(item);
  res.json(item);
});

// Fetch latest saved settings
app.get('/api/settings/latest', async (req, res) => {
  if (useMongo) return res.json(await Settings.findOne().sort({ createdAt: -1 }));
  res.json(memory.settings[memory.settings.length - 1] || null);
});

app.use((err, req, res, next) => res.status(400).json({ error: err.message }));

if (fs.existsSync(dist)) app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
