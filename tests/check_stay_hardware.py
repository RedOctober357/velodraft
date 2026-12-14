"""Audit the original RC20 practice bikes and all 24 joint sheets.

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
    return cut, min(hits), max(hits), edge


def check(read):
    lengths = []
    for name, plug in [("Hood", True), ("Socket", False)]:
        doc = json.loads(read("Example designs/"+name+" practice.velo"))
        verify(doc["version"] == 9 and len(doc["drawing"]["models"]) == 2, name)
        d = doc["design"]
        verify(len(d["hoods"]) == 4 and len(d["stayJoints"]) == 2, "End count")
        verify(not any(s["draft"] for s in d["hoods"]+d["stayJoints"]), "Unexpected draft")
        cut, short, long, margin = check_axis(d)
        lengths.append(long)
        print(name, f"near {short:.4f} mm, tip {long:.4f} mm, edge {margin:.4f} mm")
        for paper, size in [("A4", (210,297)), ("Letter", (215.9,279.4))]:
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
    print("Both hardtail examples, 24 sheets, both hands, independent cylinder intersections passed.")


if __name__ == "__main__":
    args = ArgumentParser()
    args.add_argument("source", type=Path)
    path = args.parse_args().source
    if path.is_dir():
        check(lambda name: (path/name).read_bytes())
    else:
        with ZipFile(path) as archive:
            check(lambda name: archive.read("Velodraft/"+name))
