// Downloaded dictionaries: fetches a Yomitan-format zip, and stores it in IndexedDB.
// Words are grouped into hashed buckets, so an import writes thousands of records
// rather than millions, and a lookup only has to read one small bucket.
const offline = (() => {
  const SOURCE = "https://huggingface.co/datasets/daxida/wty-release/resolve/main/latest/dict";
  const BUCKETS = 1024;
  const ROWS_PER_SEGMENT = 200_000; // how much is held in memory before writing it out
  const POS = {
    adj: "Adjective", adv: "Adverb", artic: "Article", char: "Character", conj: "Conjunction",
    contr: "Contraction", counter: "Counter", det: "Determiner", intj: "Interjection",
    abbv: "Abbreviation", n: "Noun", name: "Proper noun", num: "Numeral", phrase: "Phrase",
    postp: "Postposition", pref: "Prefix", prep: "Preposition",
    "prep-phrase": "Prepositional phrase", pron: "Pronoun", prov: "Proverb", ptcl: "Particle",
    ptcpl: "Participle", r: "Root", suf: "Suffix", v: "Verb",
  };

  // ---------- Storage ----------
  const done = (request) => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  let dbPromise = null;
  function openDb() {
    dbPromise ??= (() => {
      const request = indexedDB.open("dictionaries", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("chunks"); // key: [language, bucket, segment]
        request.result.createObjectStore("meta");   // key: language; only finished downloads
      };
      return done(request);
    })();
    dbPromise.catch(() => { dbPromise = null; });
    return dbPromise;
  }

  async function write(action) {
    const tx = (await openDb()).transaction(["chunks", "meta"], "readwrite");
    action(tx.objectStore("chunks"), tx.objectStore("meta"));
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error("Storage failed"));
    });
  }

  const remove = (code) => write((chunks, meta) => {
    meta.delete(code);
    chunks.delete(IDBKeyRange.bound([code], [code, []]));
  });

  async function status(code) {
    const db = await openDb();
    return (await done(db.transaction("meta").objectStore("meta").get(code))) ?? null;
  }

  function bucketOf(word) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < word.length; i++) hash = Math.imul(hash ^ word.charCodeAt(i), 0x01000193);
    return (hash >>> 0) % BUCKETS;
  }

  // ---------- Zip ----------
  async function readZip(blob) {
    const tail = new DataView(await blob.slice(-65557).arrayBuffer());
    let end = tail.byteLength - 22;
    while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error("The downloaded file is damaged");
    const start = tail.getUint32(end + 16, true);
    const directory = await blob.slice(start, start + tail.getUint32(end + 12, true)).arrayBuffer();
    const view = new DataView(directory);
    const files = [];
    for (let at = 0; at + 46 <= view.byteLength && view.getUint32(at, true) === 0x02014b50;) {
      const nameLength = view.getUint16(at + 28, true);
      files.push({
        name: new TextDecoder().decode(new Uint8Array(directory, at + 46, nameLength)),
        method: view.getUint16(at + 10, true),
        size: view.getUint32(at + 20, true),
        offset: view.getUint32(at + 42, true),
      });
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return files;
  }

  async function readJson(blob, file) {
    const header = new DataView(await blob.slice(file.offset, file.offset + 30).arrayBuffer());
    const start = file.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    const data = blob.slice(start, start + file.size);
    return new Response(file.method === 8
      ? data.stream().pipeThrough(new DecompressionStream("deflate-raw"))
      : data).json();
  }

  // ---------- Dictionary format ----------
  const list = (value) => (Array.isArray(value) ? value : value == null ? [] : [value]);
  const kind = (node) => node?.data?.content;

  function plain(node, skip) {
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map((child) => plain(child, skip)).join("");
    if (!node || skip?.(node)) return "";
    return node.tag === "br" ? " " : plain(node.content, skip);
  }

  function findAll(node, test, found = []) {
    for (const child of list(node)) {
      if (typeof child !== "object" || child === null) continue;
      if (test(child)) found.push(child);
      findAll(child.content, test, found);
    }
    return found;
  }

  const notGloss = (node) =>
    ["details", "ol", "ul"].includes(node.tag) || kind(node) === "tags" || kind(node) === "backlink";
  const tidy = (text) => text.replace(/\s+/g, " ").trim();

  function readSenses(glossary) {
    const senses = [];
    for (const item of glossary) {
      if (typeof item === "string") senses.push([tidy(item), ""]);
      else if (item?.type === "text") senses.push([tidy(item.text), ""]);
      else if (item?.type === "structured-content") {
        const glosses = findAll(item.content, (n) => kind(n) === "glosses");
        for (const li of findAll(glosses, (n) => n.tag === "li")) {
          const text = tidy(plain(li.content, notGloss));
          const parts = findAll(li.content, (n) => /^example-sentence-[ab]$/.test(kind(n) ?? ""));
          const original = parts.find((n) => kind(n) === "example-sentence-a");
          const translation = parts.find((n) => kind(n) === "example-sentence-b");
          const example = [original, translation].filter(Boolean).map((n) => tidy(plain(n))).join(" – ");
          if (text) senses.push([text, example]);
        }
      }
    }
    return senses.filter(([text]) => text).slice(0, 6);
  }

  // Stored rows: [word, pos, senses] for an entry, [word, pos, base, description] for an inflection.
  function convert([word, , tags, rules, , glossary]) {
    const pos = `${tags ?? ""} ${rules ?? ""}`.split(" ").map((tag) => POS[tag]).find(Boolean) ?? "";
    const rows = glossary
      .filter((item) => Array.isArray(item) && typeof item[0] === "string")
      .map(([base, how]) => [word, pos, base, list(how).join(", ")]);
    const senses = readSenses(glossary.filter((item) => !Array.isArray(item)));
    if (senses.length) rows.push([word, pos, senses]);
    return rows;
  }

  // ---------- Download ----------
  async function fetchBlob(url, signal, onProgress) {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`The download server returned ${res.status}`);
    const total = Number(res.headers.get("content-length"));
    const parts = [];
    let received = 0;
    for (const reader = res.body.getReader(); ;) {
      const { done: finished, value } = await reader.read();
      if (finished) return new Blob(parts);
      parts.push(value);
      received += value.length;
      if (total) onProgress(Math.min(1, received / total));
    }
  }

  const active = new Set();

  async function install(code, signal, onProgress) {
    if (!/^[a-z]{2}$/.test(code)) throw new Error("Unknown language");
    if (active.has(code)) throw new Error("This dictionary is already downloading in another tab");
    active.add(code);
    try {
      const url = `${SOURCE}/${code}/en/wty-${code}-en.zip`;
      const blob = await fetchBlob(url, signal, (part) => onProgress("Downloading", part));
      const banks = (await readZip(blob)).filter((f) => /^term_bank_\d+\.json$/.test(f.name));
      if (!banks.length) throw new Error("The downloaded file has no words in it");
      await remove(code); // clears anything left by an interrupted attempt

      let buckets = new Map();
      let rowCount = 0;
      let segment = 0;
      const flush = async () => {
        const batch = buckets;
        const number = segment++;
        buckets = new Map();
        rowCount = 0;
        await write((chunks) => {
          for (const [bucket, rows] of batch) chunks.put(JSON.stringify(rows), [code, bucket, number]);
        });
      };

      const totalBytes = banks.reduce((sum, f) => sum + f.size, 0);
      let bytes = 0;
      for (const bank of banks) {
        onProgress("Installing", bytes / totalBytes);
        for (const term of await readJson(blob, bank)) {
          for (const row of convert(term)) {
            const bucket = bucketOf(row[0]);
            if (!buckets.has(bucket)) buckets.set(bucket, []);
            buckets.get(bucket).push(row);
            rowCount++;
          }
        }
        bytes += bank.size;
        signal.throwIfAborted();
        if (rowCount >= ROWS_PER_SEGMENT) await flush();
      }
      await flush();
      signal.throwIfAborted();
      await write((_chunks, meta) => meta.put({ installed: Date.now() }, code));
    } catch (error) {
      if (!(await status(code).catch(() => null))) await remove(code).catch(() => {});
      throw error;
    } finally {
      active.delete(code);
    }
  }

  // ---------- Lookup ----------
  const VARIANT = /alternative|misspelling|obsolete|archaic|dated|dialect|nonstandard|rare|early|abbreviation/i;

  // Returns the same entry shape as the online lookup in background.js.
  async function entries(code, word) {
    const db = await openDb();
    const bucket = bucketOf(word);
    const range = IDBKeyRange.bound([code, bucket], [code, bucket, []]);
    const chunks = await done(db.transaction("chunks").objectStore("chunks").getAll(range));
    const rows = chunks.flatMap((chunk) => JSON.parse(chunk)).filter((row) => row[0] === word);

    // Verb forms come first, so "went" leads with "go". Other forms follow the word's own
    // definitions, so "is" and "the" don't lead with "plural of i" or "modern form of thee".
    const verbForms = new Map();
    const otherForms = new Map();
    const variants = new Map();
    const words = [];
    for (const [, pos, content, how] of rows) {
      if (Array.isArray(content)) {
        words.push({
          partOfSpeech: pos,
          senses: content.map(([text, example]) => ({ text, example, base: null })),
        });
      } else if (content !== word) {
        const group = VARIANT.test(how) ? variants : pos === "Verb" ? verbForms : otherForms;
        if (!group.has(pos)) group.set(pos, new Map());
        const text = `${how || "form"} of ${content}`;
        group.get(pos).set(text, { text, example: "", base: content });
      }
    }
    const toEntries = (group) =>
      [...group].map(([pos, senses]) => ({ partOfSpeech: pos, senses: [...senses.values()] }));
    return [...toEntries(verbForms), ...words, ...toEntries(otherForms), ...toEntries(variants)];
  }

  return { install, remove, status, entries };
})();
