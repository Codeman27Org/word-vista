import "@fontsource/nunito/800.css";
import "@fontsource/nunito/900.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/game.css";
import "./styles/screens.css";
import "./styles/overlays.css";

import { createLevelRepo } from "./data/levelRepo";
import { clearSave, flushPendingPublish, loadSave, syncSaveFromNostr } from "./data/storage";
import { current, restore } from "./data/account";
import { createApp } from "./ui/app";
import { watchVisibilityForSync } from "./ui/resumeSync";
import type { LevelIndex } from "./core/types";

interface LockableOrientation {
  lock?: (orientation: "portrait" | "portrait-primary") => Promise<void>;
}

function lockPortraitOrientation(): void {
  const orientation = (screen as Screen & { orientation?: LockableOrientation }).orientation;
  if (!orientation || typeof orientation.lock !== "function") return;
  orientation.lock("portrait").catch(() => {
    // Unsupported outside fullscreen/installed PWA on many browsers; CSS lock handles phones.
  });
}

async function boot(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) throw new Error("#app missing");
  lockPortraitOrientation();
  const params = new URLSearchParams(location.search);
  if (import.meta.env.DEV && params.has("reset")) clearSave();
  const repo = createLevelRepo(import.meta.env.BASE_URL);
  const restorePromise = restore().catch((err) => {
    console.warn("NOSTR: restore failed", err);
    return false;
  });
  let index: LevelIndex;
  try {
    index = await repo.getIndex();
  } catch (err) {
    console.error(err);
    root.textContent = "Could not load levels. Please reload.";
    return;
  }
  const restored = await restorePromise;
  console.log(`NOSTR: session ${restored ? "restored" : "not found (logged out)"}`);

  // Open immediately using local storage so startup is never blocked on network sync.
  const app = createApp(root, { index, repo, save: loadSave() });
  const devLevel = Number(params.get("level"));
  if (import.meta.env.DEV && devLevel >= 1 && devLevel <= index.totalLevels) {
    app.navigate({ name: "game", levelId: devLevel });
  } else {
    app.navigate({ name: "home" });
  }

  const resumeSync = watchVisibilityForSync({
    currentAccount: current,
    sync: async () => (await syncSaveFromNostr()) !== null,
    flush: flushPendingPublish,
    onApplied: () => location.reload(),
    lastSuccessfulSync: null,
  });

  // Sync with NOSTR relays in the background without blocking startup.
  if (restored) {
    void syncSaveFromNostr()
      .then((applied) => {
        const account = current();
        if (account) resumeSync.markSynced(account);
        if (applied) {
          console.log(`NOSTR: restored save from relays (level ${applied.currentLevel})`);
          location.reload();
        }
      })
      .catch((err) => console.warn("NOSTR: sync failed; keeping the local save", err));
  }

  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch((err) => console.warn("SW registration failed", err));
  }
}

void boot();
