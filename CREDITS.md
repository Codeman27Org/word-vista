# Credits & Licenses

## Word lists
`data/words/answers.tsv`, `data/words/valid.txt` and the generated levels in `public/levels/` are derived from:

### SCOWL (Spell Checker Oriented Word Lists) — version 2020.12.07
http://wordlist.aspell.net/

> Copyright 2000-2018 by Kevin Atkinson
>
> Permission to use, copy, modify, distribute and sell these word lists, the associated scripts, the output created from the scripts, and its documentation for any purpose is hereby granted without fee, provided that the above copyright notice appears in all copies and that both that copyright notice and this permission notice appear in supporting documentation. Kevin Atkinson makes no representations about the suitability of this array for any purpose. It is provided "as is" without express or implied warranty.

Sizes 10/20/35 (english + american) determine the "common word" answer tiers; sizes 40/50 add to the valid-word list.

### ENABLE (Enhanced North American Benchmark Lexicon)
Public domain. Source used: https://github.com/dolph/dictionary (`enable1.txt`).

### List of Dirty, Naughty, Obscene, and Otherwise Bad Words
https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words — CC BY 4.0.
Used only as a filter: listed words are **removed**; the list itself is not redistributed.

## Font
Nunito by Vernon Adams, Cyreal, Jacques Le Bailly — SIL Open Font License 1.1, via `@fontsource/nunito`.

## Offline definitions

The game-only dictionary combines Open English WordNet 2025+ (CC BY 4.0, with the inherited Princeton WordNet notice) and public-domain Webster's 1913 definitions via OPTED and Project Gutenberg. Source data is distributed by [CloudBytes-Academy/English-Dictionary-Open-Source](https://github.com/CloudBytes-Academy/English-Dictionary-Open-Source). Inflection exceptions come from Open English WordNet 2026.

Changes: filtered to game vocabulary, normalized whitespace, selected up to two parts of speech, and labeled base-word lookups. Fourteen supplemental definitions were independently written for Word Vista and dedicated to the public domain under CC0 1.0.

Some supplemental entries represent uncommon senses: [FLIEST](https://en.wiktionary.org/wiki/fliest) is an archaic form of fly, [RARED/RARES](https://www.collinsdictionary.com/us/dictionary/english/rare) use the old-fashioned verb rare meaning rear, and [GOBBED](https://www.collinsdictionary.com/de/worterbuch/englisch/gobbed) is informal British usage.

Full attribution, license links, and required notices are distributed in [public/dictionary-credits.txt](public/dictionary-credits.txt), accessible offline from the dictionary sheet. Webster/OPTED content remains public domain and freely accessible as plain text in [public/dictionary.json](public/dictionary.json).

## Art & icons
Scenes are generated procedurally at runtime. App icons and UI icons are original to this project.
