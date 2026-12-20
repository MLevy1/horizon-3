# Horizon Woodland v0.01
A fixed 256 m × 256 m temperate woodland with a looping walking trail and non-playable surrounding woodland buffer, built as an independent browser prototype.
- Keyboard: WASD or arrow keys; drag to look; Shift to jog. Touch: movement joystick and drag to look.
- Graphics profiles change internal resolution, view distance, vegetation LOD and local shadow maps.
- Terrain is a heightfield partitioned into 32 m chunks; a fixed authored centerline controls trail material and local grading. Vegetation layouts are deterministic within each chunk, not a planetary seed generator.
- Trees use instanced branched meshes and leaf cards, with simplified distant counterparts. Ground plants use alpha-tested cards. Textures are generated once locally and reused.
- Chunks are built incrementally and destroyed after moving outside range; near vegetation and ground-cover ranges have hysteresis. No backend or save service is needed.
- Three.js r160 is loaded from a pinned jsDelivr URL. An internet connection is needed for first load. All other content is generated client-side.
- This is a rendering baseline: not photorealistic, no flying, excavation, construction, or planet simulation. Test actual FPS and visual quality on the intended iPad; graphics budgets are provisional.
- The former index is retained at planetary-sandbox.html and the original scripts remain untouched.
