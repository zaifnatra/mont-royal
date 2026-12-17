# Montréal · Mont Royal

Walk around an imaginary observation deck on the Mount Royal cross. The view uses Montréal building footprints, roads, and elevation data. The catwalk, weather, and lighting are imaginary. See [sources and limitations](SOURCES.md).

![Montréal at sunrise from the cross](preview.jpg)

![The cross and Place Ville Marie beacon at night](night.jpg)

## Open the walk

Open `index.html` in a browser with WebGL 2. No build, server, or internet connection is required.

- Hold **← / →** or **A / D** to walk. Drag to look around. Pinch or scroll to zoom. Double-click to reset.
- Press **S** to sit or stand, **V** for first-person view, **L** to look down, or **N** for night.
- Select a skyline label or the pin button to explore eleven stops. Select **Mont Royal** at the top left for an outside view of the cross.
- Press **M** for Radio 514. Skip between two original synthesized tracks and mountain wind.
- Press **P** to save a postcard. Select **FR** for French.

Try the Jacques-Cartier Bridge at night.

## Check the controls

With Node.js, Chrome, and `playwright-core` available, run `node smoke.cjs`. The check exercises desktop controls, switches to a phone viewport, and downloads a postcard.

## Credits

Inspired by [Ben Vinegar’s Toronto walk](https://x.com/bentlegen/status/2133344884899602910). All rendering and audio run locally. The map data include © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Three.js r160](THREE-LICENSE.txt) is bundled under MIT. [DM Sans](dmsans-license.txt) and [DM Serif Display](dmserifdisplay-license.txt) are bundled under the SIL Open Font License.
