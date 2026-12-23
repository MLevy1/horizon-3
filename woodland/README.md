# Horizon Woodland v0.02
A fixed 256 m × 256 m temperate woodland with a looping walking trail and non-playable surrounding woodland buffer, built as an independent browser prototype.
- Keyboard: WASD or arrow keys; drag to look; Shift to jog. Touch: movement joystick and drag to look.
- Graphics profiles change internal resolution, view distance, vegetation LOD and local shadow maps.
- Terrain is a heightfield partitioned into 32 m chunks; a fixed authored centerline controls trail material and local grading. Vegetation layouts are deterministic within each chunk, not a planetary seed generator.
- Trees use instanced branched meshes and leaf cards, with simplified distant counterparts. Ground plants use alpha-tested cards. Textures are generated once locally and reused.
- Chunks are built incrementally and destroyed after moving outside range; near vegetation and ground-cover ranges have hysteresis. No backend or save service is needed.
- Three.js r160 is loaded from a pinned jsDelivr URL. An internet connection is needed for first load. All other content is generated client-side.
- This is a rendering baseline: not photorealistic, no flying, excavation, construction, or planet simulation. Test actual FPS and visual quality on the intended iPad; graphics budgets are provisional.
- The former index is retained at planetary-sandbox.html and the original scripts remain untouched.

## v0.02 ground system
The original 256 m site, trail centerline, heightfield, canopy and controls are unchanged. A separate ground module blends tiled leaf litter, soil, gravel, moss and grass from continuous moisture, openness and mineral fields, with a soft irregular trail shoulder. The close-range detail system uses four pooled instanced meshes for folded leaves, small stones, twigs and short vegetation, generated deterministically in 4 m cells. Meshes follow the rendered terrain triangles. Detail radius varies with graphics quality. No extra shadow maps or network assets. v0.01 remains accessible at woodland-v01.html.

## v0.02.1 hotfix
Renamed a reserved GLSL identifier that stopped the ground shader compiling on WebGL 2. Added a stock material fallback if the custom terrain shader is rejected, and disabled WebKit text selection and touch callouts on the game overlay. The v0.02 content and original v0.01 archive are unchanged.

## v0.03 forest structure
Four temperate tree archetypes (oak, maple, beech, hickory) plus saplings. Curved tapered trunk and branch tubes, buried root flares, species-specific bark and foliage cards, and independent height/width/tint variation. A continuous deterministic stand field controls grove density, relative age and regrowth; adult spacing is checked across chunk boundaries. The existing terrain, trail, rocks, ground plants, ground materials, controls and lighting are unchanged. Near and distant meshes share crown positions; saplings are near-range only. The v0.02.1 homepage is archived at woodland-v021.html.

## v0.04 lighting and atmosphere
The v0.03 forest and all terrain and movement remain unchanged; its homepage is archived at woodland-v03.html. A single world-aligned 2048×2048 linear-color lighting texture is baked on startup from the existing canopy card centers, fixed sun direction, terrain slope, tree bases and rocks. It provides irregular canopy shade, dappled light and contact shadowing across seamless chunk boundaries. Ground material samples that map once, and ground-cover/detail instances and bark/rock instances use softened matching colors. A stock-material fallback uses the same bake at terrain vertices. Warmer directional light, cooler shaded surfaces and earlier, muted atmospheric fog improve depth. No dynamic shadow-map rendering is used in any profile; the high profile still increases render resolution and vegetation/view distances. Lighting is a fixed-time, approximate bake rather than a physical foliage ray trace or dynamic sun. The map adds about 16 MiB of base RGBA texture storage plus mipmaps and startup work, not per-frame geometry. Verify actual lighting appearance and performance on the target iPad.
