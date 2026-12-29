"""Check the kids' starter ZIP against its exported coordinates and 3D models.

Run with Python 3.10 or later. No packages or running editor are needed.
Optionally supply complete GLBs exported with just the arch setting changed.
"""
from argparse import ArgumentParser
import csv
import json
import math
from pathlib import Path
import struct
from zipfile import ZipFile


def near(a, b, tolerance=0.01):
    if not abs(a - b) <= tolerance:
        raise AssertionError(f"Expected {b} within {tolerance}, found {a}")


def rows(blob):
    return list(csv.reader(blob.decode("utf-8-sig").splitlines()))[1:]


def positions(blob):
    """Read this editor's untransformed GLB position arrays in millimeters."""
    assert struct.unpack_from("<4sII", blob) == (b"glTF", 2, len(blob))
    length, kind = struct.unpack_from("<I4s", blob, 12)
    assert kind == b"JSON" and blob[24 + length:28 + length] == b"BIN\x00"
    scene = json.loads(blob[20:20 + length])
    data = memoryview(blob)[28 + length:]
    nodes = scene["nodes"]
    assert not any(k in node for node in nodes for k in ("matrix", "translation", "rotation", "scale"))
    parts = {}
    for group in nodes:
        for child in group.get("children", []):
            node = nodes[child]
            if "mesh" not in node:
                continue
            name = group["name"] + " / " + node["name"]
            assert name not in parts, name
            vertices = []
            for prim in scene["meshes"][node["mesh"]]["primitives"]:
                attr = scene["accessors"][prim["attributes"]["POSITION"]]
                view = scene["bufferViews"][attr["bufferView"]]
                assert attr["type"] == "VEC3" and attr["componentType"] == 5126
                assert view.get("byteStride", 12) == 12 and view["buffer"] == 0
                start = attr.get("byteOffset", 0) + view.get("byteOffset", 0)
                coords = struct.iter_unpack("<fff", data[start:start + 12 * attr["count"]])
                vertices.extend((x * 1000, y * 1000, z * 1000) for x, y, z in coords)
            assert vertices and all(math.isfinite(v) for p in vertices for v in p)
            parts[name] = vertices
    assert len(parts) == len(scene["meshes"])
    return parts


def check(kit, stem, wheelbase, diameter, length, rake, front, rear):
    xyz = {key: tuple(map(float, q)) for _, _, key, *q in rows(kit.read(stem + "-points.csv"))}
    geo = {r[2]: r[3] for r in rows(kit.read(stem + "-geometry.csv"))}
    parts = positions(kit.read(stem + ".glb"))
    span = xyz["front"][0] - xyz["rear"][0]
    near(span, wheelbase)
    near(span, float(geo["Wheelbase"]))
    for field, value in (("Fork axle to crown", length), ("Fork offset", rake)):
        near(float(geo[field]), value)
    near(math.dist(xyz["front"], xyz["crown"]), length)
    dx, dy, _ = [a - b for a, b in zip(xyz["htBottom"], xyz["htTop"])]
    theta = math.atan2(-dy, dx)
    near(math.degrees(theta), float(geo["Head angle"]))

    def project(p):
        return (p[0] - xyz["crown"][0]) * math.sin(theta) + (p[1] - xyz["crown"][1]) * math.cos(theta)

    near(project(xyz["front"]), rake)
    for end in ("Front", "Rear"):
        xs = [p[0] for p in parts[end + " wheel / Tire"]]
        near((max(xs) + min(xs)) / 2, xyz[end.lower()][0], 0.2)
        near(max(xs) - min(xs), diameter, 0.3)
    print(f"{stem} checked {len(parts)} parts, wheelbase {span:.3f}, fork {length}, offset {rake} mm")
    if stem == "balance12":
        assert {"Fork / Arch", "Brakes / Front rotor", "Frame / BB shell"}.isdisjoint(parts)
        assert not any(part.startswith("Drivetrain /") for part in parts)
        ground = xyz["rear"][1] - diameter / 2
        near(xyz["saddle"][1] - ground, float(geo["Saddle above ground"]))
        near(xyz["footContact"][1], ground)
        pad = parts["Frame / Footrest envelope"]
        near(max(p[1] for p in pad), 0)
        for axis, field in enumerate(["Footrest length", "Footrest depth", "Footrest width"]):
            column = [p[axis] for p in pad]
            near(max(column) - min(column), float(geo[field]))
        return
    assert geo["Fork arch"] == "rear"

    def center_band(mesh):
        return [project(p) for p in mesh["Fork / Arch"] if abs(p[2]) < 2.5]

    assert max(center_band(parts)) < 0
    if rear:
        assert positions(rear.read_bytes()) == parts, "Rear differs from Auto"
        print("Auto and Rear match at every vertex")
    if front:
        other = positions(front.read_bytes())
        assert other.keys() == parts.keys()
        changed = [key for key in parts if parts[key] != other[key]]
        assert changed == ["Fork / Arch"], changed
        assert min(center_band(other)) > 0
        print("Only the arch changes when switched to Front")


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Enable Python assertions to check the exported files.")
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--front", type=Path)
    parser.add_argument("--rear", type=Path)
    args = parser.parse_args()
    with ZipFile(args.archive) as source:
        assert source.testzip() is None
        check(source, "balance12", 612, 315, 210, 29, None, None)
        check(source, "charger16", 778.6, 415, 325, 38, args.front, args.rear)
