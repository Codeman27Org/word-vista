# B02 — Bundle an offline dictionary

## Read first

- `README.md`: Deployment
- `src/data/dictionary.ts`
- `src/ui/overlays/dictionarySheet.ts`
- `public/sw.js`
- `tests/data/dictionary.test.ts`

## Files

- `src/data/dictionary.ts`
- `src/ui/overlays/dictionarySheet.ts`
- `public/sw.js`
- `public/dictionary.json`
- `public/dictionary-credits.txt`
- `tools/dictionary/build.py`
- `tests/data/dictionary.test.ts`
- `README.md`
- `CREDITS.md`

## Requirements

- Replace external API lookups with one shared, same-origin local dictionary load.
- Filter attributed WordNet and Webster data to the game's vocabulary; label inflection lookups with their base word.
- Backfill missing crossword answers with independently written definitions and verify all answers have a definition.
- Keep the compressed dictionary below 350 KiB, and precache definitions and attribution for offline use.
- Preserve explicit retry behavior for failed or malformed local file loads, and clear missing-entry messaging.
- Document sources, licenses, regeneration, and measured size.

## Verify

- `python tools/dictionary/build.py`
- `npm run typecheck`
- `npm test`
- `npm run build`
- Browser check: load a definition, switch to offline, and load another definition after a reload.
