"""Bake traffic routes from the Montréal OSM extract.

Run: python3 build_traffic.py path/to/m.pbf
Only the marked data block in traffic.js is replaced.
"""

import argparse
import json
import math
from collections import defaultdict
from itertools import pairwise
from pathlib import Path

import osmium

# Speeds in metres per second. Restrict traffic to connected, visible arterials.
STREETS = {
    "Voie Camillien-Houde": 9,
    "Avenue du Parc": 12,
    "Chemin de la Côte-des-Neiges": 12,
    "Chemin de la Côte-Sainte-Catherine": 11,
    "Boulevard Saint-Laurent": 11,
    "Rue Saint-Denis": 11,
    "Rue Sherbrooke Est": 13,
    "Rue Sherbrooke Ouest": 13,
    "Boulevard René-Lévesque Ouest": 13,
    "Boulevard René-Lévesque Est": 13,
    "Rue Notre-Dame Est": 13,
    "Rue Notre-Dame Ouest": 12,
    "Avenue Atwater": 11,
    "Avenue Papineau": 13,
    "Autoroute Décarie": 22,
}

# Deck elevations (ASL) from the modeled crossings in skyline.js. Keep OSM
# horizontal coordinates except where the rendered deck straightens a span.
BRIDGES = {
    "Pont Jacques-Cartier": (
        17,
        [
            (2700, -1840, 73.5),
            (4034, -1327, 73.5),
            (4268, -1329, 61.5),
            (4945, -1411, 43.5),
            (5331, -1457, 33.5),
        ],
    ),
    "Pont de la Concorde": (
        13,
        [(3425, 683, 26.5), (3850, 383, 39.5), (4302, 63, 27.5)],
    ),
    "Pont Victoria": (14, [(3700, 2334, 28.5), (4809, 1809, 34.5), (5576, 1420, 25.5)]),
    "Pont Samuel-De Champlain": (
        24,
        [
            (4046, 4282, 25.5),
            (4710, 4306, 42.5),
            (5800, 4424, 57.5),
            (6414, 4498, 57.5),
            (6654, 4531, 57.5),
            (7491, 4670, 22.5),
        ],
    ),
}


def chains(edges):
    """Join only shared OSM endpoints, without guessing at forks."""
    starts, ends = defaultdict(list), defaultdict(list)
    for i, path in enumerate(edges):
        starts[path[0]].append(i)
        ends[path[-1]].append(i)

    def next_edges(path):
        return [j for j in starts[path[-1]] if edges[j][1] != path[-2]]

    def prev_edges(path):
        return [j for j in ends[path[0]] if edges[j][-2] != path[1]]

    used = set()
    # Start at a source or junction first; handle closed paths in the same pass.
    for i in sorted(range(len(edges)), key=lambda j: len(prev_edges(edges[j])) == 1):
        if i in used:
            continue
        path = list(edges[i])
        used.add(i)
        while len(options := next_edges(path)) == 1:
            j = options[0]
            if j in used or len(prev_edges(edges[j])) != 1:
                break
            used.add(j)
            path.extend(edges[j][1:])
        yield path


def deck(x, z, profile):
    candidates = []
    for (a, b, y), (c, d, h) in pairwise(profile):
        dx, dz = c - a, d - b
        u = max(0, min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)))
        candidates.append((math.hypot(x - a - u * dx, z - b - u * dz), y + u * (h - y)))
    return round(min(candidates)[1], 1)


def simplify(points):
    """Drop vertices within 0.8 m of the replacement segment."""
    if len(points) <= 2:
        return points
    a, b = points[0], points[-1]
    direction = tuple(y - x for x, y in zip(a, b))
    span2 = sum(d * d for d in direction)

    def error(i):
        delta = tuple(x - y for x, y in zip(points[i], a))
        u = (
            max(0, min(1, sum(d * v for d, v in zip(direction, delta)) / span2))
            if span2
            else 0
        )
        return sum((v - u * d) ** 2 for v, d in zip(delta, direction))

    split = max(range(1, len(points) - 1), key=error)
    if error(split) <= 0.8**2:
        return [a, b]
    return simplify(points[: split + 1])[:-1] + simplify(points[split:])


def routes(ways):
    groups = defaultdict(list)
    for way in ways:
        if not way.is_way() or not way.nodes:
            continue
        tags = way.tags
        name = tags.get("name")
        if name not in STREETS and name not in BRIDGES:
            continue
        if tags.get("highway") not in {
            "primary",
            "secondary",
            "tertiary",
            "motorway",
            "trunk",
        }:
            continue
        if tags.get("tunnel", "no") != "no" or tags.get("covered") == "yes":
            continue
        direction = tags.get(
            "oneway", "yes" if tags.get("highway") == "motorway" else "no"
        )
        # Victoria's reversible lanes use a single direction in this snapshot.
        directions = (
            (-1,)
            if direction == "-1"
            else (1,)
            if direction in {"yes", "1", "reversible"}
            else (1, -1)
        )
        path = [(p.lon, p.lat) for p in way.nodes]
        for sign in directions:
            points = []
            for lon, lat in path[::sign]:
                x, z = (
                    round((lon + 73.5879016) * 78148),
                    round((45.5088387 - lat) * 111145),
                )
                p = x, z, lon, lat  # Preserve exact node identity when connecting ways.
                if not points or points[-1][:2] != p[:2]:
                    points.append(p)
            if len(points) > 1:
                offset = 0 if len(directions) == 1 else 2.4
                raised = name not in BRIDGES and tags.get("bridge", "no") != "no"
                groups[name, offset, raised].append(points)

    for (name, offset, raised), edges in sorted(groups.items()):
        for path in chains(edges):
            chunks = [[]]
            for x, z, *_ in path:
                inside = (
                    max(abs(x), abs(z)) <= 7600
                    if name in BRIDGES
                    else x * x + z * z <= 4700**2
                )
                if inside:
                    if not chunks[-1] or (x, z) != chunks[-1][-1]:
                        chunks[-1].append((x, z))
                elif chunks[-1]:
                    chunks.append([])
            for points in chunks:
                length = sum(math.dist(a, b) for a, b in pairwise(points))
                if length < (130 if name in BRIDGES else 300):
                    continue
                if name in BRIDGES:
                    speed, profile = BRIDGES[name]
                    if name == "Pont Jacques-Cartier":
                        # The 3D model straightens the main span. Follow its deck,
                        # not the unrendered curved alignment over the river.
                        points = [
                            (x, round(-1840 + (x - 2700) * 17.7 / 46))
                            if x < 4034
                            else (x, z)
                            for x, z in points
                            if 2700 <= x <= 5331
                        ]
                        if len(points) < 2:
                            continue
                    elevated = simplify(
                        [(x, z, deck(x, z, profile)) for x, z in points]
                    )
                    yield name, [speed, offset, 0, [v for p in elevated for v in p]]
                else:
                    yield (
                        name,
                        [
                            STREETS[name],
                            offset,
                            3 if raised else 1,
                            [v for p in simplify(points) for v in p],
                        ],
                    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path, help="Montréal OSM extract")
    args = parser.parse_args()
    ways = osmium.FileProcessor(args.pbf).with_locations().with_filter(osmium.filter.KeyFilter('highway'))
    data = list(routes(ways))
    assert set(BRIDGES) <= {name for name, _ in data}, "Missing bridge routes"
    target = Path(__file__).with_name("traffic.js")
    before, _, after = target.read_text().split("  // BAKED ROUTES\n")
    lines = []
    previous = None
    for name, route in data:
        if name != previous:
            lines.append(f"    // {name}\n")
            previous = name
        lines.append("    " + json.dumps(route, separators=(",", ":")) + ",\n")
    target.write_text(
        before + "  // BAKED ROUTES\n" + "".join(lines) + "  // BAKED ROUTES\n" + after
    )
    print(f"Baked {len(data)} routes")


if __name__ == "__main__":
    main()
