import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearDictionaryCache, lookupWord } from "../../src/data/dictionary";

const sample = {
  version: 1,
  entries: {
    STAR: [["noun", "A luminous celestial body."]],
    STARS: [["noun", "A luminous celestial body.", "STAR"]],
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("local dictionary", () => {
  beforeEach(() => {
    clearDictionaryCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shares one same-origin file load across concurrent words and later lookups", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(sample));
    const [star, stars] = await Promise.all([
      lookupWord("  star ", fetchMock),
      lookupWord("STARS", fetchMock),
    ]);
    expect(star).toEqual({
      status: "found",
      entry: { word: "STAR", meanings: [
        { partOfSpeech: "noun", definitions: [{ definition: "A luminous celestial body." }] },
      ] },
    });
    expect(stars).toEqual({
      status: "found",
      entry: { word: "STARS", meanings: [
        { partOfSpeech: "noun", baseWord: "STAR", definitions: [{ definition: "A luminous celestial body." }] },
      ] },
    });
    await lookupWord("STAR", fetchMock);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}dictionary.json`);
  });

  it("reports absent entries without making another request", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(sample));
    expect(await lookupWord("ZZZZ", fetchMock)).toEqual({ status: "not_found", word: "ZZZZ" });
    expect(await lookupWord("ZZZZ", fetchMock)).toEqual({ status: "not_found", word: "ZZZZ" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each(["network", "http", "malformed"])("reports %s failures and retries the file load", async (failure) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn<typeof fetch>();
    if (failure === "network") fetchMock.mockRejectedValueOnce(new Error("offline"));
    else if (failure === "http") fetchMock.mockResolvedValueOnce(jsonResponse({}, 404));
    else fetchMock.mockResolvedValueOnce(jsonResponse({ version: 1, entries: { STAR: [["noun", 3]] } }));
    fetchMock.mockResolvedValueOnce(jsonResponse(sample));
    expect(await lookupWord("STAR", fetchMock)).toEqual({ status: "error", word: "STAR" });
    expect(warn).toHaveBeenCalled();
    expect((await lookupWord("STAR", fetchMock)).status).toBe("found");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("covers every generated crossword answer, including all supplemental words", async () => {
    const payload = readFileSync("public/dictionary.json");
    expect(gzipSync(payload).length).toBeLessThanOrEqual(350 * 1024);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(payload));
    const answers = new Set<string>();
    for (const file of readdirSync("public/levels").filter((name) => name.startsWith("pack-"))) {
      const pack: { levels: { words: { word: string }[] }[] } =
        JSON.parse(readFileSync(`public/levels/${file}`, "utf8"));
      for (const level of pack.levels) for (const word of level.words) answers.add(word.word);
    }
    for (const word of answers) {
      const result = await lookupWord(word, fetchMock);
      expect(result.status, word).toBe("found");
      if (result.status === "found") {
        expect(result.entry.meanings.some((meaning) =>
          meaning.definitions.some((definition) => definition.definition.trim().length > 0)), word).toBe(true);
      }
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
