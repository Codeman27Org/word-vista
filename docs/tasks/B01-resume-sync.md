# B01 — Reduce unnecessary syncs on app resume

## Read first

No additional documents.

## Files

- `src/main.ts`
- `src/ui/resumeSync.ts`
- `src/data/storage.ts`
- `tests/ui/resumeSync.test.ts`
- `tests/data/storage.test.ts`

## Requirements

- Skip automatic resume sync for one minute after a successful sync for the same account, including a successful startup sync.
- Keep flushing pending progress on hide, allow retries after failure, and leave manual sync unchanged.
- Recheck local progress after fetching a remote save so changes during the fetch are not overwritten.
- Test cooldown boundaries, failures, account changes, and concurrent local progress.

## Verify

- `npm run typecheck`
- `npm test`
- `npm run validate-levels`
- `npm run build`
