"""Reconstruct the Horst practice worksheet using only the Python standard library.

Pass the portable ZIP or its Samples/Horst-curves.csv. This test uses the
instant center and a common pitch-circle tangent. It shares no solver code
with the application's force calculation. It applies to the shipped starter
with a direct upper chain, carrier brake, extended fork and constant CG height.
"""
import argparse
import cmath
import csv
import io
import math
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile


def cross(a, b):
    return (a.conjugate() * b).imag


def intersect(a, b, c, d):
    return a + (b - a) * (cross(c - a, d - c) / cross(b - a, d - c))


def read_rows(source):
    if source.suffix.lower() == ".zip":
        with ZipFile(source) as z:
            data = z.read("Velodraft/Samples/Horst-curves.csv")
    else:
        data = source.read_bytes()
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))


def verify(rows):
    if len(rows) != 401:
        raise ValueError("Expected 401 positions of Horst practice")
    gears = (10, 12, 14, 16, 18, 21, 24, 28, 32, 38, 44, 52)
    errors = defaultdict(list)
    for index, row in enumerate(rows):
        def number(key):
            n = float(row[key])
            if not math.isfinite(n):
                raise ValueError(f"Nonfinite {key} at position {index}")
            return n

        def pivot(name):
            return complex(number(f"pivot_{name}_x_mm"), number(f"pivot_{name}_y_mm"))

        def check(name, predicted, given):
            error = abs(predicted - given)
            if not math.isfinite(error) or error > 1e-5:
                raise ValueError(f"Position {index}, {name}, expected {predicted}, read {given}")
            errors[name].append(error)

        for key, expected in (("layout", "horst"), ("chain_route", "direct"),
                              ("brake", "carrier"), ("ground", "level"),
                              ("CG_model", "constant"), ("fork_reference", "extended")):
            if row[key] != expected:
                raise ValueError(f"Position {index} requires {key} = {expected}")
        a, b, c, d, e, f = map(pivot, "ABCDEF")
        rear = complex(number("axle_x [mm]"), number("axle_y [mm]"))
        rr, fr = number("rear_radius_mm"), number("front_radius_mm")
        h, pitch = number("CG_height_mm"), number("chain_pitch_mm")
        check("CG height (mm)", 1100, h)
        check("front teeth", 32, number("ring_T"))
        check("rear teeth", 21, number("cog_T"))
        check("fork (mm)", 0, number("fork [mm]"))
        check("sample spacing (mm)", index * 55 / 400, number("shock [mm]"))
        check("stroke (mm)", 55, number("rated_stroke_mm"))
        check("stroke fraction (%)", index / 4, number("shockPercent"))
        check("eye distance (mm)", 210 - number("shock [mm]"), abs(e - f))
        check("eye readout (mm)", abs(e - f), number("eye [mm]"))
        check("gear pitch (mm)", 12.7, pitch)
        check("front radius (mm)", 372, fr)
        check("rear radius (mm)", 372, rr)

        members = (a-b, b-c, b-rear, c-rear, c-d, d-f, c-f)
        if index == 0:
            check("initial rear (mm)", complex(-455, 12), rear)
            check("initial wheelbase (mm)", 1225.986696, number("wheelbase_mm"))
            front = rear + complex(number("wheelbase_mm"), fr - rr)
            lengths = list(map(abs, members))
            fixed = (a, d, e)
            top = rear
        for vector, length in zip(members, lengths):
            check("rigid length (mm)", length, abs(vector))
        for p, q in zip((a, d, e), fixed):
            check("frame pivot (mm)", p, q)
        check("vertical travel (mm)", (rear - top).imag, number("travel [mm]"))
        check("axle displacement (mm)", (rear - top).real, number("dx [mm]"))
        check("center change (mm)", abs(rear) - abs(top), number("center [mm]"))
        check("travel fraction (%)", 100 * (rear - top).imag / 139.86497211888,
              number("travelPercent"))

        # Complex numbers represent XY vectors. Dividing by ground rotates
        # the whole bike until the two contact patches share a horizontal.
        wheelbase = math.sqrt(abs(front - rear)**2 - (fr - rr)**2)
        ground = (front - rear) / complex(wheelbase, fr - rr)
        check("wheelbase (mm)", wheelbase, number("wheelbase_mm"))
        check("pitch (degrees)", -math.degrees(cmath.phase(ground)), number("pitch_deg"))
        check("BB height (mm)", rr - (rear / ground).imag, number("bb_height_mm"))
        center = intersect(a, b, c, d)
        check("instant center (mm)", center, complex(number("ic_x [mm]"), number("ic_y [mm]")))

        # For a unit rocker rotation, C fixes the angular speed of the
        # carrier. Project F's speed along the shock to find compression.
        rear_speed = (rear - center) * (c - d) / (c - center) * 1j
        eye_speed = (f - d) * 1j
        compression = -(eye_speed * (f - e).conjugate()).real / abs(f - e)
        check("vertical leverage", rear_speed.imag / compression, number("lr"))

        def project(point):
            axis = (point - rear) / ground
            return 100 * (axis.imag + rr) * wheelbase / (axis.real * h)

        def radius(teeth):
            return pitch / (2 * math.sin(math.pi / teeth))

        def squat(teeth):
            # Upper external tangent from rear cog to ring centered at BB.
            sprocket, ring = radius(teeth), radius(32)
            k = (sprocket - ring) / abs(rear)
            normal = (-rear / abs(rear)) * complex(k, math.sqrt(1 - k*k))
            return project(intersect(rear, center, rear + normal * sprocket, normal * ring))

        check("anti-rise (pp)", project(center), number("rise [%]"))
        check("anti-squat (pp)", squat(21), number("squat [%]"))
        for gear in gears:
            check("cassette (pp)", squat(gear), number(f"AS_{gear}T_pct"))

    for name, values in errors.items():
        print(f"{name:<23} {len(values):5} comparisons    max error {max(values):.3g}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    verify(read_rows(parser.parse_args().source))
