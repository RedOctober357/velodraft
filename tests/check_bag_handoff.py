"""Read the Divide kit written by tests/bag-delivery.mjs using pypdf and ezdxf.

This check is specific to the shipped Divide example. It compares the two
finished projections and the printed station dimensions with the 3D solid.
It does not call the Velodraft solver or the CAD export code.
"""
import argparse
import csv
import io
import math
import struct
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

import ezdxf
from ezdxf import bbox
from ezdxf.math import Vec3
from pypdf import PdfReader

from check_paper_models import require


def outline(kit, name):
    with kit.open(name) as data:
        doc = ezdxf.read(io.TextIOWrapper(data, encoding="ascii", newline=None))
    require(doc.units == 4, f"Expected mm in {name}")
    edge, = doc.modelspace()
    require(edge.dxftype() == "LWPOLYLINE" and edge.closed and
            edge.dxf.layer == "FINISHED_OUTLINE", f"Check perimeter in {name}")
    return edge


def projected_volume(front, levels):
    # Split each rounded-outline chord at the lid break. The area between
    # the center plane and a chord is a trapezoid with depth varying in Y.
    points = []
    for entity in front.virtual_entities():
        if entity.dxftype() == "LINE":
            points.append(entity.dxf.start)
        else:
            require(entity.dxftype() == "ARC", "Unexpected curve")
            points.extend(list(entity.flattening(0.001))[:-1])
    volume = 0.0
    for a, b in zip(points, points[1:] + points[:1]):
        if abs(b.y - a.y) < 1e-10:
            continue
        for low, high in zip(levels, levels[1:]):
            y0 = max(min(a.y, b.y), low[1])
            y1 = min(max(a.y, b.y), high[1])
            if y1 <= y0:
                continue
            def section(y):
                x = a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)
                depth = low[4] + (high[4] - low[4]) * (y - low[1]) / (high[1] - low[1])
                return x * depth
            cross = (section(y0) + 4 * section((y0+y1)/2) + section(y1)) / 6
            volume += cross * math.copysign(y1-y0, b.y-a.y)
    return abs(volume) / 1e6


def solid_volume(stl):
    require(len(stl) == 84 + 50 * struct.unpack_from("<I", stl, 80)[0], "Invalid STL count")
    edges, terms = Counter(), []
    for row in struct.iter_unpack("<12fH", stl[84:]):
        a, b, c = (Vec3(row[k:k+3]) for k in (3, 6, 9))
        edges.update([(a, b), (b, c), (c, a)])
        terms.append(a.dot(b.cross(c)))
    require(all(n == 1 and edges[b, a] == 1 for (a, b), n in edges.items()), "Open STL seam")
    return math.fsum(terms) / 6e6


def check(kit):
    front = outline(kit, "Finished outline.dxf")
    side = outline(kit, "Side profile.dxf")
    for edge, x in [(front, 380), (side, 110)]:
        box = bbox.extents([edge])
        require(math.dist(box.size, (x, 157, 0)) < 0.001, "Check outline size")
    table = csv.reader(kit.read("Side profile.csv").decode().splitlines())
    next(table)
    rows = [list(map(float, r)) for r in table]
    require([r[0] for r in rows] == [0, 113.04, 157], "Wrong height levels")
    require([r[4] for r in rows] == [110, 110, 50.6], "Wrong depth schedule")
    sheet = PdfReader(io.BytesIO(kit.read("Maker specification.pdf")))
    text = [" ".join(p.extract_text().split()) for p in sheet.pages]
    require("Handlebar side profile" in text[1], "Missing side elevation")
    points = set(side.get_points("xy"))
    for i, row in enumerate(rows, 1):
        height, y, back, forward, depth, gap = row
        require((back, y) in points and (forward, y) in points, "DXF differs from station table")
        require(height == y + 115 and gap == 40 + back and depth == forward-back, "Datum mismatch")
        require(f"{i} " + " ".join(f"{v:.2f}" for v in row) in text[1], "Printed table differs")
    volume = projected_volume(front, rows)
    measured = solid_volume(kit.read("Bag envelope.stl"))
    require(abs(measured - volume) < 0.001, "Mesh differs from projected volume by over 1 mL")
    require(f"Envelope {volume:.2f} L" in text[0], "Maker volume differs from the outlines")
    print(f"PASS Divide · DXF, stations and PDF match. Projected {volume:.6f} L, STL {measured:.6f} L.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kit", type=Path, nargs="?", default=Path(".test-output/bag-exports/divide-maker-kit.zip"))
    with ZipFile(parser.parse_args().kit) as archive:
        check(archive)
