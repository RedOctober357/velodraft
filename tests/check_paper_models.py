"""Compare the shipped Horst board and rocker samples in physical units.

Needs pypdf and ezdxf. Takes a Windows release ZIP or extracted Samples
folder. Reads the vector output directly without loading the native solver.
This is a regression check of these Letter exercises, not a general
PDF/CAD parser or verification of a physical printer.
"""
import argparse
import csv
import io
import math
from pathlib import Path
from zipfile import ZipFile

import ezdxf
from pypdf import PdfReader

MM = 25.4 / 72
EPS = 0.00002


def require(ok, message):
    if not ok:
        raise ValueError(message)


def xy(row, prefix=""):
    return float(row[prefix+"X mm"]), float(row[prefix+"Y mm"])


def plus(a, b):
    return a[0] + b[0], a[1] + b[1]


def minus(a, b):
    return a[0] - b[0], a[1] - b[1]


def multiply(left, right):
    a, b, c, d, e, f = left
    u, v, w, x, y, z = right
    return a*u+b*w, a*v+b*x, c*u+d*w, c*v+d*x, e*u+f*w+y, e*v+f*x+z


class Tile:
    """Accumulate transformed vector paths in mm, Y up. Read tile clip separately."""

    def __init__(self, page):
        matrix = (1, 0, 0, 1, 0, 0)
        stack, path, paths = [], [], []
        self.clip = None

        def point(x, y):
            a, b, c, d, e, f = matrix
            return ((x*a+y*c+e)*MM, (x*b+y*d+f)*MM)

        for args, cmd in page.get_contents().operations:
            if cmd == b"q":
                stack.append(matrix)
            elif cmd == b"Q":
                matrix = stack.pop()
            elif cmd == b"cm":
                matrix = multiply(tuple(map(float, args)), matrix)
            elif cmd == b"re":
                x, y, w, h = map(float, args)
                self.clip = point(x, y), point(x+w, y+h)
            elif cmd == b"m":
                path = [point(*args)]
            elif cmd == b"l":
                path.append(point(*args))
            elif cmd == b"c":
                # Independent cubic sampling for the support and area checks.
                p0, p1 = path[-1], point(*args[:2])
                p2, p3 = point(*args[2:4]), point(*args[4:])
                for i in range(1, 21):
                    t = i / 20
                    u = 1 - t
                    path.append(tuple(u**3*a + 3*u*u*t*b + 3*u*t*t*c + t**3*d
                                      for a, b, c, d in zip(p0, p1, p2, p3)))
            elif cmd in [b"S", b"B", b"s", b"f", b"b"] and path:
                paths.append(path)
                path = []
        self.paths = paths
        lines = [minus(p[1], p[0]) for p in paths if len(p) == 2]
        require(self.clip is not None, "Missing tile clip")
        require(any(abs(abs(x)-100) < EPS and abs(y) < EPS for x, y in lines),
                "Horizontal scale must be 100 mm")
        self.ruler_y = any(abs(x) < EPS and abs(abs(y)-50) < EPS for x, y in lines)
        self.circles = []
        for path in paths:
            if len(path) not in (81, 161):
                continue
            xs, ys = zip(*path)
            width, height = max(xs)-min(xs), max(ys)-min(ys)
            if abs(width-height) < EPS:
                self.circles.append((width, ((min(xs)+max(xs))/2, (min(ys)+max(ys))/2)))

    def visible(self, point):
        lo, hi = self.clip
        return all(min(a, b) <= x <= max(a, b) for a, b, x in zip(lo, hi, point))

    def marks(self, diameter):
        return [p for d, p in self.circles if abs(d-diameter) < EPS]

    def has(self, diameter, at):
        return any(math.dist(p, at) < EPS for p in self.marks(diameter))


def board_check(positions, document):
    poses = ("Extension", "Shock sag", "Bottom-out")
    rigid = {}
    for row in positions:
        if row["Pose"] == "Rigid card":
            rigid.setdefault(row["Pins"], {})[row["Point"]] = xy(row)
    require(set(rigid) == {"AB", "BCR", "DCF"}, "Unexpected rigid cards")
    expected, eyes = {}, {}
    for pose in poses:
        rows = [r for r in positions if r["Pose"] == pose]
        pts = {r["Point"]: xy(r) for r in rows}
        eyes[pose] = math.dist(pts["E"], pts["F"])
        require(all(abs(eyes[pose]-float(r["Eye spacing mm"])) < EPS for r in rows), "Eye length")
        for key, card in rigid.items():
            for pin in key:
                for other in key:
                    d = math.dist(pts[pin], pts[other])
                    require(abs(d-math.dist(card[pin], card[other])) < EPS, (key, pose, pin, other))
        expected[pose] = (7, pts["R"])
        for pin in "ADE":
            require(pin not in expected or math.dist(expected[pin][1], pts[pin]) < EPS,
                    f"Fixed pin {pin} moved")
            expected[pin] = (8.2, pts[pin])

    require(len(document.pages) == 14, "Expected 14 Letter board sheets")
    found = set()
    for page in document.pages[2:]:
        tile = Tile(page)
        if tile.marks(8.8):
            bb, = tile.marks(8.8)
            grid = [minus(((p[0]+q[0])/2, (p[1]+q[1])/2), bb)
                    for p, q in (line for line in tile.paths if len(line) == 2)
                    if abs(abs(p[0]-q[0])-2.6) < EPS]
            for axis in (0, 1):
                values = sorted(set(round(point[axis], 4) for point in grid))
                require(len(values) >= 4 and all(abs(b-a-50) < EPS for a, b in zip(values, values[1:])),
                        f"Check the printed 50 mm grid {values}")
            for key, (diameter, p) in expected.items():
                target = plus(bb, p)
                require(tile.has(diameter, target), f"Missing board center {key}")
                if tile.visible(target):
                    found.add(key)
            if tile.visible(bb):
                found.add("BB")
        elif tile.marks(3.2):
            base, = tile.marks(4.8)
            require(tile.visible(base), "Hidden shock gauge origin")
            for pose, length in eyes.items():
                end = plus(base, (length, 0))
                require(tile.has(3.2, end) and tile.visible(end), f"Shock gauge {pose}")
            found.add("EF")
        else:
            for key, card in rigid.items():
                for base in tile.marks(4.8):
                    if all(tile.has(4.8, plus(base, p)) for p in card.values()):
                        for pin, p in card.items():
                            if tile.visible(plus(base, p)):
                                found.add(key + "." + pin)
    required = set(expected) | {"BB", "EF"} | {k+"."+p for k in rigid for p in k}
    require(required == found, f"Missing printed positions {required - found}")
    print("PASS 3 poses, all visible board pins, 3 rigid cards, gauge stops and tile scale")


def opening_check(holes, corners, document, dxf):
    report = dxf.audit()
    require(not report.has_errors and not report.fixes, "CAD reader reported a file problem")
    model = list(dxf.modelspace())
    require(dxf.header.get("$INSUNITS") == 4, "DXF units must be mm")
    require(len(document.pages) == 5, "Expected five Letter plate sheets")
    for side, suffix, page in [("Drive", "DS", 3), ("Non-drive", "NDS", 4)]:
        tile = Tile(document.pages[page])
        require(tile.ruler_y, "Missing vertical 50 mm scale")
        seats = [r for r in holes if r["Plate side"] == side]
        arcs = [r for r in corners if r["Plate side"] == side]
        require(len(seats) == 3 and len(arcs) == 6, side+" centers and corners")
        require(all(not r["Holds"] and r["Status"] == "Mock-up only" for r in seats+arcs),
                side+" has a hold")
        prefix = "DCF_" + suffix + "_INSIDE_"
        bores = [e for e in model if e.dxf.layer == prefix+"THROUGH"]
        require(len(bores) == 3, side+" through holes")
        origin, = tile.marks(25)
        anchor, = [e.dxf.center for e in bores if abs(2*e.dxf.radius-25) < EPS]
        for seat in seats:
            local = xy(seat, "Inside face ")
            point = plus(origin, local)
            size = float(seat["Through diameter mm"])
            require(tile.visible(point) and tile.has(size, point), f"{side} paper bore {local}")
            if seat["Pocket diameter mm"]:
                require(tile.has(float(seat["Pocket diameter mm"]), point), "Printed pocket size")
            require(any(abs(e.dxf.radius*2-size) < EPS
                        and math.dist(minus(e.dxf.center, anchor), local) < EPS for e in bores),
                    f"{side} CAD bore {local}")
        cut, = [e for e in model if e.dxf.layer == prefix+"WINDOW_THROUGH"]
        require(cut.closed, side+" opening is not closed")
        curves = [e for e in cut.virtual_entities() if e.dxftype() == "ARC"]
        require(len(curves) == len(arcs), side+" DXF arc count")
        for arc in arcs:
            center = xy(arc, "Center ")
            radius = float(arc["R mm"])
            sweep = float(arc["CCW arc deg"])
            require(any(abs(e.dxf.radius-radius) < 1e-4
                        and math.dist(minus(e.dxf.center, anchor), center) < 1e-4
                        and abs((e.dxf.end_angle-e.dxf.start_angle) % 360-sweep) < 1e-4
                        for e in curves), side+" "+arc["Corner"])

        # Compare the area, perimeter and outline, independently of the PDF's
        # path start and traversal direction. Use D as local origin on each hand.
        area = float(arcs[0]["Area per opening mm² (repeated)"])
        perimeter = float(arcs[0]["Perimeter mm (repeated)"])

        def edges(path):
            return zip(path, path[1:]+path[:1])

        def length(path):
            return sum(math.dist(a, b) for a, b in edges(path))

        contour = min(tile.paths, key=lambda path: abs(length(path)-perimeter))
        require(abs(length(contour)-perimeter) < .015, "PDF perimeter")
        require(all(tile.visible(p) for p in contour), "Clipped opening")
        points = [minus(p, origin) for p in contour]
        signed = sum(x*v-y*u for (x, y), (u, v) in edges(points)) / 2
        require(abs(abs(signed)-area) < .08, "PDF area")
        for index in range(24):
            dx, dy = math.cos(index*math.pi/12), math.sin(index*math.pi/12)
            support = max(x*dx+y*dy for x,y in points)
            nominal = max(xy(a, "Center ")[0]*dx + xy(a, "Center ")[1]*dy + float(a["R mm"])
                          for a in arcs)
            require(abs(support-nominal) < .005, "PDF opening extents")
    print("PASS both plate hands, pocket and through diameters, 12 arcs and full-size PDF outlines")


def section_blocks(page):
    """Read filled, outlined rectangles in the section, in paper mm."""
    colors = {"cfdfef": "plate", "58677d": "head", "8470a9": "receiver",
              "e7ecf2": "bolt", "188379": "projection", "b8571e": "shim",
              "699d7a": "cap", "ef9a58": "spacer"}
    matrix = (1, 0, 0, 1, 0, 0)
    stack, path, blocks = [], [], []
    color = ""
    for args, cmd in page.get_contents().operations:
        if cmd == b"q":
            stack.append((matrix, color))
        elif cmd == b"Q":
            matrix, color = stack.pop()
        elif cmd == b"rg":
            color = "".join("%02x" % round(255*float(v)) for v in args)
        elif cmd == b"cm":
            matrix = multiply(tuple(map(float, args)), matrix)
        elif cmd in (b"m", b"l"):
            if cmd == b"m":
                path = []
            x, y = map(float, args)
            a, b, c, d, e, f = matrix
            path.append(((a*x+c*y+e)*MM, (b*x+d*y+f)*MM))
        elif cmd == b"B" and color in colors and len(path) == 4:
            xs, ys = zip(*path)
            blocks.append((colors[color], min(xs), max(xs), max(ys)-min(ys)))
    return blocks


def axle_check(rows, pdf):
    require(len(rows) == 6 and len(pdf.pages) == 8, "Axle exercise length")
    require(len(rows[0]) == 49, "Axle CSV header")
    indexes = {(r["Pivot"], r["Side"]): r for r in rows}
    require(abs(sum(float(r["Set weight g (once)"] or 0) for r in rows)-99.7) < EPS,
            "Weight must be counted once per station")
    # Independent dimensions from the three practice assemblies.
    for i, pivot in enumerate("DCF"):
        page = pdf.pages[i+3]
        text = " ".join(page.extract_text().split())
        require(pivot+" / Axle and shims" in text, "Wrong axle sheet")
        blocks = section_blocks(page)
        plate = [(low, high) for key, low, high, _ in blocks if key == "plate"]
        center = .5 * (min(low for low, _ in plate) + max(high for _, high in plate))
        scale = (max(high for _, high in plate)-center)/46  # 76 inside + two 8 plates
        require(.3 < scale < 1.2, "Invalid section scale")

        def rect(kind, start, end, height, count):
            x, y = sorted([center+scale*start, center+scale*end])
            hits = sum(key == kind and max(abs(low-x), abs(high-y), abs(h-scale*height)) < .002
                       for key, low, high, h in blocks)
            require(hits == count, f"{pivot} {kind} expected {count}, found {hits}")

        eye = pivot == "F"
        split = pivot == "C"
        for hand, sign in (("Drive", 1), ("Non-drive", -1)):
            row = indexes[pivot, hand]
            need = 23 if eye else 8.5 if split else 38-3-(29+sign*1.5)
            shims = sum(float(x) for x in row["Shim stack mm"].split(" + ") if x)
            base = float(row["Measured base mm"])
            require(need == float(row["Required mm"]) and abs(need-base-shims) < EPS,
                    f"{pivot} {hand} pack")
            require(f"{hand} {need:g} {base:g} {shims:g} {need:g} On size" in text, "Pack text")
            if pivot == "D":
                rect("projection", sign*35, sign*38, 1.5, 2)
                rect("spacer", sign*(29+sign*1.5), sign*(35-shims), 1.25, 2)
            if sign == -1 and not split:
                require(not row["Grip mm"] and row["Path"] == "Shared through bolt",
                        "Shared bolt listed twice")
                continue
            head = 36*sign if split else 47
            seat = 70.5*sign if split else -47
            direction = sign if split else -1
            grip = abs(seat-head)
            length = 44.5 if split else 104
            shank = 8 if eye else 15
            overlap = min(grip+9, length-2)-max(grip+1, length-15)
            require(float(row["Grip mm"]) == float(row["Measured grip mm"]) == grip, "Grip")
            require(float(row["Overlap mm"]) == float(row["Measured overlap mm"]) == overlap,
                    "Receiver overlap")
            require(float(row["To blind floor mm"]) == grip+10.5-length, "Floor clearance")
            contact = hand if split else "Through"
            for state in ("Drawing", "Measured"):
                require(f"{contact} {state} {grip:g} {overlap:g} 6 -1 0.5" in text, "Grip text")
            rect("head", head, head-direction*5, 14 if eye else 22, 1)
            rect("bolt", head, head+direction*length, shank, 1)
            rect("receiver", seat, seat+direction*11, 3, 2)
            rect("receiver", seat+direction*10.5, seat+direction*11, shank, 1)
    print("PASS 6 spacer rows, 4 bolt paths and receiver floors in 3 independent PDF sections")


def check(read):
    def table(stem):
        return list(csv.DictReader(read(stem+".csv").decode("utf-8-sig").splitlines()))

    def pdf(stem):
        return PdfReader(io.BytesIO(read(stem+"-Letter.pdf")))

    axle_check(table("Axle-stacks"), pdf("Axle-practice"))
    board_check(table("Horst-board"), pdf("Horst-board"))
    source = io.StringIO(read("Open-rocker.dxf").decode("cp1252"), newline=None)
    opening_check(table("Open-rocker"), table("Opening-corners"), pdf("Open-rocker"), ezdxf.read(source))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Release ZIP or its Samples folder")
    source = parser.parse_args().source
    if source.is_dir():
        check(lambda name: (source/name).read_bytes())
    else:
        with ZipFile(source) as archive:
            check(lambda name: archive.read("Velodraft/Samples/"+name))
