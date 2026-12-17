# Montréal · Mont Royal

Walk around an imaginary observation deck on the Mount Royal cross. The view uses Montréal building footprints, roads, and elevation data. The catwalk, weather, and lighting are imaginary. See [sources and limitations](SOURCES.md).

![Montréal at sunrise from the cross](preview.jpg)

![The cross and Place Ville Marie beacon at night](night.jpg)

[Compare the old and new Hôtel-Dieu views at 6× zoom](comparison.jpg). To see this area, face northeast at 055° and tilt down about 10°.

## Open the walk

Open `index.html` in a browser with WebGL 2. No build, server, or internet connection is required.

- Drag **Fly** to raise the camera up to 800 m above the deck. Look west at +280 m to see over the trees. Dragging away from a stop keeps its height. Double-click to return to the walk.
- Hold **← / →** or **A / D** to walk. Drag to look around. Pinch or scroll to zoom. Double-click to reset.
- Press **S** to sit or stand, **V** for first-person view, **L** to look down, or **N** for night.
- Select a skyline label or the pin button to explore 45 stops. Select **All places** in the card to jump to any neighbourhood. **Aerial +…** marks a virtual camera above the deck. Select **Mont Royal** at the top left for an outside view of the cross.
- Press **M** for Radio 514. Skip between two original synthesized tracks and mountain wind.
- Press **P** to save a postcard. Select **FR** for French.

Open `index.html#Mile%20End` or `index.html#Le%20Plateau` to start in the north. Other stops use their exact displayed name after `#`. Zoom up to 10×.

Two full rotations, sampled every 5° and stitched into strips: [deck](deck.jpg) · [280 m above the deck](aerial.jpg). Each strip covers 30°. The views show the actual terrain and canopy obstructions in the model.

[See all 45 stops](neighbourhoods.jpg) · [Mile End and the Plateau at 10×](north.jpg)

## Check the controls

With Node.js, Chrome, and `playwright-core` available, run `node smoke.cjs`. The check tests camera sightlines against terrain and building envelopes, exercises desktop controls, switches to a phone viewport, and downloads a postcard.

## Credits

Inspired by [Ben Vinegar’s Toronto walk](https://x.com/bentlegen/status/2133344884899602910). All rendering and audio run locally. LiDAR data from Natural Resources Canada. Land cover adapted from ESA WorldCover 2021. Aerial imagery and tree data © Gouvernement du Québec and Ville de Montréal. Photographs by Chicoutimi, Montrealais and Serge Melki. See [credits, licences and modifications](SOURCES.md#aerial-and-street-imagery). The map data include © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Three.js r160](THREE-LICENSE.txt) is bundled under MIT. [DM Sans](dmsans-license.txt) and [DM Serif Display](dmserifdisplay-license.txt) are bundled under the SIL Open Font License.
