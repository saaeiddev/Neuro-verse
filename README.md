# NeuroVerse

**Two minds. One universe.** An interactive Three.js experience exploring biological and artificial intelligence.

## Live website
https://saaeiddev.github.io/Neuro-verse/

The repository includes a GitHub Actions workflow that validates the JavaScript and deploys the site to GitHub Pages on every push to `main`.

## Experience
- Click the human brain to enter a 3D neuron, synapse and brain-regions experience.
- Click the AI model to explore a visual representation of neural-network architecture, attention and generation.
- Drag to orbit and scroll to zoom in each 3D scene.
- The interface is responsive and designed for desktop and mobile browsers.

## Technology
- Three.js 0.180.0
- GLTFLoader and OrbitControls
- WebGL / glTF 2.0
- Responsive HTML and CSS

## 3D asset credits and licenses
The two hero GLB models are served from the Mint public asset CDN. They are published under **CC0 1.0 Universal**:
- **Anatomical Human Brain** — 19,450 triangles, 1.4 MB. Source: https://mint.gg/free-3d-models/anatomical-human-brain
- **Blue Humanoid Robot** — 19,548 triangles, 2.2 MB. Source: https://mint.gg/free-3d-models/blue-humanoid-robot

## Neuroscience detail assets
- **Neuron** by Jackieson888, originally published on Sketchfab and redistributed by AiZity under **CC BY 4.0**. Credit is also displayed inside the neuron scene: https://aizity.com/assets/free-3d-model-download/neuron-3d-model
- **Enlarged synapse model** by Innerscene, **CC0**: https://www.innerscene.com/tools/library/3d-parts/enlarged-synapse-model-49ebf432

The detailed neuron and synapse are loaded as textured GLB assets. The neuron uses Draco mesh compression; the Three.js Draco decoder is loaded from jsDelivr. The AI Attention scene is a custom 3D, interactive visualization of Query/Key/Value projections, token-to-token attention weights and the weighted context vector.

## Run locally
Because the project uses JavaScript modules, serve the repository with a local static server rather than opening `index.html` as a file. For example:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Notes
The GLB assets and Three.js module are loaded from external CDNs, so the first visit requires an internet connection.
