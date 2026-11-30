import { describe, expect, it } from "vitest";
import { clipboardToMarkdown, htmlToMarkdown, tidy } from "../src/convert";

describe("htmlToMarkdown", () => {
  it("converts headings, emphasis and links", () => {
    const html =
      '<h1>Title</h1><h3>Sub</h3><p>Some <strong>bold</strong>, <em>italic</em> and <del>gone</del> text with a <a href="https://example.com/a">link</a>.</p>';
    expect(htmlToMarkdown(html)).toBe(
      "# Title\n\n### Sub\n\nSome **bold**, *italic* and ~~gone~~ text with a [link](https://example.com/a).",
    );
  });

  it("writes tight lists with single-space markers", () => {
    const html = "<ul><li>one</li><li>two<ul><li>nested</li></ul></li></ul><ol><li>first</li><li>second</li></ol>";
    expect(htmlToMarkdown(html)).toBe("- one\n- two\n  - nested\n\n1. first\n2. second");
  });

  it("indents content under ordered items by the marker width", () => {
    const html = '<ol start="9"><li>nine</li><li>ten<ul><li>nested</li></ul></li></ol>';
    expect(htmlToMarkdown(html)).toBe("9. nine\n10. ten\n    - nested");
  });

  it("numbers only list items and honours start=0", () => {
    expect(htmlToMarkdown('<ol start="0"><li>a</li><li>b</li></ol>')).toBe("0. a\n1. b");
    expect(htmlToMarkdown("<ol><li>a</li><ol><li>n</li></ol><li>b</li></ol>")).toContain("2. b");
  });

  it("writes task lists", () => {
    const html = '<ul><li><input type="checkbox" checked> done</li><li><input type="checkbox"> todo</li></ul>';
    expect(htmlToMarkdown(html)).toBe("- [x] done\n- [ ] todo");
  });

  it("writes fenced code blocks with their language, unescaped and unmodified", () => {
    const html = '<pre><code class="language-js">const a = 1;  \n\n\n  b(*c*);</code></pre>';
    expect(htmlToMarkdown(html)).toBe("```js\nconst a = 1;  \n\n\n  b(*c*);\n```");
  });

  it("converts tables and escapes pipes in cells", () => {
    const html =
      "<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>x | y</td></tr></tbody></table>";
    const lines = htmlToMarkdown(html).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^\| A\s+\| B\s+\|$/);
    expect(lines[1]).toMatch(/^\| -+ \| -+ \|$/);
    expect(lines[2]).toMatch(/^\| 1\s+\| x \\\| y\s*\|$/);
  });

  it("converts blockquotes, rules and inline code", () => {
    const html = "<blockquote><p>Quoted</p></blockquote><hr><p>Use <code>npm test</code></p>";
    expect(htmlToMarkdown(html)).toBe("> Quoted\n\n---\n\nUse `npm test`");
  });

  it("escapes Markdown characters in ordinary text", () => {
    expect(htmlToMarkdown("<p>2 * 3 * 4 and _snake_case_ and [x]</p>")).toBe(
      "2 \\* 3 \\* 4 and \\_snake\\_case\\_ and \\[x\\]",
    );
  });

  it("escapes angle brackets so text cannot become live HTML", () => {
    expect(htmlToMarkdown("<p>Use &lt;img src=x&gt; or List&lt;String&gt;</p>")).toBe(
      "Use \\<img src=x> or List\\<String>",
    );
  });

  it("writes italics that still work inside a word", () => {
    expect(htmlToMarkdown("<p>the <em>n</em>th item</p>")).toBe("the *n*th item");
  });

  it("keeps hard line breaks inside a paragraph", () => {
    expect(htmlToMarkdown("<p>line one<br>line two<br></p><p>next</p>")).toBe("line one  \nline two\n\nnext");
  });

  it("returns an empty string for empty or whitespace-only input", () => {
    expect(htmlToMarkdown("")).toBe("");
    expect(htmlToMarkdown("  <div> </div>\n")).toBe("");
  });
});

describe("tidy", () => {
  it("collapses blank lines and strips trailing whitespace", () => {
    expect(tidy("\n\na   \n\n\n\nb\t\n")).toBe("a\n\nb");
  });

  it("leaves fenced code blocks alone", () => {
    const code = "```\na  \n\n\n\nb\n```";
    expect(tidy(`x\n\n${code}\n\n\ny`)).toBe(`x\n\n${code}\n\ny`);
  });

  it("recognises fences inside blockquotes", () => {
    const quoted = "> ```\n> a  \n>\n>\n> ```";
    expect(tidy(`${quoted}\n\n\n\nx`)).toBe(`${quoted}\n\nx`);
  });

  it("does not mistake inline code with a long delimiter for a fence", () => {
    expect(tidy("``` a``b`c ```\n\n\n\nx   ")).toBe("``` a``b`c ```\n\nx");
  });
});

describe("clipboardToMarkdown", () => {
  it("converts the HTML flavour when there is one", () => {
    expect(clipboardToMarkdown("<p><b>Hi</b></p>", "Hi")).toEqual({ markdown: "**Hi**", source: "html" });
  });

  it("falls back to the plain text when there is no HTML or it converts to nothing", () => {
    expect(clipboardToMarkdown("", "plain *text*")).toEqual({ markdown: "plain *text*", source: "text" });
    expect(clipboardToMarkdown("<button>Only button text</button>", "Only button text")).toEqual({
      markdown: "Only button text",
      source: "text",
    });
  });

  it("reports an empty clipboard", () => {
    expect(clipboardToMarkdown("", "")).toEqual({ markdown: "", source: "none" });
  });
});
