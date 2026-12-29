"""Compare both pages of the exported As built PDF with the CSV from tests/as-built.mjs.

Run after node tests/as-built.mjs with Python and pypdf. The synthetic Cobra
example fixes the BB drop while allowing the riding angles to change.
"""
import argparse
import csv
from itertools import product
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile

from pypdf import PdfReader


def check(directory):
    stem = directory / "Ridge 29 - Front welded - Keep BB drop"
    with stem.with_suffix(".csv").open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))[1:]
    assert len(rows) == 33
    cells = {row[0]: row for row in rows}
    assert len(cells) == len(rows)
    for label, value in {
        "R1  Rear position": 384.70,
        "R2  Rear height": 233.46,
        "Head angle": 66.15,
        "Seat angle": 75.95,
        "BB drop": 58.0,
        "Reach": 443.71,
    }.items():
        assert math.isclose(float(cells[label][4]), value, abs_tol=0.005), label
    assert sum(bool(r[3]) for r in rows) == 3
    assert math.isclose(float(cells["Seat angle"][4]) - float(cells["Head angle"][4]), 9.8, abs_tol=2e-6)
    book = PdfReader(str(stem.with_suffix(".pdf")))
    assert len(book.pages) == 2
    found = set()
    for page_number, page in enumerate(book.pages, 1):
        text = page.extract_text()
        assert f"Frame measurements {page_number} / 2" in text
        assert "Cobra Creator" in text and "Keep BB drop" in text
        assert "clamped position" in text and "riding position" in text
        assert "Side-view inspection only" in text
        for line in text.splitlines():
            parts = line.rsplit(" ", 6)
            if len(parts) != 7 or parts[0] not in cells:
                continue
            label, unit, *shown = parts
            assert label not in found
            found.add(label)
            assert page_number == (2 if " · " in label else 1), label
            row = cells[label]
            assert row[1] == unit
            design, entered, result, delta, residual = row[2:7]
            assert math.isclose(float(result) - float(design), float(delta), abs_tol=2e-6)
            if entered:
                assert math.isclose(float(result) - float(entered), float(residual), abs_tol=2e-6)
            else:
                assert residual == ""
            for actual, raw in zip(shown, row[2:7], strict=True):
                if not raw:
                    assert actual == "—", (label, actual)
                else:
                    assert math.isclose(float(actual), float(raw), abs_tol=0.005001), (label, actual, raw)
    assert found == set(cells), set(cells) - found
    print(f"PASS {len(found)} dimensions across two sheets, jig scales, riding angles, tube lengths, deltas and fit errors")


def check_trials(engine):
    """Vary both tube lengths and check that the exported bike fits the readings."""
    jig = json.loads((Path(__file__).resolve().parents[1] / "src/workshop.json").read_text("utf8"))["shop"]["jig"]
    jig["system"] = "creator"
    with tempfile.TemporaryDirectory() as profile:
        def request(cmd, **args):
            raw = subprocess.run(
                [str(engine.resolve())], check=True, capture_output=True, encoding="utf-8",
                input=json.dumps({"cmd": cmd, "args": args}) + "\n", timeout=30,
                env={**os.environ, "VELODRAFT_DATA_DIR": profile},
            )
            response = json.loads(raw.stdout)
            assert "error" not in response, response.get("error")
            return response["value"]

        original = request("new", bike="trail", name="Practice triangle")
        nominal = request("as_built", doc=original, jig=jig, stage="loose", readings={"seatAngle": 75.5})["nominal"]
        count = 0
        for top, down, angle in product((-1.5, 0, 1), (-0.8, 0, 1.2), (-0.3, 0.3)):
            inputs = {
                "tt.tips": nominal["tt.tips"] + top,
                "dt.roots": nominal["dt.roots"] + down,
                "seatAngle": nominal["seatAngle"] + angle,
            }
            result = request("as_built", doc=original, jig=jig, stage="loose", readings=inputs, copy="headAngle")
            trial, = result["trials"]
            assert trial["ok"] and not trial["holds"], (inputs, trial["holds"])
            values = trial["values"]
            assert abs(values["headAngle"] - 66) < 1e-7
            solved = request("solve", design=trial["doc"]["design"])
            geometry = solved["m"]
            for key in ("headAngle", "seatAngle", "headLength", "stack", "drop", "reach", "chainstay", "wheelbase"):
                assert abs(values[key] - geometry[key]) < 1e-5, (inputs, key)
            dt = solved["tubes"]["dt"]
            root = dt["length"] - dt["stock_plan"]["deep_a"] - dt["stock_plan"]["deep_b"]
            assert abs(solved["tubes"]["tt"]["blank"] - inputs["tt.tips"]) < 0.0002
            assert abs(root - inputs["dt.roots"]) < 0.0002
            assert abs(geometry["seatAngle"] - inputs["seatAngle"]) < 0.0002

            # Rotate the axle independently from the BB datum to put the head axis upright.
            rotation = math.radians(geometry["headAngle"] - 90)
            y = geometry["drop"]
            x = -math.sqrt(geometry["chainstay"]**2 - y**2)
            r1 = -x * math.cos(rotation) + y * math.sin(rotation)
            r2 = x * math.sin(rotation) + y * math.cos(rotation)
            assert abs(r1 - values["R1"]) < 1e-6 and abs(r2 - values["R2"]) < 1e-6

            readings = {k: values[k] for k in ("H1", "H2", "S1", "R1", "R2")}
            check = request("as_built", doc=original, jig=jig, stage="complete", readings=readings)
            inspection, = check["trials"]
            assert inspection["ok"] and inspection["policy"] == "actual" and inspection.get("doc") is None
            for key in ("headAngle", "seatAngle", "drop", "reach", "chainstay", "stack"):
                assert abs(inspection["values"][key] - geometry[key]) < 0.0001, (inputs, key)
            count += 1
        print("PASS", count, "front triangles, saved lengths, independent axle readings and finished inspection")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path, nargs="?", default=Path(".test-output/as-built"))
    parser.add_argument("--engine", type=Path, help="Also check 18 miter and angle corrections on this engine")
    args = parser.parse_args()
    check(args.directory)
    if args.engine:
        check_trials(args.engine)
