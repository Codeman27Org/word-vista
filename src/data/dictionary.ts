export interface DictionaryDefinition {
  definition: string;
  example?: string;
}

export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: DictionaryDefinition[];
}

export interface DictionaryEntry {
  word: string;
  phonetic?: string;
  meanings: DictionaryMeaning[];
}

export type DictionaryResult =
  | { status: "found"; entry: DictionaryEntry }
  | { status: "not_found"; word: string }
  | { status: "error"; word: string };

const API_BASE = "https://api.dictionaryapi.dev/api/v2/entries/en/";
const MAX_DEFS_PER_POS = 3;

const cache = new Map<string, DictionaryResult>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractPhonetic(items: unknown[]): string | undefined {
  for (const item of items) {
    if (!isRecord(item)) continue;
    if (typeof item.phonetic === "string" && item.phonetic.trim().length > 0) {
      return item.phonetic.trim();
    }
    if (Array.isArray(item.phonetics)) {
      for (const p of item.phonetics) {
        if (isRecord(p) && typeof p.text === "string" && p.text.trim().length > 0) {
          return p.text.trim();
        }
      }
    }
  }
  return undefined;
}

function extractMeanings(items: unknown[]): DictionaryMeaning[] {
  const byPos = new Map<string, DictionaryDefinition[]>();
  for (const item of items) {
    if (!isRecord(item) || !Array.isArray(item.meanings)) continue;
    for (const m of item.meanings) {
      if (!isRecord(m) || typeof m.partOfSpeech !== "string" || !Array.isArray(m.definitions)) continue;
      const pos = m.partOfSpeech.trim();
      if (!pos) continue;
      const list = byPos.get(pos) ?? [];
      for (const d of m.definitions) {
        if (list.length >= MAX_DEFS_PER_POS) break;
        if (!isRecord(d) || typeof d.definition !== "string") continue;
        const text = d.definition.trim();
        if (!text || list.some((existing) => existing.definition === text)) continue;
        const example = typeof d.example === "string" && d.example.trim().length > 0 ? d.example.trim() : undefined;
        list.push(example ? { definition: text, example } : { definition: text });
      }
      if (list.length > 0) byPos.set(pos, list);
    }
  }
  return Array.from(byPos.entries()).map(([partOfSpeech, definitions]) => ({ partOfSpeech, definitions }));
}

export async function lookupWord(
  word: string,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<DictionaryResult> {
  const normalized = word.trim().toUpperCase();
  if (!normalized) return { status: "not_found", word: normalized };

  const cached = cache.get(normalized);
  if (cached) return cached;

  try {
    const res = await fetchImpl(`${API_BASE}${encodeURIComponent(normalized.toLowerCase())}`);
    if (res.status === 404) {
      const result: DictionaryResult = { status: "not_found", word: normalized };
      cache.set(normalized, result);
      return result;
    }
    if (!res.ok) {
      return { status: "error", word: normalized };
    }
    const payload: unknown = await res.json();
    if (!Array.isArray(payload)) {
      const result: DictionaryResult = { status: "not_found", word: normalized };
      cache.set(normalized, result);
      return result;
    }
    const meanings = extractMeanings(payload);
    if (meanings.length === 0) {
      const result: DictionaryResult = { status: "not_found", word: normalized };
      cache.set(normalized, result);
      return result;
    }
    const phonetic = extractPhonetic(payload);
    const entry: DictionaryEntry = phonetic
      ? { word: normalized, phonetic, meanings }
      : { word: normalized, meanings };
    const result: DictionaryResult = { status: "found", entry };
    cache.set(normalized, result);
    return result;
  } catch {
    return { status: "error", word: normalized };
  }
}

export function clearDictionaryCache(): void {
  cache.clear();
}
