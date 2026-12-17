# Where the view comes from

The origin is the [Mount Royal cross](https://www.openstreetmap.org/?mlat=45.5088387&mlon=-73.5879016#map=17/45.50884/-73.58790), 45.5088387° N, 73.5879016° W. X increases east, Z increases south. Coordinates use a local approximation in metres. The compass follows the camera; each stop shows its bearing and straight-line horizontal distance from the cross.

The cross is modelled at about 31.4 m tall. The sampled ground is about 222 m above sea level. The fictional catwalk is about 22 m above that, **not** 244 m above the ground. The camera normally sits at eye level on the walk. A stop marked “Aerial +…” moves the virtual camera higher to see past the mountain or other buildings. This extra height is not part of the cross. The lighting, wind, foliage, window patterns, and fireworks are illustrative.

## Map and elevation

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/). The derived street, land cover, path, and building data are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The data are included in `map.js` and the summit path coordinates in `skyline.js`.
- Local terrain and surface heights: contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Source: Natural Resources Canada, [High Resolution Digital Elevation Model mosaic](https://datacube.services.geo.ca/api/collections/hrdem-mosaic-1m), tile 9_2. The bake reprojects the two-metre overviews, then subtracts ground from surface elevation. These are estimates, not surveyed eaves. The mesh samples terrain more densely at the summit.
- Outer terrain and horizon: [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), Terrarium encoding. See [Mapzen’s source and attribution notes](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Four distant elevation profiles account for Earth curvature, without atmospheric refraction.
- Land and water: [ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221), © ESA WorldCover project 2021, produced with funding from the European Union, modified under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The generator resamples the forest, built-up and water classes to a 12 m grid and adds mapped roads. The 3D terrain extends 24 km along each axis from the cross. Curvature-corrected silhouettes represent the mountains beyond it.
- The map contains 157,731 simplified building and building-part records, not individual addresses. For 113,876 records the generator estimated height from the median LiDAR return above ground inside the footprint. It prefers mapped heights, then floors × 3.25 m, and uses a few landmark overrides. Type estimates cover gaps. On suitable quadrilateral footprints, a higher centre than both edges suggests a pitched roof. The inner 8.05 km uses a fixed minimum footprint area of 24 m², rather than rejecting progressively larger buildings with distance. Outside that radius, some tall buildings keep their outlines, while 175,701 more distant footprints are simplified to oriented boxes out to 19 km. The size cutoff increases with distance in this outer layer. It omits some complex footprints and uses custom models for several landmarks. The river uses the water mask and smaller features use mapped polygons. Narrow banks, islands and piers can disappear at this resolution. The Jacques-Cartier, Concorde, Victoria and Samuel-De Champlain bridges use simplified mapped alignments, not engineering drawings. The result is not a survey or a photograph.

## Atlas, traffic and tour

The atlas uses the same OpenStreetMap and ESA WorldCover masks as the 3D scene. The routes in `traffic.js` derive from the Montréal OpenStreetMap extract above (ODbL). Cars follow selected roads and simplified bridge decks. Vehicle speeds, counts, lane positions, lighting, fireworks, and tour times are simulated, not live observations. The tour moves the camera away from the cross for close views.

Run `python3 build_streets.py` after regenerating `map.js` to rebuild `streets.webp`. Run `python3 build_traffic.py path/to/m.pbf` with the same Montréal extract to refresh routes.

## Aerial and street imagery

The ground and low roofs use a June 2018 [orthomosaic of Montréal](https://www.donneesquebec.ca/recherche/dataset/imagerie-orthorectifiee-du-quebec), © Gouvernement du Québec. The public tree inventory is from [Arbres publics](https://donnees.montreal.ca/dataset/arbres), © Ville de Montréal. Both are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The scene crops, reprojects, resamples, and recolours the imagery. Three layers cover a 13.1 km square at 3.2 m per pixel, a 6.76 km square at 1.1 m per pixel, and a 1.54 km inset toward the Plateau at 0.5 m per pixel. They blend at the edges. The survey supplies 206,829 distinct rounded public tree locations within 7.95 km. Other crowns are inferred from texture, colour and height above ground. The 411,636 rendered crowns are not a tree census.

These photographs were cropped, perspective-corrected, tiled and shaded to make the wall textures in `imagery.js`:

- [Plateau Mont-Royal](https://commons.wikimedia.org/wiki/File:Plateau_Mont-Royal.jpg), Chicoutimi, public domain.
- [Hôtel-Dieu de Montréal](https://commons.wikimedia.org/wiki/File:Hôtel-Dieu_de_Montréal.jpg), Montrealais, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- [Hopital Hotel-Dieu](https://commons.wikimedia.org/wiki/File:Hopital_Hotel-Dieu_(5186307074).jpg), Serge Melki, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

For shape and colour references, see [Saint-Michel-Archange](https://commons.wikimedia.org/wiki/File:Church_of_St._Michael_and_St._Anthony.jpg), [the Mile End skyline](https://commons.wikimedia.org/wiki/File:Churches_of_montreal.jpg), [avenue Bernard](https://commons.wikimedia.org/wiki/File:Outremontbernard.jpg), [Upper Westmount](https://commons.wikimedia.org/wiki/File:Upper_Westmount.jpg) and [Côte-des-Neiges](https://commons.wikimedia.org/wiki/File:Cotedesneiges_Montage_april2016.jpg). These photos are not bundled. Domes, spires, stepped housing blocks and other landmark details are approximations.

The model reuses the wall sections above. It does not reproduce each address. Older aerial photographs can disagree with the newer footprints. The chapel, dormers, rooflines, and hospital storey counts are visual estimates. Street lights are spaced along mapped roads, not surveyed lamp positions. Shadows approximate a fixed low sun and ignore terrain slopes.

## Sky and fonts

The sky uses a cropped and recoloured [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky), by Dimitrios Savva, Greg Zaal, and Jarod Guest, via Poly Haven (CC0). It is not a Montréal sky photograph. The [Barlow Condensed](sign.txt), [DM Sans](dmsans-license.txt), and [DM Serif Display](dmserifdisplay-license.txt) fonts use the SIL Open Font License.

## Rebuild only if you change the map

The browser uses the bundled files directly. To regenerate them, run `build_map.py` from a scratch directory with Python 3.11, numpy, scipy, pillow, shapely, rasterio, and osmium. Place these inputs in that directory:

- Both bakes need `dtm.tif` and `dsm.tif`. To read only the required parts of the Canadian cloud-optimized TIFFs, use the following with HTTP range support (do not download the full mosaics):

```python
import rasterio
from rasterio.windows import Window

window = Window(154 * 512, 97 * 512, 17 * 512, 17 * 512)
base = "https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/9_2-mosaic-1m"
for name in ["dtm", "dsm"]:
    with rasterio.open(f"{base}-{name}.tif", overview_level=0) as src:
        assert src.res == (2, 2)
        with rasterio.open(f"{name}.tif", "w", driver="GTiff", dtype="float32",
                           width=8704, height=8704, count=1, crs=src.crs,
                           transform=src.window_transform(window)) as dst:
            dst.write(src.read(1, window=window), 1)
```


- [ESA WorldCover N45W075](https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N45W075_Map.tif) as `cover.tif`.
- [Montréal OSM PBF](https://download.bbbike.org/osm/bbbike/Montreal/Montreal.osm.pbf) as `m.pbf`. The upstream extract changes over time.
- [Tonemapped sky](https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/belfast_sunset_puresky.jpg) as `belfast_sunset_puresky.jpg`.
- `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png` saved as `{x}_{y}.png`. For zoom 13 use x 2419–2423 and y 2928–2932. For zoom 9 use x 148–154 and y 180–186. Include both endpoints.

For the photo layers, run `build_imagery.py` in a scratch directory with numpy, pillow, scipy, rasterio, pyproj and glymur (OpenJPEG). Use the following inputs:

- From [Québec’s MTM 8 directory](https://diffusion.mern.gouv.qc.ca/diffusion/RGQ/Imagerie/Orthomosaique/Generique/Mosa20rvb1630_20cm_Rvb/Mtm8/Jpeg2000/), download `MOS_18_31H12_SE_20CM_F08.jp2` and `MOS_18_31H05_NE_20CM_F08.jp2`. Only the crop windows in the script are needed. The full sources total about 3.8 GB.
- Save the three original Wikimedia JPEGs above, in order, as `Plateau.jpg`, `Hotel-Dieu.jpg` and `Chapelle.jpg`.
- Save the [tree API response](https://donnees.montreal.ca/api/3/action/datastore_search?resource_id=64e28fe6-ef37-437a-972d-d1d3f1f7d891&fields=Longitude,Latitude,DHP&limit=32000) as `trees/0.json`, then each subsequent page as `trees/1.json`, etc. Increase the offset by 32000 until you reach the reported total. The inventory changes over time.

Copy the generated `map.js`, `imagery.js` and `ridges.js` beside `index.html`. The JS wrappers allow the scene to load from a local file without a web server.
