"""Check an unmodified local NormCalc CSV in both directions. See docs/linkage-design.md."""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys

BASE = Path(__file__).resolve().parents[1]
SPECS = {
    "synthetic": (101, 150, {
        "g": {"chainX": 440, "drop": 35, "rearDia": 740, "frontDia": 740, "reach": 494.2535638753038},
        "linkage": {"points": {"A": [-15, 65], "B": [-395, 0], "C": [-80, 325],
                               "D": [15, 295], "F": [60, 320], "E": [90, 65]},
                    "stroke": 47.3, "cog": 50}
    }),
    "practice": (100, 138.6, {
        "g": {"reach": 445.01330411320737},
        "linkage": {"points": {"E": [116.6, 206.8]}}
    })
}
KEYS = ("travel_mm", "shock_compression_mm", "anti_squat_percent", "anti_rise_percent", "leverage_ratio")


def source(path, count, last):
    data = path.read_bytes()
    print("CSV sha256", hashlib.sha256(data).hexdigest())
    reader = csv.DictReader(data.decode("utf-8-sig").splitlines())
    if set(reader.fieldnames or []) != set(KEYS):
        raise ValueError("Use the original table with all five named columns.")
    rows = [tuple(float(row[k]) for k in KEYS) for row in reader]
    if len(rows) != count:
        raise ValueError(f"Expected {count} positions.")
    for i, row in enumerate(rows):
        if not all(map(math.isfinite, row)):
            raise ValueError(f"Non-finite value at row {i+1}.")
        if abs(row[0] - i * last / (count-1)) > 1e-6 or (i and row[1] <= rows[i-1][1]):
            raise ValueError(f"Unexpected travel or shock sequence at row {i+1}.")
    return rows


def run(engine, cmd, **args):
    text = json.dumps(dict(cmd=cmd, args=args), allow_nan=False) + "\n"
    p = subprocess.run([str(engine)], text=True, encoding="utf8", input=text, capture_output=True,
                       timeout=90, check=True)
    response = json.loads(p.stdout)
    if "error" in response:
        raise RuntimeError(response["error"])
    return response["value"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case", choices=SPECS)
    parser.add_argument("csv", type=Path)
    exe = "engine.exe" if sys.platform == "win32" else "engine"
    parser.add_argument("--engine", type=Path, default=BASE / "target" / "debug" / exe)
    parser.add_argument("--save-trial", type=Path, help="Also write a new synthetic project for checking in the desktop.")
    args = parser.parse_args()
    count, end, patch = SPECS[args.case]
    rows = source(args.csv, count, end)
    doc = run(args.engine, "new", bike="trail", layout="horst", name="Force check " + args.case, patch=patch)
    failed = False
    for axis, xkey, ykey, yname in [("shock", 1, 0, "travel"), ("travel", 0, 1, "s")]:
        probes = [dict(at=max(0, t[xkey]), axis=axis) for t in rows]
        solved = run(args.engine, "suspension", design=doc["design"], normcalc=True, gears=False,
                     clearance=False, samples=2, readings=probes, rows=False)["readings"]
        if len(solved) != count:
            raise ValueError("Missing results.")
        errors = []
        for actual, reference in zip(solved, rows):
            alt = actual["normcalc"]
            values = actual[yname], alt["squat"], alt["rise"], actual["lr"]
            errors.append([abs(v-reference[i]) for v, i in zip(values, (ykey, 2, 3, 4))])
        peak = list(map(max, zip(*errors)))
        print(f"Match by {axis}, {count} positions. Largest absolute differences")
        for name, value in zip((KEYS[ykey], "squat_pp", "rise_pp", "leverage"), peak):
            print(f"  {name:24} {value:.9g}")
            failed |= not math.isfinite(value) or value > 1e-6
    if failed:
        raise SystemExit("Difference exceeds the digital comparison limit.")
    if args.save_trial:
        if args.save_trial.suffix.lower() != ".velo":
            raise ValueError("Choose a new .velo project name.")
        with args.save_trial.open("x", encoding="utf-8") as fp:
            json.dump(doc, fp, ensure_ascii=False, indent=2)
            fp.write("\n")
    print(f"PASS {count*4} comparisons in each direction")


if __name__ == "__main__":
    main()
