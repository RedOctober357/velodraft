"""Check the Juniper maker drawings and fit templates in a Windows release.

Run with a release ZIP or extracted Samples directory. Requires pypdf and
ezdxf like check_paper_models.py. Measurements come from the PDF paths,
independently of the editor, solver, nominal sizes and printed captions.
"""
import argparse
import io
import math
from pathlib import Path
from zipfile import ZipFile

from pypdf import PdfReader

from check_paper_models import EPS, Tile, minus, require


def check(read):
    reference = None
    for paper, span, unit in (("Letter", "14.80 in", "in"), ("A4", "376.00 mm", "mm")):
        doc = PdfReader(io.BytesIO(read("Juniper-" + paper + ".pdf")))
        require(len(doc.pages) == 9, paper + " maker page count")
        text = [" ".join(page.extract_text().split()) for page in doc.pages]
        require(span in text[0], "Check displayed span in " + unit)
        require("Drive side" in text[2] and "Non-drive" in text[3], "Missing zipper face")
        require("Attachments" in text[4] and "Installed position" in text[5], "Missing mount context")
        for page in text[:6]:
            require("rounded to 0.01 " + unit in page, "Check the rounding note")

        # Tile reads transformed paths in mm and independently measures the 100 mm line.
        tiles = [Tile(page) for page in doc.pages[-3:]]
        paths = [max(tile.paths, key=len) for tile in tiles]
        for i, (tile, path) in enumerate(zip(tiles, paths)):
            require("PRINT 100%" in text[6+i], "Missing actual size instruction")
            xs, ys = zip(*path)
            require(math.dist(path[0], path[-1]) < EPS, "Panel must close")
            require(abs(max(xs)-min(xs)-376) < EPS, "Panel X span")
            require(abs(max(ys)-min(ys)-202) < EPS, "Panel Y span")
            relative = [minus(p, path[0]) for p in path]
            if reference is None:
                reference = relative
            require(len(reference) == len(path) and all(math.dist(a, b) < EPS
                    for a, b in zip(reference, relative)), "Translated panel changed")
            if i:
                step, offset = minus(paths[i-1][0], path[0])
                window = tile.clip[1][0] - tile.clip[0][0]
                require(abs(window-step-10) < EPS and abs(offset) < EPS, "Check the 10 mm overlap")
        for sample in zip(*paths):
            require(any(tile.visible(point) for tile, point in zip(tiles, sample)),
                    "A section of the finished perimeter is missing from the print")
        print(paper, "PASS 376 x 202 mm envelope, 100 mm bars, 10 mm joins, both zipper panels")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Release ZIP or its Samples folder")
    source = parser.parse_args().source
    if source.is_dir():
        check(lambda name: (source/name).read_bytes())
    else:
        with ZipFile(source) as archive:
            check(lambda name: archive.read("Velodraft/Samples/" + name))
