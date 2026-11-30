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

const LANGUAGE = /(?:^|\s)(?:lang(?:uage)?-|highlight-(?:source|text)-)([\w#+-]+)/;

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

const WORD_LIST_STYLE = /mso-list:\s*l\d+\s+level(\d+)/;
const ORDERED_MARKER = /^(\d+|[a-z]{1,4})[.)]$/i;

function isWordListItem(el: Element | null): el is Element {
  return (
    el?.localName === "p" &&
    (/(^|\s)MsoListParagraph/.test(el.getAttribute("class") ?? "") || WORD_LIST_STYLE.test(styleOf(el)))
  );
}

/** Removes the list marker Word writes into the paragraph and returns its text. */
function takeMarker(p: Element): string {
  const ignore = Array.from(p.querySelectorAll("span")).find((span) => /mso-list:\s*ignore/.test(styleOf(span)));
  const marker = (ignore?.textContent ?? "").replace(/[\s\u00a0]+/g, "");
  const walker = p.ownerDocument.createTreeWalker(p, NodeFilter.SHOW_COMMENT);
  let start: Comment | null = null;
  while (!start && walker.nextNode()) {
    const comment = walker.currentNode as Comment;
    if (/if\s+!supportLists/i.test(comment.data)) start = comment;
  }
  if (!start) {
    ignore?.remove();
    return marker;
  }
  let node: ChildNode | null = start;
  while (node) {
    const next: ChildNode | null = node.nextSibling;
    const isEnd = node.nodeType === Node.COMMENT_NODE && /endif/i.test((node as Comment).data);
    node.remove();
    if (isEnd) break;
    node = next;
  }
  return marker;
}

function buildWordLists(doc: Document, paragraphs: Element[]): Element[] {
  const roots: Element[] = [];
  let stack: { level: number; list: Element }[] = [];
  for (const p of paragraphs) {
    const level = Number(WORD_LIST_STYLE.exec(styleOf(p))?.[1] ?? 1);
    const tag = ORDERED_MARKER.test(takeMarker(p)) ? "ol" : "ul";
    while (stack.length > 1 && level < stack[stack.length - 1].level) stack.pop();
    const top = stack[stack.length - 1];
    if (!top || (stack.length === 1 && level <= top.level && top.list.localName !== tag)) {
      const root = doc.createElement(tag);
      roots.push(root);
      stack = [{ level, list: root }];
    } else if (level > top.level) {
      const sub = doc.createElement(tag);
      (top.list.lastElementChild ?? top.list).append(sub);
      stack.push({ level, list: sub });
    }
    const li = doc.createElement("li");
    li.append(...Array.from(p.childNodes));
    stack[stack.length - 1].list.append(li);
  }
  return roots;
}

/** Word and Outlook: rebuild lists from styled paragraphs; map title styles to headings. */
export function cleanWord(doc: Document): void {
  for (const p of Array.from(doc.querySelectorAll("p"))) {
    if (!p.isConnected || !isWordListItem(p)) continue;
    const run: Element[] = [p];
    let next = p.nextElementSibling;
    while (isWordListItem(next)) {
      run.push(next);
      next = next.nextElementSibling;
    }
    p.before(...buildWordLists(doc, run));
    run.forEach((paragraph) => paragraph.remove());
  }
  doc.querySelectorAll("p.MsoTitle").forEach((p) => rename(p, "h1"));
  doc.querySelectorAll("p.MsoSubtitle").forEach((p) => rename(p, "h2"));
}

/** Confluence, Notion, Slack, GitHub: code block languages and emoji images. */
export function cleanApps(doc: Document): void {
  for (const pre of Array.from(doc.querySelectorAll("pre"))) {
    const brush = /brush:\s*([\w#+-]+)/.exec(pre.getAttribute("data-syntaxhighlighter-params") ?? "")?.[1];
    const language = (pre.closest("[data-language]")?.getAttribute("data-language") ?? brush ?? "").trim().toLowerCase();
    const hasClass = LANGUAGE.test(`${pre.getAttribute("class") ?? ""} ${pre.querySelector("code")?.getAttribute("class") ?? ""}`);
    if (/^[\w#+-]+$/.test(language) && language !== "plain" && language !== "none" && !hasClass) {
      pre.classList.add(`language-${language}`);
    }
  }
  for (const img of Array.from(doc.querySelectorAll("img"))) {
    const alt = img.getAttribute("data-stringify-emoji") ?? img.getAttribute("alt") ?? "";
    if (!alt) continue;
    if (img.hasAttribute("data-stringify-emoji") || /^:[\w+-]+:$/.test(alt) || img.classList.contains("emoji")) {
      img.replaceWith(doc.createTextNode(alt));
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
  cleanWord(doc);
  cleanApps(doc);
  cleanImages(doc);
  cleanGeneric(doc);
}
