import type { OverlayHandle } from "./overlay";
import { clear, el } from "../dom";
import { openOverlay } from "./overlay";
import { lookupWord, type DictionaryResult } from "../../data/dictionary";

export interface DictionarySheetOptions {
  words: string[];
  onClose?: () => void;
  lookup?: (word: string) => Promise<DictionaryResult>;
}

export function openDictionarySheet(
  host: HTMLElement,
  opts: DictionarySheetOptions,
): OverlayHandle {
  const uniqueWords = Array.from(new Set(opts.words.map((w) => w.trim().toUpperCase()).filter(Boolean)));
  const lookup = opts.lookup ?? lookupWord;

  const card = el("div", "card dict-card");
  const title = el("h2", "", "DICTIONARY");
  card.appendChild(title);

  let activeWord = uniqueWords[0] ?? "";
  let requestId = 0;
  let closed = false;

  const tabButtons = new Map<string, HTMLButtonElement>();
  if (uniqueWords.length > 1) {
    const tabs = el("div", "dict-tabs");
    for (const word of uniqueWords) {
      const btn = el("button", "dict-tab", word);
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (activeWord === word) return;
        activeWord = word;
        updateTabs();
        void load(word);
      });
      tabButtons.set(word, btn);
      tabs.appendChild(btn);
    }
    card.appendChild(tabs);
  }

  const head = el("div", "dict-head");
  const wordHeading = el("div", "dict-word", activeWord);
  const phoneticEl = el("div", "dict-phonetic");
  head.append(wordHeading, phoneticEl);
  card.appendChild(head);

  const body = el("div", "dict-body");
  card.appendChild(body);

  const closeBtn = el("button", "pill-btn secondary", "CLOSE");
  closeBtn.type = "button";
  closeBtn.addEventListener("click", () => {
    void handle.close();
  });
  card.appendChild(closeBtn);
  const credits = el("a", "credits", "Dictionary sources & licenses");
  credits.href = `${import.meta.env.BASE_URL}dictionary-credits.txt`;
  credits.target = "_blank";
  credits.rel = "noopener noreferrer";
  card.appendChild(credits);

  function updateTabs(): void {
    for (const [word, btn] of tabButtons) {
      const active = word === activeWord;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    }
  }

  function renderLoading(word: string): void {
    wordHeading.textContent = word;
    phoneticEl.textContent = "";
    clear(body);
    const wrap = el("div", "dict-status");
    const ring = el("div", "loader-ring");
    ring.setAttribute("aria-hidden", "true");
    const msg = el("p", "dict-msg", "Opening local dictionary…");
    wrap.append(ring, msg);
    body.appendChild(wrap);
  }

  function renderResult(result: DictionaryResult): void {
    clear(body);
    if (result.status === "found") {
      wordHeading.textContent = result.entry.word;
      phoneticEl.textContent = "";
      for (const meaning of result.entry.meanings) {
        const section = el("div", "dict-meaning");
        section.appendChild(el("div", "dict-pos", meaning.partOfSpeech));
        if (meaning.baseWord) {
          section.appendChild(el("div", "dict-msg", `Base-word definition: ${meaning.baseWord}`));
        }
        const list = el("ol", "dict-defs");
        for (const def of meaning.definitions) {
          const li = el("li", "");
          li.appendChild(el("span", "dict-def-text", def.definition));
          if (def.example) {
            li.appendChild(el("span", "dict-example", `“${def.example}”`));
          }
          list.appendChild(li);
        }
        section.appendChild(list);
        body.appendChild(section);
      }
      return;
    }

    wordHeading.textContent = result.word;
    phoneticEl.textContent = "";
    const wrap = el("div", "dict-status");
    if (result.status === "not_found") {
      wrap.appendChild(el("p", "dict-msg", `No local definition available for ${result.word}.`));
    } else {
      wrap.appendChild(el("p", "dict-msg", "Could not open the local dictionary. Try again, or reload the app while online to restore its offline files."));
      const retry = el("button", "pill-btn secondary dict-retry", "RETRY");
      retry.type = "button";
      retry.addEventListener("click", () => void load(result.word));
      wrap.appendChild(retry);
    }
    body.appendChild(wrap);
  }

  async function load(word: string): Promise<void> {
    const id = ++requestId;
    renderLoading(word);
    const result = await lookup(word);
    if (closed || id !== requestId) return;
    renderResult(result);
  }

  const handle = openOverlay(host, card, {
    dismissOnScrim: true,
    onClose: () => {
      closed = true;
      opts.onClose?.();
    },
  });

  updateTabs();
  if (activeWord) void load(activeWord);

  return handle;
}
