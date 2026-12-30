// Looks words up in a downloaded dictionary if there is one, otherwise in Wiktionary.
// Only plain text (never HTML) is returned to the page.
if (typeof importScripts === "function") importScripts("offline.js", "levels.js", "languages.js", "cards.js", "files.js"); // Chrome; Firefox lists them in the manifest
const ext = globalThis.browser ?? globalThis.chrome;
const API = "https://en.wiktionary.org/api/rest_v1/page/definition/";
const cache = new Map();

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function toText(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(ol|ul|dl)[\s>][\s\S]*$/i, "") // sub-senses are repeated as their own entries
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code) => {
      if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
      const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n <= 0x10ffff ? String.fromCodePoint(n) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

// "simple past of go" -> "go"
function baseWord(html) {
  const link = html.match(/form-of-definition-link[\s\S]*?<a [^>]*title="([^"]+)"/);
  return link ? toText(link[1]) : null;
}

// Wiktionary gives examples as HTML, and usually also split into sentence and translation.
function exampleOf(definition) {
  const parsed = definition.parsedExamples?.[0];
  const parts = [parsed?.example, parsed?.translation].filter(Boolean).map(toText).filter(Boolean);
  return parts.join(" – ") || toText(definition.examples?.[0] ?? "");
}

function candidates(word, language) {
  const lower = word.toLocaleLowerCase();
  // Capitals carry meaning in German nouns; elsewhere they usually just start a sentence.
  const list = language === "German" ? [word, lower] : [lower, word];
  list.push(lower.charAt(0).toLocaleUpperCase() + lower.slice(1));
  const stem = lower.replace(/['’]s$/, "");
  if (stem !== lower) list.push(stem);
  return [...new Set(list)];
}

async function fetchPage(title) {
  if (cache.has(title)) return cache.get(title);
  const res = await fetch(API + encodeURIComponent(title));
  if (!res.ok && res.status !== 404) throw new Error(`Wiktionary returned ${res.status}`);
  const page = res.ok ? await res.json() : {};
  if (cache.size >= 500) cache.delete(cache.keys().next().value);
  cache.set(title, page);
  return page;
}

function parse(page, language) {
  return Object.values(page)
    .flat()
    .filter((entry) => entry.language === language)
    .map((entry) => ({
      partOfSpeech: entry.partOfSpeech,
      senses: entry.definitions
        .map((d) => ({
          text: toText(d.definition),
          example: exampleOf(d),
          base: baseWord(d.definition),
        }))
        .filter((s) => s.text),
    }))
    .filter((entry) => entry.senses.length);
}

const online = async (title, language) => parse(await fetchPage(title), language);

async function find(word, language, getEntries) {
  for (const title of candidates(word, language)) {
    const entries = await getEntries(title, language);
    if (entries.length) return { title, entries };
  }
  return null;
}

async function lookupIn(getEntries, word, language) {
  const main = await find(word, language, getEntries);
  if (!main) return { found: false };
  // If the main sense is an inflected form, also fetch the word that carries the real meaning.
  const base = main.entries[0].senses[0].base;
  let baseResult = null;
  if (base && base !== main.title) {
    baseResult = await find(base, language, getEntries).catch(() => null);
  }
  return { found: true, ...main, base: baseResult };
}

async function findWord({ word, language, code }) {
  const installed = await offline.status(code).catch(() => null);
  if (!installed) return lookupIn(online, word, language);
  const local = await lookupIn((title) => offline.entries(code, title), word, language)
    .catch(() => ({ found: false }));
  if (local.found) return local;
  // Not in the download: try online, but being offline just means "not found".
  return lookupIn(online, word, language).catch(() => local);
}

async function lookup(request) {
  const result = await findWord(request);
  if (result.found) {
    const describe = (entry, base) => levels.describe(request.code, entry, base).catch(() => null);
    result.usage = await describe(result, result.base);
    if (result.base) result.base = { ...result.base, usage: await describe(result.base) };
  }
  return result;
}

const handlers = {
  lookup,
  offlineStatus: ({ code }) => offline.status(code),
  offlineRemove: ({ code }) => offline.remove(code),
};

ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!Object.hasOwn(handlers, msg?.type)) return;
  handlers[msg.type](msg).then(
    (result) => sendResponse(result ?? null),
    (err) => sendResponse({ error: String(err.message || err) })
  );
  return true; // keep the channel open for the async reply
});

// Downloads run over a port: closing it cancels, and the page's regular pings
// stop the browser from suspending this script halfway through.
ext.runtime.onConnect.addListener((port) => {
  if (port.name !== "offlineInstall") return;
  const controller = new AbortController();
  port.onDisconnect.addListener(() => controller.abort());
  const post = (msg) => { if (!controller.signal.aborted) port.postMessage(msg); };
  port.onMessage.addListener(({ code }) => {
    if (!code) return; // a ping
    offline.install(code, controller.signal, (phase, part) => post({ phase, part })).then(
      () => post({ done: true }),
      (err) => post({ error: String(err.message || err) })
    );
  });
});
