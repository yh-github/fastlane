#!/usr/bin/env python3
"""
extract_authentic_text.py
Copies what people say in the original's buildings from the SCI text resources
into src/ui/authentic/sierraText.json, word for word.

Each resource becomes a list. The scripts refer to lines by their place in it.

Run it from the repository root: python3 scripts/extract_authentic_text.py
"""

import json

SOURCE = "original_resources/floppy"
TARGET = "src/ui/authentic/sierraText.json"
BUILDINGS = range(201, 213)


def read_lines(number):
    with open(f"{SOURCE}/text.{number:03d}", "rb") as f:
        lines = f.read().split(b"\0")[1:]
    return [line.decode("latin1") for line in lines[:-1]]


if __name__ == "__main__":
    texts = {str(number): read_lines(number) for number in BUILDINGS}
    with open(TARGET, "w") as f:
        json.dump(texts, f, indent=2)
        f.write("\n")
