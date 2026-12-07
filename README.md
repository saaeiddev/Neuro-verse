# NeuroVerse

**Two minds. One universe.** An interactive Three.js experience exploring biological and artificial intelligence.

![NeuroVerse — an interactive exploration of biological and artificial intelligence](https://d2ol7oe51mr4n9.cloudfront.net/user_3L2HUTTUyimZBVRyuJqmU0G0PBs/ecb5520d-32b9-4785-b680-8e24adbbb1ff.webp)

## Live website
https://saaeiddev.github.io/Neuro-verse/

The repository includes a GitHub Actions workflow that validates the JavaScript and deploys the site to GitHub Pages on every push to `main`.

## Experience
- Click the human brain to enter a 3D neuron, synapse and brain-regions experience.
- Click the AI model to explore a visual representation of neural-network architecture, attention and generation.
- Drag to orbit and scroll to zoom in each 3D scene.
- The interface is responsive and designed for desktop and mobile browsers.


## Artificial neuron laboratory
- The AI experience opens with a live 3D single-layer perceptron: four adjustable inputs, four signed weights, a bias term and selectable Sigmoid, ReLU or Step activation.
- The weighted sum and activated output update in real time; signal pulses animate through the input paths, computational core and output axon.

## Technology
- Three.js 0.180.0
- GLTFLoader and OrbitControls
- WebGL / glTF 2.0
- Responsive HTML and CSS

## 3D asset credits and licenses
The two hero GLB models are served from the Mint public asset CDN. They are published under **CC0 1.0 Universal**:
- **Anatomical Human Brain** — 19,450 triangles, 1.4 MB. Source: https://mint.gg/free-3d-models/anatomical-human-brain
- **Robot Head Bust** — 18,734 triangles, 1.6 MB, 3 embedded textures. A standalone futuristic robot-head bust replaces the previous full-body humanoid on the AI hero. Source: https://mint.gg/free-3d-models/robot-head-bust (CC0 1.0 Universal).

## Neuroscience detail assets
- **Fig-7 cortical neuron reconstruction (NMO_10170)** from NeuroMorpho.Org, archived in the Mallick collection. The 3D form is generated from the standardized SWC reconstruction and includes the recorded soma, axon and dendritic arbors. NeuroMorpho.Org data is available under **CC BY 4.0**. Source record: https://neuromorpho.org/neuron_info.jsp?neuron_name=Fig-7
- **Chemical synapse** — original procedural glTF 2.0 model generated from `scripts/build-synapse-model.mjs` and stored locally at `assets/chemical-synapse.glb`.

The neuron scene uses a standalone glTF 2.0 binary model at `assets/fig7-cortical-neuron.glb`, generated from the published Fig-7 SWC tracing, including 1,617 recorded points and 492 bifurcations. Both the generated GLB and its source file, `assets/fig7-cortical-neuron.swc.gz.b64`, are committed in this repository and loaded using relative same-origin paths. The neuron model is not fetched from a third-party model CDN. The model contains smoothly tapered neurites, detailed soma geometry, dendritic spines, branch junctions, and axon-terminal boutons. To regenerate it, run `node scripts/build-neuron-model.mjs`; the GitHub Pages workflow also builds and commits the GLB automatically. The source record's original paper is Ranjan, A. & Mallick, B. N. (2010), “A modified method for consistent and reliable Golgi–Cox staining in significantly reduced time,” *Frontiers in Neurology* 1:157, https://doi.org/10.3389/fneur.2010.00157. NeuroMorpho.Org must also be cited as NeuroMorpho.Org (RRID:SCR_002145), along with Tecuatl, Ljungquist & Ascoli (2024), https://doi.org/10.1096/fba.2024-00048. The chemical-synapse scene uses an original, repository-hosted glTF 2.0 binary model at `assets/chemical-synapse.glb`. It depicts the presynaptic axon terminal, synaptic vesicles, active zone and calcium channels, the extracellular synaptic cleft, postsynaptic receptors and postsynaptic density, plus the connecting dendritic spine. The runtime adds animated calcium ions, neurotransmitter diffusion and a postsynaptic response along the dendrite. The asset is generated locally by `node scripts/build-synapse-model.mjs` and does not request a model from a third-party CDN. The AI Attention scene is a custom 3D, interactive visualization of Query/Key/Value projections, token-to-token attention weights and the weighted context vector.

## Run locally
Because the project uses JavaScript modules, serve the repository with a local static server rather than opening `index.html` as a file. For example:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Notes
The cortical-neuron GLB, chemical-synapse GLB and SWC source are hosted in this repository and load from local relative paths. The hero brain/robot GLBs and Three.js modules still use external CDNs, so the complete website is not fully offline/self-contained.
