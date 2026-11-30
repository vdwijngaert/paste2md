/** Replaces an element with its children. */
export function unwrap(el: Element): void {
  el.replaceWith(...Array.from(el.childNodes));
}

/** Replaces an element with a new one of another tag, keeping children and dropping attributes. */
export function rename(el: Element, tag: string): Element {
  const next = el.ownerDocument.createElement(tag);
  next.append(...Array.from(el.childNodes));
  el.replaceWith(next);
  return next;
}

/** The element's inline style, lower-cased. */
export function styleOf(el: Element): string {
  return (el.getAttribute("style") ?? "").toLowerCase();
}

/** Keeps images with a web address; drops embedded, local and source-less ones. */
export function cleanImages(doc: Document): void {
  for (const img of Array.from(doc.querySelectorAll("img"))) {
    let src = (img.getAttribute("src") ?? "").trim();
    if (src.startsWith("//")) src = `https:${src}`;
    if (/^https?:\/\//i.test(src)) {
      img.setAttribute("src", src);
      img.removeAttribute("title");
    } else {
      img.remove();
    }
  }
}

const JUNK =
  "script,style,noscript,template,iframe,object,embed,svg,canvas,button,select,textarea,source,input:not([type=checkbox])";

function removeJunk(doc: Document): void {
  doc.querySelectorAll(JUNK).forEach((el) => el.remove());
  for (const el of Array.from(doc.querySelectorAll("[hidden],[aria-hidden='true'],[style]"))) {
    if (el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true" || /display:\s*none/.test(styleOf(el))) {
      el.remove();
    }
  }
}

function styleToSemantics(doc: Document): void {
  for (const el of Array.from(doc.querySelectorAll("span[style],font[style],b[style],strong[style]"))) {
    const style = styleOf(el);
    if (el.localName === "b" || el.localName === "strong") {
      if (/font-weight:\s*(normal|400)/.test(style)) unwrap(el);
      continue;
    }
    const tags: string[] = [];
    if (/font-weight:\s*(bold|[6-9]00)/.test(style) && !el.closest("b,strong,h1,h2,h3,h4,h5,h6,th")) tags.push("strong");
    if (/font-style:\s*italic/.test(style) && !el.closest("i,em")) tags.push("em");
    if (/text-decoration[^;]*line-through/.test(style) && !el.closest("s,del,strike")) tags.push("del");
    for (const tag of tags) {
      const wrapper = doc.createElement(tag);
      wrapper.append(...Array.from(el.childNodes));
      el.append(wrapper);
    }
  }
}

const LANGUAGE = /(?:^|\s)(?:lang(?:uage)?-|highlight-(?:source|text)-)([\w#+-]+)/;

function normalisePre(doc: Document): void {
  for (const pre of Array.from(doc.querySelectorAll("pre"))) {
    const classes = [pre, pre.querySelector("code"), pre.parentElement].map((el) => el?.getAttribute("class") ?? "");
    const language = LANGUAGE.exec(classes.join(" "))?.[1];
    pre.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
    const code = doc.createElement("code");
    if (language) code.className = `language-${language}`;
    code.textContent = pre.textContent;
    pre.replaceChildren(code);
  }
}

function cleanLinks(doc: Document): void {
  for (const a of Array.from(doc.querySelectorAll("a"))) {
    const href = (a.getAttribute("href") ?? "").trim();
    if (!href || href === "#" || /^javascript:/i.test(href)) {
      unwrap(a);
    } else if (!a.textContent?.trim() && !a.querySelector("img")) {
      a.remove();
    } else {
      a.removeAttribute("title");
    }
  }
}

function tightenLists(doc: Document): void {
  for (const li of Array.from(doc.querySelectorAll("li"))) {
    const blocks = Array.from(li.children).filter((el) => el.localName === "p" || el.localName === "div");
    const first = Array.from(li.childNodes).find(
      (node) => node.nodeType === Node.ELEMENT_NODE || (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()),
    );
    if (blocks.length === 1 && blocks[0] === first) unwrap(blocks[0]);
  }
}

function promoteTableHeaders(doc: Document): void {
  for (const table of Array.from(doc.querySelectorAll("table"))) {
    if (table.querySelector("th")) continue;
    const firstRow = table.querySelector("tr");
    if (!firstRow) continue;
    for (const cell of Array.from(firstRow.children)) {
      if (cell.localName === "td") rename(cell, "th");
    }
  }
}

/** Source-independent cleanup. */
export function cleanGeneric(doc: Document): void {
  removeJunk(doc);
  styleToSemantics(doc);
  normalisePre(doc);
  cleanLinks(doc);
  tightenLists(doc);
  promoteTableHeaders(doc);
}

/** Rewrites a parsed clipboard document in place so Turndown produces clean Markdown. */
export function cleanDocument(doc: Document): void {
  cleanImages(doc);
  cleanGeneric(doc);
}
