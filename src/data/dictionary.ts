export interface DictionaryDefinition {
  definition: string;
  example?: string;
}

export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: DictionaryDefinition[];
  baseWord?: string;
}

export interface DictionaryEntry {
  word: string;
  meanings: DictionaryMeaning[];
}

export type DictionaryResult =
  | { status: "found"; entry: DictionaryEntry }
  | { status: "not_found"; word: string }
  | { status: "error"; word: string };

type LocalSense = [partOfSpeech: string, definition: string, baseWord?: string];

let dictionary: Promise<Map<string, LocalSense[]>> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSense(value: unknown): value is LocalSense {
  return Array.isArray(value) && (value.length === 2 || value.length === 3) &&
    value.every((part) => typeof part === "string" && part.trim().length > 0);
}

async function loadDictionary(fetchImpl: typeof fetch): Promise<Map<string, LocalSense[]>> {
  const response = await fetchImpl(`${import.meta.env.BASE_URL}dictionary.json`);
  if (!response.ok) throw new Error(`Local dictionary load failed: HTTP ${response.status}`);
  const payload: unknown = await response.json();
  if (!isRecord(payload) || payload.version !== 1 || !isRecord(payload.entries)) {
    throw new Error("Invalid local dictionary format.");
  }
  const entries = new Map<string, LocalSense[]>();
  for (const [word, senses] of Object.entries(payload.entries)) {
    if (!/^[A-Z]+$/.test(word) || !Array.isArray(senses) ||
        senses.length === 0 || !senses.every(isSense)) {
      throw new Error(`Invalid local dictionary entry: ${word}`);
    }
    entries.set(word, senses);
  }
  if (entries.size === 0) throw new Error("Local dictionary is empty.");
  return entries;
}

export async function lookupWord(
  word: string,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<DictionaryResult> {
  const normalized = word.trim().toUpperCase();
  if (!normalized) return { status: "not_found", word: normalized };

  if (!dictionary) {
    dictionary = loadDictionary(fetchImpl);
  }
  const pending = dictionary;
  try {
    const entries = await pending;
    const senses = entries.get(normalized);
    if (!senses) return { status: "not_found", word: normalized };
    return {
      status: "found",
      entry: {
        word: normalized,
        meanings: senses.map(([partOfSpeech, definition, baseWord]) => ({
          partOfSpeech,
          definitions: [{ definition }],
          ...(baseWord ? { baseWord } : {}),
        })),
      },
    };
  } catch (error) {
    if (dictionary === pending) dictionary = null;
    console.warn("Could not load the local dictionary", error);
    return { status: "error", word: normalized };
  }
}

export function clearDictionaryCache(): void {
  dictionary = null;
}
