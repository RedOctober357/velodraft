"""Inspect the exported Two Pines exercise with no running Velodraft solver.

Pass the workshop ZIP to this script. The PDF and DXFs must agree with the
exported station and cut list values in millimeters. The contact calculation
uses the straight members of this exercise and their round or tapered hosts.
Requires pypdf and ezdxf as for the other paper model checks.
"""
import argparse
import csv
import io
import math
import re
from pathlib import Path
from zipfile import ZipFile

import ezdxf

from pypdf import PdfReader
from check_paper_models import Tile, require


def near(value, target, note, epsilon=.0002):
    require(abs(value - target) <= epsilon, f"{note}  {value} vs {target}")


def shift(p, d, k):
    return tuple(a + b * k for a, b in zip(p, d))


def along(p, d):
    return sum(a * b for a, b in zip(p, d))


def checked_axes(data, mapping, members, column):
    doc = ezdxf.read(io.StringIO(data.decode("utf-8-sig"), newline=None))
    require(doc.units == 4, "Millimeters required")
    layers = {}
    for item in doc.modelspace():
        layers.setdefault(item.dxf.layer, []).append(item)
    require(not any(key.startswith("HOLD_") for key in layers), "Unresolved reference packet")
    for code, row in members.items():
        require(len(layers["JOINTS_" + code]) == 4, f"Two end marks on {code}")
        if code in ("CB", "SB"):
            center = mapping[code][column:column + 2]
            ring, = [e for e in layers["SHELLS"] if math.dist(tuple(e.dxf.center)[:2], center) < .0002]
            near(ring.dxf.radius * 2, float(row["A height mm"]), code)
            continue
        axis, = layers["AXIS_" + code]
        coords = axis.get_points("xy")
        require(len(coords) >= 2, code)
        for end, point in zip("AB", (coords[0], coords[-1])):
            expected = mapping[code + "." + end][column:column + 2]
            near(math.dist(point, expected), 0, f"{code}.{end} DXF endpoint")
    for key in ("F", "R"):
        center = mapping[key][column:column + 2]
        ring, = [e for e in layers["AXLES"] if e.dxftype() == "CIRCLE"
                 and math.dist(tuple(e.dxf.center)[:2], center) < .0002]
        near(ring.dxf.radius, 7, key)


def contact_check(code, end, rim, from_back, members, coords):
    # Read back all 721 points from the actual PDF edge. Printed side out,
    # A is on the left. The seam is the single stripe. Travel down the paper
    # to the drive stripe. Only the axial direction should change at B.
    row = members[code]
    a, b = (coords[code + "." + k][:3] for k in "AB")
    unit = tuple((y - x) / math.dist(a, b) for x, y in zip(a, b))
    near(unit[2], 0, code)
    up = (-unit[1], unit[0], 0)
    radius = float(row["A height mm"]) / 2
    sign = 1 if end == "A" else -1
    start = a if end == "A" else b
    hosts = []
    for key in row[end + " joint"].split(" + "):
        x, y = (coords[key + "." + k][:3] for k in "AB")
        length = math.dist(x, y)
        direction = tuple((v - u) / length for u, v in zip(x, y))
        radii = tuple(float(members[key][k + " height mm"]) / 2 for k in "AB")
        hosts.append((x, direction, length, radii))
    levels = set()
    radial_errors = []
    for j, (x, y) in enumerate(rim[:721]):
        depth = from_back + sign * (x - rim[-1][0])
        phi = (rim[0][1] - y) / radius
        # The paper renderer stores distances to 0.001 mm.
        near(phi * radius, math.tau * radius * j / 720, f"{code} {end} arc length", .00051)
        p = shift(shift(start, unit, depth * sign), up, math.cos(phi) * radius)
        p = shift(p, (0, 0, 1), math.sin(phi) * radius)
        gaps = []
        for i, (root, direction, length, radii) in enumerate(hosts):
            d = shift(p, root, -1)
            station = along(d, direction)
            if -.006 <= station <= length + .006:
                r = radii[0] + (radii[1] - radii[0]) * station / length
                gap = math.hypot(*shift(d, direction, -station)) - r
                gaps.append((gap, i))
        require(gaps, f"{code} {end} point {j} ran off every receiving tube")
        gap, host = min(gaps)
        # Two decimals on the printed back-edge label, four on the CSV.
        near(gap, 0, f"{code} {end} point {j} contact", .0055)
        levels.add(host)
        radial_errors.append(abs(gap))
    require(len(levels) == len(hosts), f"{code} {end} missing relief")
    return radial_errors


def check(read):
    reader = csv.DictReader(io.StringIO(read("Stock and stations.csv").decode("utf-8-sig")))
    kind = reader.fieldnames[0]
    require(kind == "Tandem / Stoker BB", "Wrong station origin")
    rows = list(reader)
    members = {r["ID"]: r for r in rows if r[kind] in {"Miter", "Square", "Profile", "Estimate"}}
    columns = ("Level X mm", "Level Y mm", "Z mm", "Raw jig X mm", "Raw jig Y mm")
    coords = {r["ID"]: tuple(float(r[k]) for k in columns) for r in rows if r[kind] == "Station"}
    require(len(members) == 16 and len(coords) == 36, "Check the two bays and split brace")
    near(math.dist(coords["SB"], (0,) * 5), 0, "Stoker BB zero")
    near(math.dist(coords["CB"][:3], (720, -24, 0)), 0, "Captain BB position")
    angle = math.radians(-24)
    for code, (x, y, z, u, v) in coords.items():
        near(u, x * math.cos(angle) - y * math.sin(angle), code + " jig X")
        near(v, x * math.sin(angle) + y * math.cos(angle), code + " jig Y")
    checked_axes(read("Level stations.dxf"), coords, members, 0)
    checked_axes(read("Jig stations.dxf"), coords, members, 3)
    print("PASS 16 members, 36 level and jig stations, both shell centers, both DXFs")

    pdf = PdfReader(io.BytesIO(read("Shop packet.pdf")))
    require(len(pdf.pages) == 38, "Expected full Letter packet")
    seen = set()
    radial_errors = []
    wrap_count = 0
    rear = {}
    for page in pdf.pages:
        text = page.extract_text()
        if "Back edge" not in text:
            continue
        code = re.search(r"Tandem\s*/\s*(\w+) · ", text)[1]
        require(code not in seen, f"Unexpected duplicate wrap for {code}")
        seen.add(code)
        tile = Tile(page)
        rims = [path for path in tile.paths if len(path) == 723]
        labels = re.findall(r"([AB])\s*·\s*Back edge ([0-9.]+) mm (in from|beyond)", text)
        require(0 < len(rims) == len(labels), f"{code} end count")
        extrema = []
        for rim, (end, length, direction) in zip(rims, labels):
            wrap_count += 1
            require(all(tile.visible(p) for p in rim), f"{code} {end} clipped")
            to_edge = float(length) * (1 if direction == "in from" else -1)
            sign = 1 if end == "A" else -1
            depths = [(rim[-1][0] - x) * sign for x, y in rim[:721]]
            require(min(depths) > 0, f"{code} {end} kept side reversed")
            near(math.dist(rim[0], rim[720]), abs(rim[0][1] - rim[720][1]), code)
            near(rim[0][0], rim[720][0], code + " seam")
            extrema.append((to_edge - max(depths), to_edge - min(depths)))
            if code in {"CD", "CN", "SD", "SN"}:
                require(end == "B", "Square dropout end has no wrap")
                rear[code] = depths
            else:
                radial_errors += contact_check(code, end, rim, to_edge, members, coords)
        row = members[code]
        for j, measure in enumerate(("Tip-tip mm", "Root-root mm")):
            actual = float(row["Developed mm"]) - sum(e[j] for e in extrema)
            near(actual, float(row[measure]), f"{code} {measure}", .0105)
    require(len(seen) == 13 and wrap_count == 20, "Check wrap coverage")
    require(len(radial_errors) == 16 * 721, "Missing straight-tube ends")
    for ds, nds in (("CD", "CN"), ("SD", "SN")):
        near(max(abs(u - v) for u, v in zip(rear[ds], reversed(rear[nds]))), 0, ds + " mirror")
        require(max(abs(u - v) for u, v in zip(rear[ds], rear[nds])) > 3, ds + " hand lost")
    print("PASS 13 actual-size sheets, 20 cut edges, mirrored stays and 26 tip/root lengths")
    print(f"PASS {len(radial_errors)} printed surface points, max contact error {max(radial_errors):.5f} mm")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kit", type=Path)
    with ZipFile(parser.parse_args().kit) as package:
        check(lambda name: package.read("2 - Tandem/" + name))
