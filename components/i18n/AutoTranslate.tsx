"use client";

import { useEffect } from "react";

type Lang = "es" | "en" | "pt" | "it" | "fr";
const LANGS = ["es", "en", "pt", "it", "fr"];
const SKIP_SEL =
  'script,style,noscript,textarea,pre,code,kbd,samp,[contenteditable="true"],[translate="no"],.no-translate,.krypton-msg,.krypton-md';
const SKIP_PATH = ["/admin", "/lab", "/terms", "/privacy"];
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const CACHE = "krypton-i18n-v1-";

type St = { src: string; out: string };
const tState = new WeakMap<Text, St>();
const aState = new WeakMap<Element, Record<string, St>>();
const liveT = new Set<Text>();
const liveA = new Set<Element>();

const keyOf = (s: string) => s.replace(/\s+/g, " ").trim();
const worth = (k: string) =>
  k.length >= 2 &&
  k.length <= 280 &&
  /[A-Za-zÀ-ÿ]/.test(k) &&
  !/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(k) &&
  !/^(https?:\/\/|www\.)/i.test(k);

/** Traduce la interfaz en vivo al idioma elegido y guarda las traducciones en el dispositivo. */
export default function AutoTranslate() {
  useEffect(() => {
    let lang: Lang = "es";
    let off = false;
    let timer = 0;
    let lastRun = 0;
    let blocked = false;
    let need = new Set<string>();
    const cache: Record<string, string> = {};
    const inflight = new Set<string>();
    const failedAt = new Map<string, number>();

    const readLang = (): Lang => {
      try {
        const l = localStorage.getItem("krypton-lang");
        return l && LANGS.includes(l) ? (l as Lang) : "es";
      } catch {
        return "es";
      }
    };
    const loadCache = () => {
      for (const k of Object.keys(cache)) delete cache[k];
      if (lang === "es") return;
      try {
        const raw = localStorage.getItem(CACHE + lang);
        if (raw) Object.assign(cache, JSON.parse(raw));
      } catch {
        /* sin almacenamiento */
      }
    };
    const saveCache = () => {
      try {
        localStorage.setItem(CACHE + lang, JSON.stringify(cache));
      } catch {
        /* sin almacenamiento */
      }
    };
    const want = (k: string) => {
      if (inflight.has(k)) return;
      const f = failedAt.get(k);
      if (f && Date.now() - f < 60000) return;
      need.add(k);
    };

    const doText = (node: Text) => {
      const cur = node.nodeValue ?? "";
      const st = tState.get(node);
      const src = st && st.out === cur ? st.src : cur;
      const k = keyOf(src);
      if (!worth(k)) return;
      if (lang === "es" || blocked) {
        if (st && st.out === cur) {
          node.nodeValue = src;
          tState.delete(node);
          liveT.delete(node);
        }
        return;
      }
      const tr = cache[k];
      if (tr === undefined) {
        want(k);
        return;
      }
      const lead = (src.match(/^\s*/) ?? [""])[0];
      const trail = (src.match(/\s*$/) ?? [""])[0];
      const out = lead + tr + trail;
      if (out !== cur) node.nodeValue = out;
      tState.set(node, { src, out });
      liveT.add(node);
    };

    const doAttr = (el: Element, name: string) => {
      const cur = el.getAttribute(name);
      if (cur == null) return;
      const rec = aState.get(el) ?? {};
      const st = rec[name];
      const src = st && st.out === cur ? st.src : cur;
      const k = keyOf(src);
      if (!worth(k)) return;
      if (lang === "es" || blocked) {
        if (st && st.out === cur) {
          el.setAttribute(name, src);
          delete rec[name];
        }
        return;
      }
      const tr = cache[k];
      if (tr === undefined) {
        want(k);
        return;
      }
      if (tr !== cur) el.setAttribute(name, tr);
      rec[name] = { src, out: tr };
      aState.set(el, rec);
      liveA.add(el);
    };

    const chunkFetch = async (chunk: string[], myLang: Lang) => {
      try {
        const res = await fetch("/api/i18n", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lang: myLang, texts: chunk }),
        });
        if (!res.ok) throw new Error("http " + res.status);
        const j = (await res.json()) as { map?: Record<string, string> };
        if (off || myLang !== lang) return;
        for (const k of chunk) {
          const v = j.map?.[k];
          if (v) cache[k] = v;
          else failedAt.set(k, Date.now());
        }
        saveCache();
      } catch {
        chunk.forEach((k) => failedAt.set(k, Date.now()));
      } finally {
        chunk.forEach((k) => inflight.delete(k));
        if (!off && myLang === lang) schedule();
      }
    };

    const flush = async (keys: string[]) => {
      const myLang = lang;
      const todo = keys.filter((k) => !inflight.has(k));
      if (!todo.length) return;
      todo.forEach((k) => inflight.add(k));
      const chunks: string[][] = [];
      for (let i = 0; i < todo.length; i += 40) chunks.push(todo.slice(i, i + 40));
      for (let i = 0; i < chunks.length; i += 3) {
        if (off || myLang !== lang) {
          chunks.slice(i).forEach((c) => c.forEach((k) => inflight.delete(k)));
          return;
        }
        await Promise.all(chunks.slice(i, i + 3).map((c) => chunkFetch(c, myLang)));
      }
    };

    const scan = () => {
      if (off || !document.body) return;
      blocked = SKIP_PATH.some((p) => location.pathname === p || location.pathname.startsWith(p + "/"));
      need = new Set<string>();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode(n: Node): number {
          if (n.nodeType === 1) {
            const el = n as Element;
            if (el.matches(SKIP_SEL)) return NodeFilter.FILTER_REJECT;
            for (const a of ATTRS) if (el.hasAttribute(a)) doAttr(el, a);
            return NodeFilter.FILTER_SKIP;
          }
          doText(n as Text);
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      while (walker.nextNode()) {
        /* el trabajo ocurre en acceptNode */
      }
      for (const n of Array.from(liveT)) if (!n.isConnected) liveT.delete(n);
      for (const e of Array.from(liveA)) if (!e.isConnected) liveA.delete(e);
      if (need.size) void flush(Array.from(need));
    };

    function schedule() {
      if (timer || off) return;
      if (lang === "es" && liveT.size === 0 && liveA.size === 0) return;
      const wait = Math.max(150, 450 - (Date.now() - lastRun));
      timer = window.setTimeout(() => {
        timer = 0;
        lastRun = Date.now();
        scan();
      }, wait);
    }

    const apply = () => {
      const next = readLang();
      if (next === lang && Object.keys(cache).length) return;
      lang = next;
      loadCache();
      failedAt.clear();
      schedule();
    };

    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        const t = m.target instanceof Element ? m.target : m.target.parentElement;
        if (t && !t.closest(SKIP_SEL)) {
          schedule();
          return;
        }
      }
    });
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });

    const onLang = () => {
      const next = readLang();
      if (next !== lang) {
        lang = next;
        loadCache();
        failedAt.clear();
      }
      if (timer) {
        clearTimeout(timer);
        timer = 0;
      }
      schedule();
    };
    window.addEventListener("krypton-lang", onLang);
    window.addEventListener("storage", onLang);

    // Espera a que termine la hidratacion antes de tocar el texto
    const boot = window.setTimeout(() => {
      lang = readLang();
      loadCache();
      lastRun = 0;
      if (lang !== "es") scan();
    }, 900);
    void apply;

    return () => {
      off = true;
      clearTimeout(boot);
      if (timer) clearTimeout(timer);
      mo.disconnect();
      window.removeEventListener("krypton-lang", onLang);
      window.removeEventListener("storage", onLang);
    };
  }, []);

  return null;
}
