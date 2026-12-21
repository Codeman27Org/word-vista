import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchVisibilityForSync } from "../../src/ui/resumeSync";

describe("resume sync", () => {
  let page: EventTarget;
  let documentEvents: EventTarget & { visibilityState: string };
  let account: string | null;
  let sync: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
  let flush: ReturnType<typeof vi.fn>;
  let onApplied: ReturnType<typeof vi.fn>;

  function resume(): void {
    documentEvents.visibilityState = "visible";
    documentEvents.dispatchEvent(new Event("visibilitychange"));
  }

  async function settle(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(100_000);
    page = new EventTarget();
    documentEvents = Object.assign(new EventTarget(), { visibilityState: "visible" });
    vi.stubGlobal("window", page);
    vi.stubGlobal("document", documentEvents);
    account = "one";
    sync = vi.fn<() => Promise<boolean>>().mockResolvedValue(false);
    flush = vi.fn();
    onApplied = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("flushes on hide and skips resumes until one minute after startup sync", async () => {
    watchVisibilityForSync({ currentAccount: () => account, sync, flush, onApplied,
      lastSuccessfulSync: { account: "one", at: Date.now() } });
    documentEvents.visibilityState = "hidden";
    documentEvents.dispatchEvent(new Event("visibilitychange"));
    page.dispatchEvent(new Event("pagehide"));
    expect(flush).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(59_999);
    resume();
    expect(sync).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    resume();
    await settle();
    expect(sync).toHaveBeenCalledTimes(1);
    resume();
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it("retries after failure and reloads only when remote progress was applied", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    sync.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(true);
    watchVisibilityForSync({ currentAccount: () => account, sync, flush, onApplied, lastSuccessfulSync: null });
    resume();
    await settle();
    expect(onApplied).not.toHaveBeenCalled();
    resume();
    await settle();
    expect(sync).toHaveBeenCalledTimes(2);
    expect(onApplied).toHaveBeenCalledTimes(1);
  });

  it("does not apply another account's cooldown and prevents overlapping syncs", async () => {
    let finish: (applied: boolean) => void = () => {};
    sync.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    watchVisibilityForSync({ currentAccount: () => account, sync, flush, onApplied,
      lastSuccessfulSync: { account: "one", at: Date.now() } });
    account = "two";
    resume();
    resume();
    expect(sync).toHaveBeenCalledTimes(1);
    account = "three";
    finish(true);
    await settle();
    expect(onApplied).not.toHaveBeenCalled();
    resume();
    await settle();
    expect(sync).toHaveBeenCalledTimes(2);
    account = null;
    resume();
    expect(sync).toHaveBeenCalledTimes(2);
  });

  it("markSynced records a background startup sync for the resume cooldown", () => {
    const handle = watchVisibilityForSync({
      currentAccount: () => account,
      sync,
      flush,
      onApplied,
      lastSuccessfulSync: null,
    });
    handle.markSynced("one");
    vi.advanceTimersByTime(30_000);
    resume();
    expect(sync).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    resume();
    expect(sync).toHaveBeenCalledTimes(1);
  });
});
