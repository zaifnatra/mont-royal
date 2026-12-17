"""Sample NRCan's 2 m HRDEM overview on the same grid as the OSM footprints."""

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy.ndimage import map_coordinates


# Reproject once at bake time, rather than transforming each building.
def raster(name):
    grid = np.full((6600, 6600), -999, dtype=np.float32)
    with rasterio.open(name + ".tif") as src:
        reproject(
            rasterio.band(src, 1),
            grid,
            dst_transform=from_origin(
                -73.5879016 - 6600 / 78148,
                45.5088387 + 6600 / 111145,
                2 / 78148,
                2 / 111145,
            ),
            dst_crs="EPSG:4326",
            dst_nodata=-999,
            resampling=Resampling.bilinear,
        )
    return grid


terrain = raster("dtm")
height = raster("dsm") - terrain
height[(terrain < 0) | (height < 0) | (height > 260)] = 0


def sample(grid, x, z):
    return map_coordinates(
        grid, [3299.5 + z / 2, 3299.5 + x / 2], order=1, mode="constant", cval=-999
    )
