"""Read physical units from the synthetic paired-arm exports.

Run with the portable package or its Samples folder. Check the actual
PDF curves against the raw blank and the outside of each cylinder,
including their direction when wrapped on the opposite end. Compare
the projected contacts with the separate DXF drawing.
"""
import argparse
import csv
import io
import math
import struct
from pathlib import Path
from zipfile import ZipFile

import ezdxf
from pypdf import PdfReader
from check_paper_models import Tile, minus, require


def close(a, b, label, eps=0.002):
    require(abs(a-b) <= eps, f"{label}: {a} versus {b}")


def check(rows, pdf, cad):
    arms = [r for r in rows if r["Record"] == "Tube"]
    require(len(arms) == 4 and len(pdf.pages) == 16, "Expect four 4-page records")
    require(len(rows) == 18, "Tube, bend, and end records")
    geom = {}
    for entity in cad.modelspace():
        geom.setdefault(entity.dxf.layer, []).append(entity)
    points = 0
    for index, arm in enumerate(arms):
        name, side = arm["Arm"], arm["Hand"]
        key = name+("_D" if side == "Drive" else "_N")
        pair = [r for r in rows if r["Arm"] == name and r["Hand"] == side]
        cuts = [r for r in pair if r["Record"] == "End"]
        bends = [r for r in pair if r["Record"] == "Bend"]
        require(len(cuts) == 2 and len(bends) == (2 if name == "AB" else 1), "Unexpected member")
        require(arm["Status"] == "Mock-up", "Two finite targets required")
        header = pdf.pages[index*4].extract_text()
        require(name in header and side in header, "Handed mill card")
        sheets = [Tile(pdf.pages[index*4+j]) for j in (1, 2)]
        wraps = Tile(pdf.pages[index*4+3])
        lead = float(arm["Lead mm"])
        radius = float(arm["OD mm"])/2
        length = float(arm["Developed mm"])
        total = float(arm["Blank mm"])
        close(total, length+lead+float(arm["Tail mm"]), "Extensions")
        seen = set()
        for sheet in sheets:
            pivots = sheet.marks(2)
            require(len(pivots) == 4, "Four projected axes")
            for i, pivot in enumerate(pivots):
                if sheet.visible(pivot):
                    seen.add(("axis", i))
            close(math.dist(*pivots[:2]), float(arm["Pivot line mm"]), "Projected spacing")
            close(math.dist(*pivots[2:]), float(arm["3D chord mm"]), "Lateral spacing")
            close(pivots[3][1]-pivots[2][1], abs(float(cuts[1]["Pivot Z"]))-abs(
                float(cuts[0]["Pivot Z"])), "Lateral orientation")
            strip, = [p for p in sheet.paths if len(p) == 4 and abs(p[1][0]-p[0][0]-total) < .002]
            x, y = strip[0]
            for i, v in enumerate(strip):
                if sheet.visible(v):
                    seen.add(("corner", i))
            def line(dx, start, end):
                return any(len(p) == 2 and math.dist((x+dx, y+start), p[0]) < .002 and
                           math.dist((x+dx, y+end), p[1]) < .002 for p in sheet.paths)
            for j, at in enumerate((lead, lead+length)):
                require(line(at, 2, -16), "Pivot axis on raw stock")
                if sheet.visible((x+at, y)):
                    seen.add(("line", j))
            for j, bend in enumerate(bends):
                start = float(bend["Start from raw mm"])
                end = float(bend["End from raw mm"])
                require(line(start, 3, -15) and line(end, 1, -14), "Printed arc interval")
                close(end-start, math.radians(float(bend["Finished turn deg"]))*float(bend["CLR mm"]),
                      "Arc length from printed marks")
                for h, dx in enumerate([start, end]):
                    if sheet.visible((x+dx, y)):
                        seen.add(("bend", j, h))
            bands = [p for p in sheet.paths if len(p) > 300]
            require(len(bands) == 4, "Profile contacts")
            for j, view in enumerate(["SIDE", "OUT"]):
                base = key+"_"+view
                axis, = geom[base+"_CENTER"]
                centerline = axis.get_points("xy")
                for k in (0, 1):
                    delta = minus(centerline[-k], centerline[0])
                    offset = minus(pivots[j*2+k], pivots[j*2])
                    close(math.dist(delta, offset), 0., "DXF centerline displacement")
                    face = base+"_"+name[k]
                    if view == "SIDE":
                        boss, = geom[face+"_FACE"]
                        close(2*boss.dxf.radius, float(cuts[k]["Saw OD mm"]), "Support diameter")
                    edge, = geom[face+"_CONTACT"]
                    outline = bands[j*2+k]
                    # The DXF writer consolidates coincident neighbors
                    # and uses the closed flag for the duplicated seam.
                    require(edge.closed, "DXF contact closure")
                    samples = [minus(v, centerline[0]) for v in edge.get_points("xy")]
                    marks = [minus(v, pivots[j*2]) for v in outline[:-1]]
                    # Match in order, allowing only sub-micron duplicate vertices.
                    positions = {-1}
                    for at, target in enumerate(marks):
                        positions = {k for last in positions for k in (last+1, last)
                                     if 0 <= k < len(samples) and k >= at-(len(marks)-len(samples))
                                     and math.dist(samples[k], target) < .0015}
                        require(positions, f"{face} DXF relative to printed contact at {at}")
                    require(len(samples)-1 in positions, "Unexpected extra DXF contact points")
        require(len(seen) == 10+2*len(bends), "Clipped marks or axes")

        edges = [p for p in wraps.paths if len(p) >= 361]
        require(len(edges) == 2, "Two end wraps")
        for i, (cut, edge) in enumerate(zip(cuts, edges)):
            top = edge[0][1]
            require(all(wraps.visible(p) for p in edge), "Clipped wrap")
            close(top-edge[-1][1], 2*math.pi*radius, "Circumference")
            close(edge[0][0], edge[-1][0], "Closed seam")
            axis, = [p[0][0] for p in wraps.paths if len(p) == 2 and abs(p[0][1]-top-1) < .002 and
                     abs(p[1][1]-edge[-1][1]+1) < .002 and abs(p[1][0]-p[0][0]) < .002]
            trim = [(x-axis)*(1-2*i) for x, _ in edge]
            close(min(trim), float(cut["Tip from axis mm"]), "Long tip")
            close(max(trim), float(cut["Root from axis mm"]), "Root")
            tilt = math.radians(float(cut["Off square deg"]))
            if cut["Direction"] == "Straight drops right":
                tilt = -tilt
            single, double = (math.radians(float(cut[k+" CW deg"])) for k in ["Single", "Double"])
            sign = 1 if side == "Drive" else -1
            z = abs(float(cut["Pivot Z"]))
            lateral = []
            # Feed into the blank, using both independent stripe readings.
            # The plotted arc coordinate must increase DOWN on both pieces.
            for d, (_, y) in zip(trim, edge):
                phi = (top-y)/radius
                a, b = radius*math.cos(phi), radius*math.sin(phi)
                up = math.cos(single)*a+math.cos(double)*b
                fore = math.sin(single)*a+math.sin(double)*b
                length_side = d*math.cos(tilt)-up*math.sin(tilt)
                center = z+sign*(d*math.sin(tilt)+up*math.cos(tilt))
                lateral.append(center)
                close(math.hypot(length_side, fore), float(cut["Saw OD mm"])/2,
                      "Rewrapped edge on the cylindrical face", .003)
                points += 1
            mid, half = float(cut["Target from center mm"]), float(cut["Target width mm"])/2
            close(min(lateral)-mid+half, float(cut["Inboard room mm"]), "Inboard margin")
            close(mid+half-max(lateral), float(cut["Outboard room mm"]), "Outboard margin")
    print(f"PASS {points} paper edge samples, 8 end wraps, 6 indexed bends, 4 raw blanks and both DXF projections")


def guide_check(rows, data, packet):
    """Reconstruct the sample's eight STL rims using the CSV mill frames."""
    with ZipFile(io.BytesIO(data)) as archive:
        names = archive.namelist()
        require(len(names) == len(set(names)) == 26, "Expected eight split guide folders")
        cards = PdfReader(io.BytesIO(archive.read("Workshop.pdf")))
        require(len(cards.pages) == 4, "One card per tube")
        combined = [page.extract_text() for page in packet.pages]
        for j, row in enumerate(r for r in rows if r["Record"] == "End"):
            code, hand, joint = row["Arm"], row["Hand"], row["End at saw"]
            finish = row["Index"] == "2"
            position = "Finish" if finish else "Start"
            label = code+("N" if hand == "Non-drive" else "D")+" "+joint
            folder = "Arm-"+label.replace(" ", "-")
            prefix = f"Guides/{folder}/"
            note = archive.read(prefix+"Placement.txt").decode("utf8")
            page = cards.pages[j//2].extract_text()
            r, big = float(row["OD mm"])/2, float(row["Saw OD mm"])/2
            back = float(row["Root from axis mm"])+30
            raw = float(row["Lead mm"])+(float(row["Developed mm"])-back if finish else back)
            stamp = "Raised ID "+label
            mark = f"{raw:.2f}".rstrip("0").rstrip(".")+" mm from"
            require(stamp in note and stamp in page and mark in page and mark in note, "Stock references")
            require(sum(stamp in p and mark in p for p in combined) == 1, "Packet placement")
            require(("Two" if finish else "One")+" base band" in note, "Start / finish bands")
            angles = [math.radians(float(row[k+" CW deg"])) for k in ("Single", "Double")]
            tilt = math.radians(float(row["Off square deg"]))
            if row["Direction"] == "Straight drops right":
                tilt = -tilt
            rim = {}
            for part in ("datum", "reverse"):
                blob = archive.read(prefix+folder+"-"+part+".stl")
                title = f"Arm-{code}-{hand}-{position}-{joint}-tracing-guide-{part} | mm"
                require(title.encode() in blob[:80], "Handed STL title")
                require(84+50*int.from_bytes(blob[80:84], "little") == len(blob), "Binary triangle count")
                edges = set()
                vertices = set()
                for tri in struct.iter_unpack("<12fH", blob[84:]):
                    a, b, c = tri[3:6], tri[6:9], tri[9:12]
                    for p, q in ((a,b), (b,c), (c,a)):
                        require(p != q and (p, q) not in edges, "Manifold guide triangles")
                        edges.add((p, q))
                    vertices.update((a, b, c))
                require(all((q, p) in edges for p, q in edges), "Closed guide half")
                require(min(p[2] for p in vertices) == 0, "Flat guide base")
                for x, y, z in vertices:
                    if abs(math.hypot(x, y)-r-.25) > .00001:
                        continue
                    angle = math.atan2(-x if finish else x, y)
                    key = round(math.degrees(angle)*2) % 720
                    rim[key] = max(z, rim.get(key, 0))
            require(len(rim) == 720, "Complete bore")
            for key, z in rim.items():
                phi = math.radians(key/2)
                a, b = r*math.cos(phi), r*math.sin(phi)
                up = math.cos(angles[0])*a+math.cos(angles[1])*b
                fore = math.sin(angles[0])*a+math.sin(angles[1])*b
                axial = (back-z)*math.cos(tilt)-up*math.sin(tilt)
                close(math.hypot(axial, fore), big, "Guide projects onto saw", .00002)
    print("PASS 16 closed STL halves, 5760 rim samples, raw marks, bands, cards and combined packet")


def job_check(rows, read):
    """Check the combined work packet independently of the layout engine."""
    stock = list(csv.DictReader(read("Moving-arm-stock.csv").decode("utf-8-sig").splitlines()))
    parts = [r for r in stock if r["Start on bar mm"]]
    require(len(stock) == 7 and len(parts) == 4, "Four moving blanks plus three unassigned main tubes")
    samples = [r for r in rows if r["Record"] == "Tube"]
    for paper in ("Letter", "A4"):
        source = PdfReader(io.BytesIO(read("Moving-arms-"+paper+".pdf")))
        doc = PdfReader(io.BytesIO(read("Moving-arm-job-"+paper+".pdf")))
        require(len(doc.pages) == 30, "Whole arm job")
        number = {page.indirect_reference.idnum: n for n, page in enumerate(doc.pages, 1)}
        for i, page in enumerate(doc.pages):
            refs = [link.get_object() for link in page.get("/Annots", [])]
            dests = [number[obj["/Dest"][0].idnum] for obj in refs]
            require(dests == ([2, 3, 5, 7, 13, 19, 25] if not i else [1]), "Packet navigation")
        cover = doc.pages[0].extract_text()
        layout = doc.pages[3].extract_text()
        require("2 bars 3 unresolved" in cover and "Layout kerf 2.13 mm" in layout, "Rack status")
        require("Portrait" in doc.pages[4].extract_text() and
                "Landscape" in doc.pages[5].extract_text(), "Both calibration pages")
        finish = 0
        for i, (stock_row, arm) in enumerate(zip(parts, samples)):
            code, hand = arm["Arm"], arm["Hand"]
            a, b = code
            label = code + ("D" if hand == "Drive" else "N")
            order = (b + " -> " + a) if i in (0, 3) else (a + " -> " + b)
            offset = 6 + i*6
            traveler = doc.pages[offset].extract_text()
            require("SHOP-19-"+label in traveler and "Mill "+order in traveler and
                    "Raw "+a+" zero" in traveler, "Raw edge remains fixed after swapping ends")
            require(stock_row["Tube"] == code+" · "+hand and stock_row["Feed end"] == a and
                    stock_row["Start letter"] == a and stock_row["Finish letter"] == b, "Hand and stock labels")
            kerf = float(stock_row["Layout kerf mm"])
            raw = float(stock_row["Blank mm"])
            start = float(stock_row["Start on bar mm"])
            close(kerf, math.ceil(float(stock_row["Kerf mm"])*100)/100, "Conservative kerf")
            close(raw, math.ceil(float(arm["Blank mm"])*100)/100, "Rough cut rounds up")
            close(raw, float(arm["Rough cut mm"]), "Arm table and rack agree")
            close(start, finish+kerf if i%2 else 0, "Start measured from usable edge")
            finish = float(stock_row["Finish on bar mm"])
            close(finish-start, raw, "Actual assigned length")
            require(f"{a} {start:.2f} {b} {finish:.2f} {raw:.2f}" in layout and
                    f"Rough cut {raw:.2f} mm" in traveler, "Cut map and work traveler agree")
            if i%2:
                require(f"Remnant {990-finish-kerf:.2f}" in layout, "Remnant accounts for the tail cut")
            for j in range(3):
                src = Tile(source.pages[i*4+1+j])
                page = doc.pages[offset+3+j]
                actual = Tile(page)
                require(src.clip == actual.clip and src.paths == actual.paths,
                        "Combining sheets changed the physical strip or wrap")
                require("PRINT 100%" in page.extract_text(), "Scale reminder on each template")
        print("PASS", paper, "30 sheets, 36 links, 4 ordered travelers, 2 bars and 12 exact 1:1 template pages")


def check_source(read):
    rows = list(csv.DictReader(read("Moving-arms.csv").decode("utf-8-sig").splitlines()))
    cad = ezdxf.read(io.StringIO(read("Moving-arms.dxf").decode("cp1252"), newline=None))
    for paper in ("Letter", "A4"):
        pdf = PdfReader(io.BytesIO(read("Moving-arms-"+paper+".pdf")))
        check(rows, pdf, cad)
    packet = PdfReader(io.BytesIO(read("Moving-arm-packet-Letter.pdf")))
    guide_check(rows, read("Moving-arm-guides.zip"), packet)
    job_check(rows, read)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    source = parser.parse_args().source
    if source.is_dir():
        check_source(lambda path: (source/path).read_bytes())
    else:
        with ZipFile(source) as z:
            check_source(lambda path: z.read("Velodraft/Samples/"+path))
