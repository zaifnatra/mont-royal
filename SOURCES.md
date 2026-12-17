# Where the view comes from

The origin is the [Mount Royal cross](https://www.openstreetmap.org/?mlat=45.5088387&mlon=-73.5879016#map=17/45.50884/-73.58790), 45.5088387° N, 73.5879016° W. X increases east, Z increases south. Coordinates use a local approximation in metres. The compass follows the camera; each stop shows its bearing and straight-line horizontal distance from the cross.

The cross is modelled at about 31.4 m tall. The sampled ground is about 219 m above sea level. The fictional catwalk is about 22 m above that, **not** 241 m above the ground. The lighting, wind, foliage, window patterns, and fireworks are illustrative.

## Map and elevation

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/). The derived street, land cover, path, and building data are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The data are included in `map.js` and the summit path coordinates in `skyline.js`.
- Elevations: [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), Terrarium encoding. See [Mapzen’s source and attribution notes](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The terrain mesh uses a finer grid at the summit. Four distant elevation profiles account for Earth curvature, without atmospheric refraction.
- The map contains 21,594 simplified building and building-part records, not 21,594 individual buildings. The generator prefers mapped heights, then floors × 3.25 m, then typical heights by building type. It samples distant low buildings less densely. It omits some complex footprints and uses custom models for several landmarks. It approximates the river from elevation and smaller water features from polygons. The result is not a survey or a photograph.

## Sky and fonts

The sky uses a cropped and recoloured [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky), by Dimitrios Savva, Greg Zaal, and Jarod Guest, via Poly Haven (CC0). It is not a Montréal sky photograph. The [Barlow Condensed](sign.txt), [DM Sans](dmsans-license.txt), and [DM Serif Display](dmserifdisplay-license.txt) fonts use the SIL Open Font License.

## Rebuild only if you change the map

The browser uses the bundled files directly. To regenerate them, run `build_map.py` from a scratch directory with Python 3.11, numpy, scipy, pillow, shapely, and osmium. Place these inputs in that directory:

- [Montréal OSM PBF](https://download.bbbike.org/osm/bbbike/Montreal/Montreal.osm.pbf) as `m.pbf`. The upstream extract changes over time.
- [Tonemapped sky](https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/belfast_sunset_puresky.jpg) as `belfast_sunset_puresky.jpg`.
- `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png` saved as `{x}_{y}.png`. For zoom 13 use x 2419–2423 and y 2928–2932. For zoom 9 use x 148–154 and y 180–186. Include both endpoints.

Copy the generated `map.js` and `ridges.js` beside `index.html`. The JS wrappers allow the scene to load from a local file without a web server.
