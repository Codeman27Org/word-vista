"""Build a game-only dictionary using Python's standard library."""

import gzip
import io
import json
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
SOURCE = (
    "https://raw.githubusercontent.com/CloudBytes-Academy/"
    "English-Dictionary-Open-Source/"
    "616351c09edb3e57558f41aa500a3c2e73ad535c/v2/"
)
INFLECTIONS = (
    "https://github.com/globalwordnet/english-wordnet/releases/download/"
    "2026-edition/english-wordnet-2026.zip"
)
MAX_GZIP_BYTES = 350 * 1024
RULES = {
    "noun": [
        ("S", ""), ("SES", "S"), ("VES", "F"), ("XES", "X"), ("ZES", "Z"),
        ("CHES", "CH"), ("SHES", "SH"), ("MEN", "MAN"), ("IES", "Y"),
    ],
    "verb": [
        ("S", ""), ("IES", "Y"), ("ES", "E"), ("ES", ""),
        ("ED", "E"), ("ED", ""), ("ING", "E"), ("ING", ""),
    ],
    "adjective": [("ER", ""), ("EST", ""), ("ER", "E"), ("EST", "E")],
}
BACKFILLS = {
    "CIRCA": ["preposition", "Approximately; used especially before a date."],
    "FLIED": ["verb", "Hit a fly ball in baseball; the past tense of fly in that sense."],
    "FLIEST": ["verb", "An archaic form of fly used with thou: thou fliest."],
    "GOBBED": ["verb", "Spat; an informal past-tense form of gob."],
    "HUH": ["interjection", "An expression of surprise, confusion, or a request to repeat something."],
    "IFS": ["noun", "Conditions, uncertainties, or possibilities; the plural of if."],
    "KILNED": ["verb", "Dried, heated, or fired in a kiln."],
    "LUCKING": ["verb", "Finding or achieving something by chance, as in lucking into a good opportunity."],
    "MACED": ["verb", "Sprayed with an irritant used for self-defense."],
    "RARED": ["verb", "Reared up; a dialectal past-tense form of rare, meaning to rear."],
    "RARES": ["verb", "Rears up; a dialectal form of rare, meaning to rear."],
    "SAVVIER": ["adjective", "More knowledgeable, practical, or shrewd; the comparative of savvy."],
    "SHES": ["noun", "People or animals referred to as she; the plural of she."],
    "VERIEST": ["adjective", "Utmost or most complete; used to emphasize a description."],
}


def download(url):
    with urlopen(url, timeout=120) as response:
        return response.read()


def vocabulary():
    answers, words = set(), set()
    for path in sorted((ROOT / "public/levels").glob("pack-*.json")):
        for level in json.loads(path.read_text())["levels"]:
            answers.update(word["word"] for word in level["words"])
            words.update(word["word"] for word in level["words"])
            words.update(level["bonus"])
    return answers, words


def build():
    answers, words = vocabulary()
    dictionary = {}
    with gzip.GzipFile(fileobj=io.BytesIO(download(SOURCE + "dictionary.jsonl.gz"))) as data:
        for line in data:
            row = json.loads(line)
            word = row["word"].upper()
            pos = row["pos"] or "other"
            definition = " ".join(row["definition"].split())
            if not definition:
                continue
            senses = dictionary.setdefault(word, {})
            existing = senses.get(pos)
            if existing is None or row["source"] == "oewn" and existing[1] != "oewn":
                senses[pos] = (definition, row["source"])

    exceptions = {}
    with ZipFile(io.BytesIO(download(INFLECTIONS))) as archive:
        for short, pos in [
            ("noun", "noun"), ("verb", "verb"),
            ("adj", "adjective"), ("adv", "adverb"),
        ]:
            for line in archive.read(f"oewn2026/{short}.exc").decode().splitlines():
                form, *bases = line.upper().split()
                exceptions[(form, pos)] = bases

    entries = {}
    derived_count = 0
    for word in sorted(words):
        senses = [
            [pos, definition]
            for pos, (definition, _) in dictionary.get(word, {}).items()
        ]
        if not senses:
            for pos, rules in RULES.items():
                bases = exceptions.get((word, pos), []) + [
                    word[:-len(suffix)] + ending
                    for suffix, ending in rules if word.endswith(suffix)
                ]
                for base in bases:
                    if pos in dictionary.get(base, {}):
                        senses.append([pos, dictionary[base][pos][0], base])
                        break
            if senses:
                derived_count += 1
        if word in BACKFILLS:
            senses = [BACKFILLS[word]]
        if senses:
            entries[word] = senses[:2]

    missing = sorted(answers - entries.keys())
    if missing:
        raise ValueError(f"Missing crossword definitions: {', '.join(missing)}")
    payload = json.dumps(
        {"version": 1, "entries": entries}, ensure_ascii=False, separators=(",", ":")
    ).encode()
    compressed = len(gzip.compress(payload, mtime=0))
    if compressed > MAX_GZIP_BYTES:
        raise ValueError(f"Dictionary exceeds {MAX_GZIP_BYTES} compressed bytes: {compressed}")

    attribution = (
        "Word Vista offline dictionary\n\n"
        "Sources: Open English WordNet 2025+ and Webster's 1913 via OPTED,\n"
        "as distributed by CloudBytes-Academy/English-Dictionary-Open-Source.\n"
        f"Pinned data and notices: {SOURCE}\n"
        f"WordNet inflection exceptions: {INFLECTIONS}\n\n"
        "Changes: filtered to game words, normalized whitespace, selected up to\n"
        "two parts of speech per word, and mapped inflections to base definitions.\n"
        "Fourteen supplemental definitions were independently written for Word Vista\n"
        "and are dedicated to the public domain under CC0 1.0:\n"
        "https://creativecommons.org/publicdomain/zero/1.0/\n\n"
        "Data notices follow:\n\n"
    ) + download(SOURCE + "LICENSE-DATA.md").decode()
    attribution += (
        "\n\nOpen English WordNet 2026 inflection-data notice:\n\n"
        + download(
            "https://raw.githubusercontent.com/globalwordnet/english-wordnet/"
            "31eff7383c1e4e23e795047ee6ffa5299cc21155/WNDB_License.txt"
        ).decode()
    )
    (ROOT / "public/dictionary.json").write_bytes(payload)
    (ROOT / "public/dictionary-credits.txt").write_text(attribution)
    print(
        f"Dictionary: {len(entries)}/{len(words)} game words; "
        f"{len(answers)}/{len(answers)} crossword answers; "
        f"{derived_count} base-word lookups; {len(BACKFILLS)} supplemental entries; "
        f"{len(payload)} raw bytes; {compressed} gzip bytes."
    )


if __name__ == "__main__":
    build()
