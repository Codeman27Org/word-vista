import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearDictionaryCache, lookupWord } from "../../src/data/dictionary";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("lookupWord", () => {
  beforeEach(() => {
    clearDictionaryCache();
  });

  it("parses definitions, phonetic, and examples, and caches successful lookups", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse([
        {
          word: "star",
          phonetics: [{ text: "/stɑːr/" }],
          meanings: [
            {
              partOfSpeech: "noun",
              definitions: [
                { definition: "A luminous celestial body.", example: "Look at that bright star." },
                { definition: "A famous performer." },
                { definition: "A luminous celestial body." }, // duplicate ignored
                { definition: "A conventional figure with five or more points." },
                { definition: "Fourth definition capped out." },
              ],
            },
          ],
        },
      ]),
    );

    const first = await lookupWord("  star ", fetchMock);
    expect(first).toEqual({
      status: "found",
      entry: {
        word: "STAR",
        phonetic: "/stɑːr/",
        meanings: [
          {
            partOfSpeech: "noun",
            definitions: [
              { definition: "A luminous celestial body.", example: "Look at that bright star." },
              { definition: "A famous performer." },
              { definition: "A conventional figure with five or more points." },
            ],
          },
        ],
      },
    });

    const second = await lookupWord("STAR", fetchMock);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns not_found on 404 and caches the result", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ title: "No Definitions Found" }, 404));

    const first = await lookupWord("zzzz", fetchMock);
    const second = await lookupWord("ZZZZ", fetchMock);

    expect(first).toEqual({ status: "not_found", word: "ZZZZ" });
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns error on network failure without caching so retries work", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(
        jsonResponse([
          {
            word: "sun",
            meanings: [{ partOfSpeech: "noun", definitions: [{ definition: "The star at the center of our solar system." }] }],
          },
        ]),
      );

    const first = await lookupWord("SUN", fetchMock);
    expect(first).toEqual({ status: "error", word: "SUN" });

    const second = await lookupWord("SUN", fetchMock);
    expect(second.status).toBe("found");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
