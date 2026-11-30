import TurndownService from "turndown";
import { gfm } from "@joplin/turndown-plugin-gfm";
import { cleanDocument } from "./clean";

const service = new TurndownService({
  headingStyle: "atx",
  hr: "---",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  emDelimiter: "*",
  strongDelimiter: "**",
  linkStyle: "inlined",
});
service.use(gfm);

// Turndown leaves "<" alone, so text such as "List<String>" or "<img ...>"
// would turn into live HTML when the Markdown is rendered.
const escapeMarkdown = service.escape.bind(service);
service.escape = (text) => escapeMarkdown(text).replace(/</g, "\\<");

// Turndown pads list markers to four columns ("-   item"). Use one space and
// indent nested content by the marker width instead.
service.addRule("listItem", {
  filter: "li",
  replacement(content, node, options) {
    const parent = node.parentNode as Element | null;
    let marker = `${options.bulletListMarker} `;
    if (parent?.nodeName === "OL") {
      const parsed = Number.parseInt(parent.getAttribute("start") ?? "1", 10);
      const start = Number.isNaN(parsed) ? 1 : parsed;
      const index = Array.from(parent.children)
        .filter((child) => child.nodeName === "LI")
        .indexOf(node as Element);
      marker = `${start + index}. `;
    }
    const body = content
      .replace(/^\n+/, "")
      .replace(/\n+$/, "\n")
      .replace(/^(\[[ x]\])\s+/, "$1 ")
      .replace(/\n/gm, `\n${" ".repeat(marker.length)}`);
    return marker + body + (node.nextSibling && !/\n$/.test(body) ? "\n" : "");
  },
});

// Inside a table cell the GFM plugin turns newlines into <br>; emit a bare
// newline there instead of the two-space hard break, which would leak spaces.
service.addRule("cellBreak", {
  filter: (node) => node.nodeName === "BR" && node.closest("td,th") !== null,
  replacement: () => "\n",
});

// A fence line, optionally inside blockquotes: marker, then the info string.
const FENCE = /^[\s>]*(`{3,}|~{3,})(.*)$/;

/** Collapses blank lines and strips trailing whitespace outside fenced code blocks. */
export function tidy(markdown: string): string {
  const lines = markdown.split("\n");
  const out: string[] = [];
  let fence: string | null = null;
  let blanks = 0;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const match = FENCE.exec(raw);
    const marker = match?.[1];
    const rest = match?.[2] ?? "";
    if (fence) {
      out.push(raw);
      if (marker && marker[0] === fence[0] && marker.length >= fence.length && rest.trim() === "") fence = null;
      continue;
    }
    // A backtick fence cannot have backticks in its info string; that is inline code.
    if (marker && !(marker[0] === "`" && rest.includes("`"))) fence = marker;
    let line = raw.replace(/[ \t]+$/, "");
    if (line === "") {
      if (++blanks > 1) continue;
    } else {
      blanks = 0;
      const next = lines[i + 1] ?? "";
      if (/ {2}$/.test(raw) && next.trim() !== "") line += "  ";
    }
    out.push(line);
  }
  return out.join("\n").trim();
}

/** Converts clipboard HTML to GitHub-flavoured Markdown. */
export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  cleanDocument(doc);
  return tidy(service.turndown(doc.body));
}

export interface PasteResult {
  markdown: string;
  /** Which clipboard flavour the result came from. */
  source: "html" | "text" | "none";
}

/** Picks the best result for a paste: converted HTML, else the plain text unchanged. */
export function clipboardToMarkdown(html: string, text: string): PasteResult {
  const markdown = html ? htmlToMarkdown(html) : "";
  if (markdown) return { markdown, source: "html" };
  return text ? { markdown: text, source: "text" } : { markdown: "", source: "none" };
}
