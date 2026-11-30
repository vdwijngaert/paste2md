import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "../src/convert";

/** A Word list paragraph as it appears on the clipboard. */
function item(text: string, marker: string, level = 1, list = "l0"): string {
  const font = marker.length === 1 && !/[a-z0-9]/i.test(marker) ? "Symbol" : "Calibri";
  return (
    `<p class=MsoListParagraphCxSpMiddle style='text-indent:-18.0pt;mso-list:${list} level${level} lfo1'>` +
    `<![if !supportLists]><span style='font-family:${font};mso-fareast-font-family:${font}'>` +
    `<span style='mso-list:Ignore'>${marker}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp; </span></span></span><![endif]>` +
    `${text}<o:p></o:p></p>`
  );
}

describe("Word / Outlook cleanup", () => {
  it("rebuilds a bulleted list", () => {
    const html = `<p class=MsoNormal>Intro<o:p></o:p></p>${item("One", "·")}${item("Two", "·")}<p class=MsoNormal>Outro</p>`;
    expect(htmlToMarkdown(html)).toBe("Intro\n\n- One\n- Two\n\nOutro");
  });

  it("rebuilds a numbered list", () => {
    const html = item("First", "1.") + item("Second", "2.") + item("Third", "3.");
    expect(htmlToMarkdown(html)).toBe("1. First\n2. Second\n3. Third");
  });

  it("rebuilds nested and mixed lists", () => {
    const html =
      item("Parent", "1.") + item("Child a", "a.", 2) + item("Deep", "o", 3) + item("Child b", "b.", 2) + item("Next", "2.");
    expect(htmlToMarkdown(html)).toBe("1. Parent\n   1. Child a\n      - Deep\n   2. Child b\n2. Next");
  });

  it("starts a new list when the type changes at the top level", () => {
    const html = item("Bullet", "·") + item("Number", "1.", 1, "l1");
    expect(htmlToMarkdown(html)).toBe("- Bullet\n\n1. Number");
  });

  it("handles the comment form of the conditional block and inline formatting", () => {
    const html =
      "<p class=MsoListParagraph style='mso-list:l0 level1 lfo1'><!--[if !supportLists]--><span style='mso-list:Ignore'>1)<span>&nbsp;</span></span><!--[endif]-->A <b>bold</b> item</p>";
    expect(htmlToMarkdown(html)).toBe("1. A **bold** item");
  });

  it("handles a marker span without a conditional block", () => {
    const html = "<p style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>·&nbsp;&nbsp;</span>Item</p>";
    expect(htmlToMarkdown(html)).toBe("- Item");
  });

  it("leaves numbered headings alone", () => {
    const html = "<h1 style='mso-list:l0 level1 lfo1'>Heading</h1>";
    expect(htmlToMarkdown(html)).toBe("# Heading");
  });

  it("maps title and subtitle styles to headings and drops Office conditional content", () => {
    const html =
      "<!--[if gte mso 9]><xml><o:OfficeDocumentSettings></o:OfficeDocumentSettings></xml><![endif]-->" +
      "<p class=MsoTitle>Report<o:p></o:p></p><p class=MsoSubtitle>Draft</p><p class=MsoNormal><o:p>&nbsp;</o:p></p><p class=MsoNormal>Body</p>";
    expect(htmlToMarkdown(html)).toBe("# Report\n\n## Draft\n\nBody");
  });

  it("continues numbering after an interrupting paragraph", () => {
    const html = item("One", "1.") + item("Two", "2.") + "<p class=MsoNormal>Break</p>" + item("Three", "3.") + item("Four", "4.");
    expect(htmlToMarkdown(html)).toBe("1. One\n2. Two\n\nBreak\n\n3. Three\n4. Four");
  });

  it("recognises parenthesised and multi-level number markers as ordered", () => {
    expect(htmlToMarkdown(item("A", "(a)") + item("B", "(b)"))).toBe("1. A\n2. B");
    expect(htmlToMarkdown(item("A", "1.1.") + item("B", "1.2."))).toBe("1. A\n2. B");
  });

  it("keeps a list tight when a level is skipped", () => {
    const html = item("A", "1.") + item("B", "·", 3) + item("C", "·", 2) + item("D", "2.");
    expect(htmlToMarkdown(html)).toBe("1. A\n   - B\n   - C\n2. D");
  });

  it("keeps the item text when the conditional block is never closed", () => {
    const html =
      "<p class=MsoListParagraph style='mso-list:l0 level1 lfo1'><!--[if !supportLists]--><span style='mso-list:Ignore'>·</span>Kept text</p>";
    expect(htmlToMarkdown(html)).toBe("- Kept text");
  });
});
