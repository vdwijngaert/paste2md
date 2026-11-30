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

const BLOCKS = "p,div,h1,h2,h3,h4,h5,h6,ul,ol,li,table,blockquote,pre,hr";
const FORMATTING = "b,strong,i,em,s,del,strike,u";

const LANGUAGE = /(?:^|\s)lang(?:uage)?-([\w#+-]+)/;
const HIGHLIGHT_WRAPPER = /(?:^|\s)highlight-(?:source|text)-([\w#+-]+)/;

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
  // A button inside a heading or summary is the heading text (accordions), not chrome.
  doc.querySelectorAll("h1 button,h2 button,h3 button,h4 button,h5 button,h6 button,summary button").forEach(unwrap);
  doc.querySelectorAll(JUNK).forEach((el) => el.remove());
  for (const el of Array.from(doc.querySelectorAll("[hidden],[aria-hidden='true'],[style]"))) {
    if (el === doc.body) continue;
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
    if (el.querySelector(BLOCKS)) continue;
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
    const own = [pre, pre.querySelector("code")].map((el) => el?.getAttribute("class") ?? "").join(" ");
    const wrapper = pre.parentElement?.getAttribute("class") ?? "";
    const language = (LANGUAGE.exec(own) ?? HIGHLIGHT_WRAPPER.exec(wrapper))?.[1];
    pre.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
    // Code built from one element per line needs explicit newlines.
    pre.querySelectorAll("div,p").forEach((line) => {
      if (line.nextSibling) line.after("\n");
    });
    const code = doc.createElement("code");
    if (language) code.className = `language-${language}`;
    code.textContent = pre.textContent;
    pre.replaceChildren(code);
  }
}

/** The Markdown formatting an element stands for, so <b> and <strong> compare equal. */
function formattingKind(node: Node | null): string | null {
  const kinds: Record<string, string> = { B: "bold", STRONG: "bold", I: "italic", EM: "italic", S: "strike", DEL: "strike", STRIKE: "strike" };
  return node ? (kinds[node.nodeName] ?? null) : null;
}

/** Repairs inline formatting that would otherwise produce markers Markdown does not parse. */
function tidyInline(doc: Document): void {
  for (const code of Array.from(doc.querySelectorAll("code"))) {
    if (!code.closest("pre") && code.children.length) code.textContent = code.textContent;
  }
  doc.querySelectorAll("h1 br,h2 br,h3 br,h4 br,h5 br,h6 br").forEach((br) => br.replaceWith(" "));
  doc.querySelectorAll("summary").forEach((summary) => rename(summary, "p"));
  // Non-breaking spaces (Word tabs, layout padding) are invisible noise in Markdown.
  const texts = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode;
    if (text.nodeValue?.includes("\u00a0") && !text.parentElement?.closest("pre,code")) {
      text.nodeValue = text.nodeValue.replace(/\u00a0/g, " ");
    }
  }
  // Wrappers with no meaning of their own; removing them makes formatted runs true siblings.
  doc.querySelectorAll("span,font").forEach(unwrap);
  for (const el of Array.from(doc.querySelectorAll(FORMATTING))) {
    // Formatting cannot span blocks in Markdown.
    if (el.querySelector(BLOCKS)) unwrap(el);
  }
  for (const el of Array.from(doc.querySelectorAll(`${FORMATTING},a`))) {
    while (el.lastChild?.nodeName === "BR") el.after(el.lastChild);
    while (el.firstChild?.nodeName === "BR") el.before(el.firstChild);
  }
  for (const el of Array.from(doc.querySelectorAll(FORMATTING))) {
    const kind = formattingKind(el);
    while (el.isConnected && kind && formattingKind(el.nextSibling) === kind) {
      const next = el.nextSibling as Element;
      el.append(...Array.from(next.childNodes));
      next.remove();
    }
  }
}

function cleanLinks(doc: Document): void {
  // Docs sites wrap a heading's whole text in a link to its own anchor; that link is noise.
  for (const a of Array.from(doc.querySelectorAll("h1 a,h2 a,h3 a,h4 a,h5 a,h6 a"))) {
    const heading = a.closest("h1,h2,h3,h4,h5,h6")!;
    const wrapsHeading = a.textContent?.trim() === heading.textContent?.trim();
    if (wrapsHeading && (a.getAttribute("href") ?? "").includes("#")) unwrap(a);
  }
  for (const a of Array.from(doc.querySelectorAll("a"))) {
    const href = (a.getAttribute("href") ?? "").trim();
    if (!href || href === "#" || /^javascript:/i.test(href)) {
      unwrap(a);
    } else if (!a.textContent?.trim() && !a.querySelector("img")) {
      a.remove();
    } else {
      a.removeAttribute("title");
      // A link around block content (a card) cannot be written as a Markdown link; keep one line.
      if (a.querySelector(BLOCKS)) {
        a.querySelectorAll(BLOCKS).forEach((block) => block.after(" "));
        const label = (a.textContent ?? "").replace(/\s+/g, " ").trim();
        if (label) a.textContent = label;
        else a.replaceChildren(a.querySelector("img")!);
      }
    }
  }
}

function tightenLists(doc: Document): void {
  // A list placed directly inside a list (Google Docs, many web pages) belongs to the item before it.
  for (const list of Array.from(doc.querySelectorAll("ul > ul, ul > ol, ol > ul, ol > ol"))) {
    const previous = list.previousElementSibling;
    if (previous?.localName === "li") previous.append(list);
  }
  for (const li of Array.from(doc.querySelectorAll("li"))) {
    const blocks = Array.from(li.children).filter((el) => el.localName === "p" || el.localName === "div");
    const first = Array.from(li.childNodes).find(
      (node) => node.nodeType === Node.ELEMENT_NODE || (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()),
    );
    if (blocks.length !== 1 || blocks[0] !== first) continue;
    const nodes = Array.from(li.childNodes);
    // Only when nothing but nested lists follows; other content must stay a separate paragraph.
    const onlyListsFollow = nodes
      .slice(nodes.indexOf(first) + 1)
      .every((node) => node.nodeName === "UL" || node.nodeName === "OL" || !node.textContent?.trim());
    if (onlyListsFollow) unwrap(blocks[0]);
  }
}

/** Makes every cell something a Markdown table can hold, so no table falls back to raw HTML. */
function flattenCells(doc: Document): void {
  for (const cell of Array.from(doc.querySelectorAll("td,th"))) {
    for (const heading of Array.from(cell.querySelectorAll("h1,h2,h3,h4,h5,h6"))) {
      rename(heading, "strong").after(doc.createElement("br"));
    }
    cell.querySelectorAll("hr").forEach((hr) => hr.remove());
    for (const li of Array.from(cell.querySelectorAll("li"))) {
      li.before(doc.createElement("br"));
      li.prepend("• ");
      li.after(doc.createElement("br"));
    }
    cell.querySelectorAll("li,ul,ol,blockquote").forEach(unwrap);
    for (const pre of Array.from(cell.querySelectorAll("pre"))) {
      const lines = (pre.textContent ?? "").split("\n").filter((line) => line.trim() !== "");
      pre.replaceWith(
        ...lines.flatMap((line) => {
          const code = doc.createElement("code");
          code.textContent = line;
          return [doc.createElement("br"), code, doc.createElement("br")];
        }),
      );
    }
    // Collapse the separators added above and trim them from the cell edges.
    for (const br of Array.from(cell.querySelectorAll("br"))) {
      let next = br.nextSibling;
      while (next?.nodeType === Node.TEXT_NODE && !next.textContent?.trim()) next = next.nextSibling;
      if (next?.nodeName === "BR") br.remove();
    }
    const isEdge = (node: Node | null) => node?.nodeName === "BR" || (node?.nodeType === Node.TEXT_NODE && !node.textContent?.trim());
    while (isEdge(cell.firstChild)) cell.firstChild!.remove();
    while (isEdge(cell.lastChild)) cell.lastChild!.remove();

    const span = Number.parseInt(cell.getAttribute("colspan") ?? "1", 10) || 1;
    cell.removeAttribute("colspan");
    for (let i = 1; i < Math.min(span, 50); i++) cell.after(doc.createElement(cell.localName));
  }
}

/** Gives every table an explicit header row: its own, or its first row promoted. */
function promoteTableHeaders(doc: Document): void {
  for (const table of Array.from(doc.querySelectorAll("table"))) {
    table.querySelectorAll(":scope > colgroup, :scope > col").forEach((el) => el.remove());
    if (table.querySelector(":scope > thead")) continue;
    const firstRow = table.querySelector("tr");
    if (!firstRow || firstRow.closest("table") !== table) continue;
    for (const cell of Array.from(firstRow.children)) {
      if (cell.localName === "td") rename(cell, "th");
    }
    const head = doc.createElement("thead");
    head.append(firstRow);
    const caption = table.querySelector(":scope > caption");
    if (caption) caption.after(head);
    else table.prepend(head);
  }
}

const WORD_LIST_STYLE = /mso-list:\s*l\d+\s+level(\d+)/;
const ORDERED_MARKER = /^\(?(\d+(?:\.\d+)*|[a-z]{1,4})[.)]$/i;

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
  let end: ChildNode | null = start?.nextSibling ?? null;
  while (end && !(end.nodeType === Node.COMMENT_NODE && /endif/i.test((end as Comment).data))) end = end.nextSibling;
  if (!start || !end) {
    // No well-formed conditional block: remove only the marker itself.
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

/** A list element that continues Word's numbering when the first marker is not 1. */
function newWordList(doc: Document, tag: string, marker: string): Element {
  const list = doc.createElement(tag);
  const first = /(\d+)[.)]$/.exec(marker)?.[1];
  if (tag === "ol" && first && Number(first) > 1) list.setAttribute("start", first);
  return list;
}

function buildWordLists(doc: Document, paragraphs: Element[]): Element[] {
  const roots: Element[] = [];
  let stack: { level: number; list: Element }[] = [];
  for (const p of paragraphs) {
    const level = Number(WORD_LIST_STYLE.exec(styleOf(p))?.[1] ?? 1);
    const marker = takeMarker(p);
    const tag = ORDERED_MARKER.test(marker) ? "ol" : "ul";
    while (stack.length > 1 && level <= stack[stack.length - 2].level) stack.pop();
    const top = stack[stack.length - 1];
    if (!top || (stack.length === 1 && level <= top.level && top.list.localName !== tag)) {
      const root = newWordList(doc, tag, marker);
      roots.push(root);
      stack = [{ level, list: root }];
    } else if (level > top.level) {
      const sub = newWordList(doc, tag, marker);
      (top.list.lastElementChild ?? top.list).append(sub);
      stack.push({ level, list: sub });
    } else {
      // A level between two open ones (1, 3, then 2) stays in the innermost list.
      top.level = level;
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
  // Wikipedia: the "[edit]" link next to every section heading.
  doc.querySelectorAll(".mw-editsection").forEach((el) => el.remove());
  // Editors such as VS Code copy code as a monospace, whitespace-preserving div.
  for (const div of Array.from(doc.querySelectorAll("div[style]"))) {
    const style = styleOf(div);
    if (/white-space:\s*pre/.test(style) && /font-family:[^;]*mono/.test(style) && !div.closest("pre")) rename(div, "pre");
  }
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
  tidyInline(doc);
  cleanLinks(doc);
  tightenLists(doc);
  flattenCells(doc);
  promoteTableHeaders(doc);
}

/** Rewrites a parsed clipboard document in place so Turndown produces clean Markdown. */
export function cleanDocument(doc: Document): void {
  cleanWord(doc);
  cleanApps(doc);
  cleanImages(doc);
  cleanGeneric(doc);
}
