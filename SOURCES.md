# Where the view comes from

The origin is the [Mount Royal cross](https://www.openstreetmap.org/?mlat=45.5088387&mlon=-73.5879016#map=17/45.50884/-73.58790), 45.5088387° N, 73.5879016° W. X increases east, Z increases south. Coordinates use a local approximation in metres. The compass follows the camera; each stop shows its bearing and straight-line horizontal distance from the cross.

The cross is modelled at about 31.4 m tall. The sampled ground is about 219 m above sea level. The fictional catwalk is about 22 m above that, **not** 241 m above the ground. The lighting, wind, foliage, window patterns, and fireworks are illustrative.

## Map and elevation

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/). The derived street, land cover, path, and building data are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The data are included in `map.js` and the summit path coordinates in `skyline.js`.
- Elevations: [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), Terrarium encoding. See [Mapzen’s source and attribution notes](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The terrain mesh uses a finer grid at the summit. Four distant elevation profiles account for Earth curvature, without atmospheric refraction.
- The map contains 21,594 simplified building and building-part records, not 21,594 individual buildings. The generator prefers mapped heights, then floors × 3.25 m, then typical heights by building type. It samples distant low buildings less densely. It omits some complex footprints and uses custom models for several landmarks. It approximates the river from elevation and smaller water features from polygons. The result is not a survey or a photograph.

## Aerial and street imagery

The ground and low roofs use a June 2018 [orthomosaic of Montréal](https://www.donneesquebec.ca/recherche/dataset/imagerie-orthorectifiee-du-quebec), © Gouvernement du Québec. The public tree inventory is from [Arbres publics](https://donnees.montreal.ca/dataset/arbres), © Ville de Montréal. Both are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The scene crops, reprojects, resamples, and recolours the imagery. It uses a 4.9 km square centred on the cross and a finer 1.54 km inset toward the Plateau. The survey supplies 26,775 distinct rounded tree locations within 2.65 km. Crown sizes are estimates. Other trees come from a vegetation heuristic and the simulated summit forest.

These photographs were cropped, perspective-corrected, tiled and shaded to make the wall textures in `imagery.js`:

- [Plateau Mont-Royal](https://commons.wikimedia.org/wiki/File:Plateau_Mont-Royal.jpg), Chicoutimi, public domain.
- [Hôtel-Dieu de Montréal](https://commons.wikimedia.org/wiki/File:Hôtel-Dieu_de_Montréal.jpg), Montrealais, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- [Hopital Hotel-Dieu](https://commons.wikimedia.org/wiki/File:Hopital_Hotel-Dieu_(5186307074).jpg), Serge Melki, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

The model reuses these wall sections. It does not reproduce each address. Older aerial photographs can disagree with the newer footprints. The chapel, dormers, rooflines, and hospital storey counts are visual estimates. Street lights are spaced along mapped roads, not surveyed lamp positions. Shadows approximate a fixed low sun and ignore terrain slopes.

## Sky and fonts

The sky uses a cropped and recoloured [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky), by Dimitrios Savva, Greg Zaal, and Jarod Guest, via Poly Haven (CC0). It is not a Montréal sky photograph. The [Barlow Condensed](sign.txt), [DM Sans](dmsans-license.txt), and [DM Serif Display](dmserifdisplay-license.txt) fonts use the SIL Open Font License.

## Rebuild only if you change the map

The browser uses the bundled files directly. To regenerate them, run `build_map.py` from a scratch directory with Python 3.11, numpy, scipy, pillow, shapely, and osmium. Place these inputs in that directory:

- [Montréal OSM PBF](https://download.bbbike.org/osm/bbbike/Montreal/Montreal.osm.pbf) as `m.pbf`. The upstream extract changes over time.
- [Tonemapped sky](https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/belfast_sunset_puresky.jpg) as `belfast_sunset_puresky.jpg`.
- `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png` saved as `{x}_{y}.png`. For zoom 13 use x 2419–2423 and y 2928–2932. For zoom 9 use x 148–154 and y 180–186. Include both endpoints.

For the photo layers, run `build_imagery.py` in a scratch directory with numpy, pillow, scipy, pyproj and glymur (OpenJPEG). Use the following inputs:

- From [Québec’s MTM 8 directory](https://diffusion.mern.gouv.qc.ca/diffusion/RGQ/Imagerie/Orthomosaique/Generique/Mosa20rvb1630_20cm_Rvb/Mtm8/Jpeg2000/), download `MOS_18_31H12_SE_20CM_F08.jp2` and `MOS_18_31H05_NE_20CM_F08.jp2`. Only the crop windows in the script are needed. The full sources total about 3.8 GB.
- Save the three original Wikimedia JPEGs above, in order, as `Plateau.jpg`, `Hotel-Dieu.jpg` and `Chapelle.jpg`.
- Save the [tree API response](https://donnees.montreal.ca/api/3/action/datastore_search?resource_id=64e28fe6-ef37-437a-972d-d1d3f1f7d891&fields=Longitude,Latitude,DHP&limit=32000) as `trees/0.json`, then each subsequent page as `trees/1.json`, etc. Increase the offset by 32000 until you reach the reported total. The inventory changes over time.

Copy the generated `map.js`, `imagery.js` and `ridges.js` beside `index.html`. The JS wrappers allow the scene to load from a local file without a web server.
