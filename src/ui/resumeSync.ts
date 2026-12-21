const RESUME_SYNC_COOLDOWN_MS = 60_000;

interface ResumeSyncOptions {
  currentAccount: () => string | null;
  sync: () => Promise<boolean>;
  flush: () => void;
  onApplied: () => void;
  lastSuccessfulSync: { account: string; at: number } | null;
}

export interface ResumeSyncHandle {
  markSynced(account: string): void;
}

export function watchVisibilityForSync(options: ResumeSyncOptions): ResumeSyncHandle {
  let syncing = false;
  let lastSuccessfulSync = options.lastSuccessfulSync;

  window.addEventListener("pagehide", options.flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      options.flush();
      return;
    }

    const account = options.currentAccount();
    if (syncing || !account) return;
    if (lastSuccessfulSync?.account === account &&
        Date.now() - lastSuccessfulSync.at < RESUME_SYNC_COOLDOWN_MS) return;

    syncing = true;
    void options.sync()
      .then((applied) => {
        if (options.currentAccount() !== account) return;
        lastSuccessfulSync = { account, at: Date.now() };
        if (applied) options.onApplied();
      })
      .catch((err: unknown) => console.warn("NOSTR: resync on resume failed", err))
      .finally(() => {
        syncing = false;
      });
  });

  return {
    markSynced(account: string): void {
      lastSuccessfulSync = { account, at: Date.now() };
    },
  };
}
