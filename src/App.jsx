import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const API = import.meta.env.VITE_API_URL || '';

export default function App() {
  const mountRef = useRef(null);
  const stateRef = useRef({});
  const [background, setBackground] = useState('#101828');
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [info, setInfo] = useState({ name: 'Demo cube (upload a GLB to replace)', size: '-', meshes: 1, triangles: 12 });
  const [status, setStatus] = useState('Drag to rotate, scroll to zoom, right-drag to pan.');
  const [modelId, setModelId] = useState('default');

  // Setup Three.js scene once
  useEffect(() => {
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101828');
    const camera = new THREE.PerspectiveCamera(45, mount.clientWidth / mount.clientHeight, 0.1, 1000);
    camera.position.set(0, 1.5, 5);
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    // Required lighting: ambient + directional
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dir = new THREE.DirectionalLight(0xffffff, 2);
    dir.position.set(5, 8, 5);
    scene.add(dir);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; // rotate + zoom + pan enabled by default

    // Demo model so page is not empty before upload
    const demo = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 1.4, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.35, metalness: 0.1 })
    );
    scene.add(demo);

    stateRef.current = { scene, camera, renderer, controls, current: demo };

    let frame;
    const animate = () => { frame = requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); };
    animate();

    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', onResize); mount.removeChild(renderer.domElement); renderer.dispose(); };
  }, []);

  useEffect(() => { if (stateRef.current.scene) stateRef.current.scene.background = new THREE.Color(background); }, [background]);
  useEffect(() => { if (stateRef.current.controls) stateRef.current.controls.autoRotate = autoRotate; }, [autoRotate]);
  useEffect(() => {
    const obj = stateRef.current.current;
    if (obj) obj.traverse(o => { if (o.isMesh && o.material) o.material.wireframe = wireframe; });
  }, [wireframe]);

  function loadModel(url, name, size) {
    const loader = new GLTFLoader();
    setStatus('Loading model...');
    loader.load(url, gltf => {
      const { scene, camera, controls } = stateRef.current;
      if (stateRef.current.current) scene.remove(stateRef.current.current);
      const model = gltf.scene;

      // Centre and scale model to fit view
      const box = new THREE.Box3().setFromObject(model);
      const centre = box.getCenter(new THREE.Vector3());
      const boxSize = box.getSize(new THREE.Vector3()).length() || 1;
      model.position.sub(centre);
      const group = new THREE.Group();
      group.add(model);
      group.scale.setScalar(2.4 / boxSize);
      scene.add(group);
      stateRef.current.current = group;

      // Bonus: model info
      let meshes = 0, triangles = 0;
      group.traverse(o => {
        if (o.isMesh) {
          meshes++;
          // Some generated GLBs have no normals/material and shade black;
          // compute normals and give a default material so they still look right.
          if (o.geometry && !o.geometry.attributes.normal) o.geometry.computeVertexNormals();
          if (!o.material) o.material = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.4, metalness: 0.1 });
          if (o.material) o.material.wireframe = wireframe;
          const geo = o.geometry;
          triangles += geo.index ? geo.index.count / 3 : (geo.attributes.position?.count || 0) / 3;
        }
      });
      setInfo({ name, size: size ? (size / 1024).toFixed(1) + ' KB' : '-', meshes, triangles: Math.round(triangles) });
      camera.position.set(0, 1.5, 5);
      controls.target.set(0, 0, 0);
      setStatus('Model loaded. Drag to rotate, scroll to zoom, right-drag to pan.');
    }, undefined, err => setStatus('Could not load model: ' + err.message));
  }

  async function onUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) { setStatus('Please choose a .glb or .gltf file.'); return; }
    // Show instantly from local file
    loadModel(URL.createObjectURL(file), file.name, file.size);
    // Also upload to backend
    try {
      const form = new FormData();
      form.append('model', file);
      const res = await fetch(`${API}/api/models/upload`, { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setModelId(data.id || data._id || 'default');
      setStatus('Model loaded and uploaded to server.');
    } catch (err) {
      setStatus('Model shown locally. Server upload failed: ' + err.message);
    }
  }

  async function saveSettings() {
    const cam = stateRef.current.camera.position;
    try {
      const res = await fetch(`${API}/api/settings`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelId, background, wireframe, autoRotate, camera: { x: cam.x, y: cam.y, z: cam.z } })
      });
      if (!res.ok) throw new Error('Save failed');
      setStatus('Viewer settings saved to server.');
    } catch (err) { setStatus(err.message); }
  }

  async function loadSettings() {
    try {
      const res = await fetch(`${API}/api/settings/latest`);
      const data = await res.json();
      if (!data) { setStatus('No saved settings found.'); return; }
      setBackground(data.background); setWireframe(data.wireframe); setAutoRotate(data.autoRotate);
      if (data.camera) stateRef.current.camera.position.set(data.camera.x, data.camera.y, data.camera.z);
      setStatus('Saved settings loaded.');
    } catch (err) { setStatus('Could not load settings: ' + err.message); }
  }

  function resetView() {
    stateRef.current.camera.position.set(0, 1.5, 5);
    stateRef.current.controls.target.set(0, 0, 0);
    setStatus('View reset.');
  }

  function downloadScreenshot() {
    const { renderer, scene, camera } = stateRef.current;
    renderer.render(scene, camera);
    const a = document.createElement('a');
    a.href = renderer.domElement.toDataURL('image/png');
    a.download = '3d-viewer-screenshot.png';
    a.click();
  }

  return (
    <div className="app">
      <header>
        <h1>3D Product Viewer</h1>
        <p>Upload a GLB/GLTF product model, inspect it from every angle, and save your view.</p>
      </header>
      <main>
        <section className="viewer" ref={mountRef} aria-label="3D viewer" />
        <aside className="panel">
          <label className="upload">
            Upload GLB / GLTF model
            <input type="file" accept=".glb,.gltf" onChange={onUpload} />
          </label>

          <label>Background colour
            <input type="color" value={background} onChange={e => setBackground(e.target.value)} />
          </label>
          <label className="check"><input type="checkbox" checked={wireframe} onChange={e => setWireframe(e.target.checked)} /> Wireframe</label>
          <label className="check"><input type="checkbox" checked={autoRotate} onChange={e => setAutoRotate(e.target.checked)} /> Auto-rotate</label>

          <div className="buttons">
            <button onClick={() => loadModel(`${import.meta.env.BASE_URL}sample-duck.glb`, 'sample-duck.glb', 120484)}>Load sample model</button>
            <button onClick={resetView}>Reset view</button>
            <button onClick={downloadScreenshot}>Download screenshot</button>
            <button onClick={saveSettings}>Save settings</button>
            <button onClick={loadSettings}>Load saved settings</button>
          </div>

          <div className="info">
            <h2>Model info</h2>
            <p><b>Name:</b> {info.name}</p>
            <p><b>File size:</b> {info.size}</p>
            <p><b>Meshes:</b> {info.meshes}</p>
            <p><b>Triangles:</b> {info.triangles}</p>
          </div>
          <p className="status">{status}</p>
        </aside>
      </main>
    </div>
  );
}
