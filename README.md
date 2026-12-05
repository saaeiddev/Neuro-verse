# NeuroVerse

**Two minds. One universe.** An interactive Three.js experience exploring biological and artificial intelligence.

## Live preview
After enabling GitHub Pages for this repository (Settings → Pages → Deploy from a branch → `main` / `/(root)`), the site is served at:

`https://saaeiddev.github.io/Neuro-verse/`

## Experience
- Click the human brain to enter a 3D neuron, synapse and brain-regions experience.
- Click the AI model to explore a visual representation of neural-network architecture, attention and generation.
- Drag to orbit and scroll to zoom in each 3D scene.
- Built as a static site: no build step or package installation is required.

## Technology
- Three.js 0.180.0
- GLTFLoader and OrbitControls
- WebGL / glTF 2.0
- Responsive HTML and CSS

## 3D asset credits and licenses
The two hero GLB models are served from the Mint public asset CDN. They are published under **CC0 1.0 Universal**:
- **Anatomical Human Brain** — 19,450 triangles, 1.4 MB. Source: https://mint.gg/free-3d-models/anatomical-human-brain
- **Blue Humanoid Robot** — 19,548 triangles, 2.2 MB. Source: https://mint.gg/free-3d-models/blue-humanoid-robot

The close-up neuron, synaptic junction and AI network visualizations are generated in Three.js for this project.

## Run locally
Because the project uses JavaScript modules, serve the repository with a local static server rather than opening `index.html` as a file. For example:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Notes
The GLB assets and Three.js module are loaded from external CDNs, so the first visit requires an internet connection.
