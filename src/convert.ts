import TurndownService from "turndown";
import { gfm } from "@joplin/turndown-plugin-gfm";
import { cleanDocument } from "./clean";

const service = new TurndownService({
  headingStyle: "atx",
  hr: "---",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  emDelimiter: "_",
  strongDelimiter: "**",
  linkStyle: "inlined",
});
service.use(gfm);

// Turndown pads list markers to four columns ("-   item"). Use one space and
// indent nested content by the marker width instead.
service.addRule("listItem", {
  filter: "li",
  replacement(content, node, options) {
    const parent = node.parentNode as Element | null;
    let marker = `${options.bulletListMarker} `;
    if (parent?.nodeName === "OL") {
      const start = Number.parseInt(parent.getAttribute("start") ?? "1", 10) || 1;
      const index = Array.prototype.indexOf.call(parent.children, node);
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

const FENCE = /^\s*(`{3,}|~{3,})/;

/** Collapses blank lines and strips trailing whitespace outside fenced code blocks. */
export function tidy(markdown: string): string {
  const lines = markdown.split("\n");
  const out: string[] = [];
  let fence: string | null = null;
  let blanks = 0;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const marker = FENCE.exec(raw)?.[1];
    if (fence) {
      out.push(raw);
      if (marker && marker[0] === fence[0] && marker.length >= fence.length && raw.trim() === marker) fence = null;
      continue;
    }
    if (marker) fence = marker;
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
