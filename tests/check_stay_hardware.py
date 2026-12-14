"""Audit the practice bikes, 24 joint sheets and 16 hardware check sheets.

This test reads finished files. It independently intersects a round
chainstay with the hood in 3D without calling the application's solver.
Usage: python tests/check_stay_hardware.py path/to/Windows.zip
An unpacked Velodraft folder also works. Requires pypdf.
"""
from argparse import ArgumentParser
from io import BytesIO
import json
import math
from pathlib import Path
import re
from zipfile import ZipFile

from pypdf import PdfReader


def verify(condition, label):
    if not condition:
        raise ValueError(label)


def near(actual, wanted, tol=.00055):
    verify(math.isfinite(actual) and abs(actual-wanted) <= tol,
           f"{actual} vs {wanted} (tolerance {tol})")


def number(text, label):
    m = re.search(re.escape(label)+r"\s+(-?[0-9.]+)", text)
    verify(m, f"Missing {label}")
    return float(m[1])


def check_axis(design):
    g = design["g"]
    spec = next(s for s in design["stayJoints"] if s["id"] == "cs")
    pad = next(p for p in design["hoods"] if p["id"] == "cs")
    tube = design["tubes"]["cs"]
    verify(g["yokeFixed"] and not g["yokePitch"] and not tube["bends"], "Expected the straight test CS")
    near(tube["h"], tube["w"])
    angle = math.radians(spec["axis"]["elevation"])
    side = math.radians(spec["axis"]["splay"])
    e, f, a, b = math.cos(angle), math.sin(angle), math.cos(side), math.sin(side)
    # Forward X, upward Y, drive Z. Origin is the physical square cut.
    axis = (-e*a, f*a, b)
    tangent = (f, e, 0)
    radial = (e*b, -f*b, a)
    face = [-g["yokeLength"], g["yokeRise"], g["yokeWidth"]]
    delta = spec["gap"] if spec["kind"] == "plug" else spec["gap"]-spec["depth"]
    cut = [x+delta*v for x, v in zip(face, axis)]
    hood = (-math.sqrt(g["chainstay"]**2-g["drop"]**2)+pad["x"], g["drop"]+pad["y"])
    r = pad["od"]/2
    radii = tube["w"]/2
    aa = axis[0]**2+axis[1]**2
    hits, z = [], []
    # The solver samples 720 stations. An independent finer mesh avoids
    # relying on matching its choice of seam or indexing convention.
    for step in range(14400):
        phi = math.tau*step/14400
        c, s = radii*math.cos(phi), radii*math.sin(phi)
        x, y, out = [cut[i]+tangent[i]*c+radial[i]*s for i in range(3)]
        x, y = x-hood[0], y-hood[1]
        dot = x*axis[0]+y*axis[1]
        root = dot*dot-aa*(x*x+y*y-r*r)
        verify(root > 0, "Contour escapes the cylinder")
        d = (-dot-math.sqrt(root))/aa
        hits.append(d)
        z.append(out+axis[2]*d)
    lo = g["hubWidth"]/2+pad["inner"]
    edge = min(min(z)-lo, lo+pad["width"]-max(z))
    x,y = cut[0]-hood[0], cut[1]-hood[1]
    dot = x*axis[0]+y*axis[1]
    length = (-dot-math.sqrt(dot*dot-aa*(x*x+y*y-r*r)))/aa
    axle = [-math.sqrt(g["chainstay"]**2-g["drop"]**2),g["drop"],g["hubWidth"]/2]
    landing = [c+length*u-origin for c,u,origin in zip(cut,axis,axle)]
    return cut, min(hits), max(hits), edge, landing

def pdf_paths(page):
    """Return transformed PDF vertices, in mm measured from the top left."""
    stack = []
    matrix = (1, 0, 0, 1, 0, 0)
    paths = []
    for args, op in page.get_contents().operations:
        a, b, c, d, e, f = matrix
        if op == b"q":
            stack.append(matrix)
        elif op == b"Q":
            matrix = stack.pop()
        elif op == b"cm":
            i, j, k, l, x, y = map(float, args)
            matrix = (a*i+c*j, b*i+d*j, a*k+c*l, b*k+d*l, a*x+c*y+e, b*x+d*y+f)
        elif op in (b"m", b"l", b"c"):
            if op == b"m":
                paths.append([])
            x, y = map(float, args[-2:])
            u, v = a*x+c*y+e, b*x+d*y+f
            paths[-1].append((u*25.4/72, (float(page.mediabox.height)-v)*25.4/72))
    verify(not stack, "Unbalanced PDF graphics state")
    return paths


def full_size(doc, file, size, cut, landing):
    """Read the graphics, independently of text labels or the UI preview."""
    pdf = PdfReader(BytesIO(file))
    verify(len(pdf.pages) == 4, "Expected a pair of dropouts and a pair of yokes")
    g = doc["design"]["g"]
    spec = doc["design"]["stayJoints"][0]
    for i, page in enumerate(pdf.pages):
        w, h = [float(x)*25.4/72 for x in (page.mediabox.width, page.mediabox.height)]
        for measured, wanted in zip(sorted([w, h]), size):
            near(measured, wanted, .01)
        sign = 1 if i % 2 == 0 else -1
        yoke = i >= 2
        label = ("Yoke" if yoke else "Dropout")+" check / "+("Drive" if sign == 1 else "Non-drive")
        text = " ".join(page.extract_text().split())
        verify(label in text and "REFERENCE" in text and "1:1" in text, label)
        verify("Outboard "+("below" if sign == 1 else "above") in text, "Plan orientation")
        verify(text.count("Front right") == (2 if sign == 1 else 1), "Outside-face orientation")
        paths = pdf_paths(page)
        for p in paths:
            verify(all(0 <= x <= w and 0 <= y <= h for x, y in p), "Drawn off sheet")
        for horizontal, size_mm in [(True, 100), (False, 50)]:
            verify(any(len(p) == 2 and abs(math.dist(*p)-size_mm) < .001 and
                       abs(p[0][int(horizontal)]-p[1][int(horizontal)]) < .001 for p in paths), "Print scale")
        rings = []
        for p in paths:
            if len(p) < 5 or math.dist(p[0], p[-1]) > .001:
                continue
            x, y = zip(*p)
            if abs(max(x)-min(x)-max(y)+min(y)) < .002:
                rings.append(((max(x)-min(x))/2, ((min(x)+max(x))/2, (min(y)+max(y))/2)))
        zeros = sorted((center for radius, center in rings if abs(radius-.43)<.001), key=lambda p:p[1])
        verify(len(zeros) == 2, "Missing physical datums")
        def mark(radius, at):
            verify(any(abs(r-radius) < .002 and math.dist(pos, at) < .003 for r, pos in rings),
                   f"Missing {radius} mm ring at {at}")
        face = (-g['yokeLength'], g['yokeRise'], g['yokeWidth'])
        for top, (x, y) in enumerate(zeros):
            def at(p):
                return (x+p[0], y+sign*p[2]) if top else (x+sign*p[0], y-p[1])
            if yoke:
                mark(1.55, at(face))
                mark(.65, at(cut))
                # The opposite physical end of the plug or socket must
                # sit exactly one axial length from the shoulder or mouth.
                t = spec["depth"] * (1 if spec["kind"] == "plug" else -1)
                s = math.radians(spec['axis']['splay'])
                a = math.radians(spec['axis']['elevation'])
                u = [-math.cos(a)*math.cos(s), math.sin(a)*math.cos(s), math.sin(s)]
                end = at([c+t*d for c, d in zip(face, u)])
                start, finish = (at(face), end) if t > 0 else (end, at(face))
                verify(any(len(p)==2 and math.dist(start,p[0])<.002 and
                           math.dist(finish,p[-1])<.002 for p in paths), "Wrong projection of axis")
            else:
                mark(.7, at(landing))
                if not top:
                    mark(g["rearAxle"]/2, (x,y))
                    # The test part has a common, 180-degree outer surface.
                    for position in [(36,18,0), (36,-18,0)]:
                        verify(any(math.dist(at(position), p[0])<.003 or math.dist(at(position), p[-1])<.003
                               for p in paths), "Missing end of hood")
                else:
                    for lateral in (-14,11):
                        verify(any(math.dist(at((54,0,lateral)), p[0])<.003 or
                                   math.dist(at((54,0,lateral)), p[-1])<.003 for p in paths),
                               "Missing axial limit of hood")




def check(read):
    lengths = []
    for name, plug in [("Hood", True), ("Socket", False)]:
        doc = json.loads(read("Example designs/"+name+" practice.velo"))
        verify(doc["version"] == 9 and len(doc["drawing"]["models"]) == 2, name)
        d = doc["design"]
        verify(len(d["hoods"]) == 4 and len(d["stayJoints"]) == 2, "End count")
        verify(not any(s["draft"] for s in d["hoods"]+d["stayJoints"]), "Unexpected draft")
        cut, short, long, margin, landing = check_axis(d)
        lengths.append(long)
        print(name, f"near {short:.4f} mm, tip {long:.4f} mm, edge {margin:.4f} mm")
        for paper, size in [("A4", (210,297)), ("Letter", (215.9,279.4))]:
            full_size(doc, read(f"Samples/{name}-check-{paper}.pdf"), size, cut, landing)
            pdf = PdfReader(BytesIO(read(f"Samples/{name}-practice-{paper}.pdf")))
            verify(len(pdf.pages) == 6, "Missing hand or tube")
            for i, page in enumerate(pdf.pages):
                for side, dim in zip([page.mediabox.width, page.mediabox.height], size):
                    near(float(side)*25.4/72, dim, .03)
                text = " ".join(page.extract_text().split())
                verify("HOLD" not in text and "samples miss" not in text, text[:90])
                if i not in (1, 3):
                    verify("Reference matches 720 samples" in text and "720 / 720" in text, "Hood comparison")
                    near(number(text, "Hood OD / saw"), 36)
                    if i in (0, 2):
                        near(number(text, "Nearest edge margin"), margin, .0015)
                        verify("inboard" in text, "Ambiguous lateral unit")
                    continue
                verify("No hole saw" in text and "Reference matches 480 samples" in text, "Square setup")
                near(number(text, "Straight available"), short, .0015)
                near(number(text, "Tip to tip on tube"), long, .0015)
                near(number(text, "Clearance on diameter"), .16 if plug else .2)
                near(number(text, "Overlap from cut"), 18 if plug else 14)
                near(number(text, "Difference"), 0)
                values = re.search(r"Square cut ([-\d.]+) / ([-\d.]+) / ([-\d.]+)", text)
                verify(values, "No square end coordinates")
                for j, v in enumerate(values.groups()):
                    near(float(v), -cut[j] if i == 3 and j == 2 else cut[j])
                verify("X / F / rise / out" in text, "Merged datums")
    near(lengths[1]-lengths[0], 14, .001)
    print("Both hardtail examples, 24 setups and 16 true-size sheets, both hands, independent cylinder intersections passed.")


if __name__ == "__main__":
    args = ArgumentParser()
    args.add_argument("source", type=Path)
    path = args.parse_args().source
    if path.is_dir():
        check(lambda name: (path/name).read_bytes())
    else:
        with ZipFile(path) as archive:
            check(lambda name: archive.read("Velodraft/"+name))
