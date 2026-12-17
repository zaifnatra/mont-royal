# Montréal · Mont Royal

Walk around an imaginary observation deck on the Mount Royal cross. The view uses Montréal building footprints, roads, and elevation data. The catwalk, weather, and lighting are imaginary. See [sources and limitations](SOURCES.md).

[Open the live walk](https://mont-royal-514.vercel.app/) · [Watch the one-minute tour](https://mont-royal-514.vercel.app/#tour) · [Mile End](https://mont-royal-514.vercel.app/#Mile%20End) · [The Plateau](https://mont-royal-514.vercel.app/#Le%20Plateau)

![The cross at blue hour](photos/cross.jpg)

![From the walkway](photos/deck.jpg)

| Place Ville Marie | Pont Jacques-Cartier |
| --- | --- |
| ![Beacon](photos/beacon.jpg) | ![Bridge](photos/bridge.jpg) |
| ![Mile End](photos/north.jpg) | ![Plateau](photos/plateau.jpg) |
| ![Oratoire](photos/oratoire.jpg) | ![La Grande Roue](photos/wheel.jpg) |

![Fireworks over the bridge](photos/fireworks.jpg)

[Compare the old and new Hôtel-Dieu views at 6× zoom](comparison.jpg). To see this area, face northeast at 055° and tilt down about 10°.

## Open the walk

Open `index.html` in a browser with WebGL 2. The walk, photo gallery and two local radio options work offline. The six Spotify tracks require internet access.

- Select **Tour** or press **T** during the walk for eight aerial scenes. Press **Space** to pause, **← / →** to change scenes or **Esc** to return. Select **Explore** to visit the current landmark from the mountain.
- Click the compass or press **G** to open the atlas. Search for a place or select a pin. The shaded sector shows where the camera points.
- Browse the 12 photos with **← / →**. Select the pin to open the corresponding stop and time of day.
- Drag **Fly** to raise the camera up to 800 m above the deck. Look west at +280 m to see over the trees. Dragging away from a stop keeps its height. Double-click to return to the walk.
- Hold **← / →** or **A / D** to walk. Drag to look around. Pinch or scroll to zoom. Double-click to reset.
- Press **S** to sit or stand, **V** for first-person view, **L** to look down, or **N** to cycle through night, sunrise and blue hour. Press **H** to hide or restore the controls.
- Select a skyline label or the pin button to explore 45 stops. Select **All places** in the card to jump to any neighbourhood. **Aerial +…** marks a virtual camera above the deck. Select **Mont Royal** at the top left for an outside view of the cross.
- Press **M** for Radio 514. Choose a song from Leonard Cohen, Men I Trust or Arcade Fire, then press play inside Spotify. Use **−** to hide the panel without stopping the music. Playback may be preview-only. Choose **Café de nuit** or **Vent du mont** for offline sound.
- Press **P** to save a postcard. Select **FR** for French.

Open `index.html#Mile%20End` or `index.html#Le%20Plateau` to start in the north. Other stops use their exact displayed name after `#`. Zoom up to 10×.

Two full rotations, sampled every 5° and stitched into strips: [deck](deck.jpg) · [280 m above the deck](aerial.jpg). Each strip covers 30°. The views show the actual terrain and canopy obstructions in the model.

[See all 45 stops](neighbourhoods.jpg) · [Mile End and the Plateau at 10×](north.jpg)

## Check the controls

With Node.js, Chrome, and `playwright-core` available, run `node smoke.cjs`. The check tests camera sightlines against terrain and building envelopes, exercises desktop controls, switches to a phone viewport, and downloads a postcard.

## Screenshots and deployment

Run `node photos.cjs` with the same dependencies to regenerate the gallery directly from the scene. The portrait cover uses a separate camera framing.

Run `python3 build_web.py` with Pillow installed. This copies only the runtime files, licences and photos into `dist/`, splits the images out of the local data files, and compresses the aerial textures. The cover and gallery load without the city model. The walk and tour load it on demand. To deploy, run `vercel link --project mont-royal-514` inside `dist/` once, then `vercel deploy --prod` there. Test the published site with `WALK_URL=https://mont-royal-514.vercel.app node smoke.cjs` from the repo root.

## Credits

Inspired by [Ben Vinegar’s Toronto walk](https://x.com/bentlegen/status/2133344884899602910). Rendering runs locally. The optional Spotify player streams tracks directly from Spotify. LiDAR data from Natural Resources Canada. Land cover adapted from ESA WorldCover 2021. Aerial imagery and tree data © Gouvernement du Québec and Ville de Montréal. Photographs by Chicoutimi, Montrealais and Serge Melki. See [credits, licences and modifications](SOURCES.md#aerial-and-street-imagery). The map data include © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Three.js r160](THREE-LICENSE.txt) is bundled under MIT. [DM Sans](dmsans-license.txt) and [DM Serif Display](dmserifdisplay-license.txt) are bundled under the SIL Open Font License.
