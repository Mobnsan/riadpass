import "server-only";
import { env } from "cloudflare:workers";
import { query } from "./db";
import { type FlatStrings, isWorldLanguage, languageInfo } from "./machine-dict";

export type TranslationScope = "guest" | "staff";

type Stored = { t: FlatStrings; s: FlatStrings };
type Ai = { run: (model: string, input: unknown) => Promise<unknown> };

const MODELS = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-4-scout-17b-16e-instruct"];
const CHUNK = 40;
const memory = new Map<string, Promise<FlatStrings | null>>();

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function ai(): Ai | null {
  const binding = (env as { AI?: Ai }).AI;
  return binding && typeof binding.run === "function" ? binding : null;
}

async function hashOf(source: FlatStrings): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(Object.entries(source).sort(([a], [b]) => (a < b ? -1 : 1))));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}

function placeholders(text: string): string {
  return (text.match(/\{\w+\}/g) ?? []).sort().join("|");
}

function topRepeat(text: string): number {
  const counts = new Map<string, number>();
  for (const word of text.toLowerCase().split(/[\s.,;:!?…()]+/u)) if ([...word].length >= 4) counts.set(word, (counts.get(word) ?? 0) + 1);
  return Math.max(0, ...counts.values());
}

function looksBroken(source: string, text: string): boolean {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length >= 6 && new Set(words).size / words.length < 0.6) return true;
  if (topRepeat(text) >= 3 && topRepeat(text) > topRepeat(source) + 1) return true;
  const sourceLength = Math.max(source.length, 8);
  if (text.length > sourceLength * 4 + 40) return true;
  return /(.{3,})\1{3,}/u.test(text);
}

function textOf(result: unknown): string {
  if (typeof result === "string") return result;
  if (result && typeof result === "object") {
    const r = result as { response?: unknown; choices?: { message?: { content?: unknown } }[] };
    if (typeof r.response === "string") return r.response;
    if (r.response && typeof r.response === "object") return JSON.stringify(r.response);
    const content = r.choices?.[0]?.message?.content;
    if (typeof content === "string") return content;
  }
  return "";
}

function parseObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(text.slice(start, end + 1));
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function translateChunk(binding: Ai, code: string, scope: TranslationScope, entries: [string, string][]): Promise<FlatStrings> {
  const { name, native } = languageInfo(code);
  const ids = entries.map((_, i) => `k${i}`);
  const context =
    scope === "guest"
      ? "a mobile web page where hotel and riad guests in Morocco fill in the official police registration form before arrival"
      : "the reception and management dashboard used by riad and hotel staff in Morocco";
  const started = Date.now();
  const system = [
    `You are a professional translator. Translate user-interface text for ${context}.`,
    `Target language: ${name}${native && native !== name ? ` (${native})` : ""}, ISO code "${code}". Write it in the script normally used for this language.`,
    "Reply with only one JSON object that has exactly the same keys as the input and the translated text as values.",
    "Keep placeholders such as {0}, {1}, {n} or {name} exactly as they are. Keep brand names like RiadPass, and codes like CNIE, MRZ, STDN, QR, PDF, Law 09-08, unchanged.",
    "Use short, natural, polite wording suitable for buttons and labels.",
    "The reply must be valid JSON with double-quoted strings. Inside the text, write apostrophes as ’ and never use a straight double quote.",
  ].join("\n");
  const out: FlatStrings = {};
  const ask = async (model: string, todo: (readonly [[string, string], string])[]) => {
    try {
      const result = await withTimeout(
        binding.run(model, {
          messages: [
            { role: "system", content: system },
            { role: "user", content: JSON.stringify(Object.fromEntries(todo.map(([[, text], id]) => [id, text]))) },
          ],
          max_tokens: 3000,
          temperature: 0.2,
          response_format: { type: "json_object" },
        }),
        40000,
      );
      const parsed = parseObject(textOf(result));
      if (!parsed) return;
      for (const [[key, text], id] of todo) {
        const value = parsed[id];
        if (typeof value === "string" && value.trim() && placeholders(value) === placeholders(text) && !looksBroken(text, value.trim())) out[key] = value.trim();
      }
    } catch {
      return;
    }
  };
  const pending = () => entries.map((entry, i) => [entry, ids[i]] as const).filter(([[key]]) => !(key in out));
  const rounds: [string, number][] = [[MODELS[0], entries.length], [MODELS[0], 8], [MODELS[1], 8]];
  for (const [round, [model, size]] of rounds.entries()) {
    const todo = pending();
    if (!todo.length || (round > 0 && Date.now() - started > 30000)) break;
    const groups: (typeof todo)[] = [];
    for (let i = 0; i < todo.length; i += size) groups.push(todo.slice(i, i + size));
    await Promise.all(groups.map((group) => ask(model, group)));
  }
  return Object.keys(out).length >= entries.length * 0.5 ? out : {};
}

async function load(scope: TranslationScope, code: string, source: FlatStrings): Promise<FlatStrings | null> {
  const hash = await hashOf(source);
  const [row] = await query((sql) => sql<{ source_hash: string; strings: Stored }[]>`
    select source_hash, strings from ui_translations where scope = ${scope} and language = ${code}`);
  if (row?.source_hash === hash) return row.strings.t;
  const binding = ai();
  const previous = row?.strings ?? { t: {}, s: {} };
  const reused: FlatStrings = {};
  const missing: [string, string][] = [];
  for (const [key, text] of Object.entries(source)) {
    if (previous.s[key] === text && previous.t[key]) reused[key] = previous.t[key];
    else missing.push([key, text]);
  }
  if (!binding) return row ? reused : null;
  const chunks: [string, string][][] = [];
  for (let i = 0; i < missing.length; i += CHUNK) chunks.push(missing.slice(i, i + CHUNK));
  const results = await Promise.all(chunks.map((chunk) => translateChunk(binding, code, scope, chunk)));
  const translated: FlatStrings = Object.assign({}, reused, ...results);
  const covered = Object.keys(translated).length;
  if (covered < Object.keys(source).length * 0.8) return null;
  const complete = covered === Object.keys(source).length;
  const stored: Stored = { t: translated, s: Object.fromEntries(Object.keys(translated).map((k) => [k, source[k]])) };
  await query((sql) => sql`
    insert into ui_translations (scope, language, source_hash, strings)
    values (${scope}, ${code}, ${complete ? hash : `partial-${hash}`}, ${sql.json(stored as never)})
    on conflict (scope, language) do update set source_hash = excluded.source_hash, strings = excluded.strings, created_at = now()`);
  return translated;
}

export function machineTranslation(scope: TranslationScope, code: string, source: FlatStrings): Promise<FlatStrings | null> {
  if (!isWorldLanguage(code)) return Promise.resolve(null);
  const key = `${scope}:${code}`;
  const cached = memory.get(key);
  if (cached) return cached;
  const pending = load(scope, code, source).catch(() => null);
  memory.set(key, pending);
  pending.then((value) => {
    if (value) stored.delete(key);
    if (value && Object.keys(value).length < Object.keys(source).length) memory.delete(key);
  });
  setTimeout(() => memory.delete(key), 10 * 60 * 1000);
  return pending;
}

const stored = new Map<string, { at: number; strings: FlatStrings | null }>();

export async function cachedTranslation(scope: TranslationScope, code: string, source: FlatStrings): Promise<FlatStrings | null> {
  if (!isWorldLanguage(code)) return null;
  const key = `${scope}:${code}`;
  const hit = stored.get(key);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.strings;
  try {
    const [row] = await query((sql) => sql<{ strings: Stored }[]>`
      select strings from ui_translations where scope = ${scope} and language = ${code}`);
    const strings = row ? Object.fromEntries(Object.entries(row.strings.t).filter(([k]) => row.strings.s[k] === source[k])) : null;
    const usable = strings && Object.keys(strings).length >= Object.keys(source).length * 0.8 ? strings : null;
    stored.set(key, { at: Date.now(), strings: usable });
    return usable;
  } catch {
    return null;
  }
}
