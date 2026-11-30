import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "../src/convert";

describe("generic cleanup", () => {
  it("removes scripts, styles, form controls and embedded media", () => {
    const html =
      "<style>p{color:red}</style><script>alert(1)</script><p>Keep</p><button>Click</button><svg><text>icon</text></svg><iframe src='https://x.y'></iframe><input type='text' value='v'>";
    expect(htmlToMarkdown(html)).toBe("Keep");
  });

  it("removes hidden elements", () => {
    const html =
      '<p>Shown<span hidden>a</span><span style="display: none">b</span><span aria-hidden="true">c</span></p>';
    expect(htmlToMarkdown(html)).toBe("Shown");
  });

  it("turns style-only formatting into Markdown formatting", () => {
    const html =
      '<p><span style="font-weight:700">bold</span> <span style="font-style:italic">italic</span> <span style="text-decoration:line-through">gone</span> <span style="font-weight: 600; font-style: italic">both</span> <span style="font-weight:400">plain</span></p>';
    expect(htmlToMarkdown(html)).toBe("**bold** *italic* ~~gone~~ ***both*** plain");
  });

  it("does not double up bold inside headings or existing bold", () => {
    const html =
      '<h2><span style="font-weight:bold">Heading</span></h2><p><strong><span style="font-weight:bold">once</span></strong></p>';
    expect(htmlToMarkdown(html)).toBe("## Heading\n\n**once**");
  });

  it("unwraps the non-bold <b> wrapper Google Docs puts around everything", () => {
    const html =
      '<b style="font-weight:normal;" id="docs-internal-guid-1"><p><span style="font-weight:400">Plain</span> <span style="font-weight:700">strong</span></p></b>';
    expect(htmlToMarkdown(html)).toBe("Plain **strong**");
  });

  it("normalises pre blocks without a code child", () => {
    const html = '<pre class="language-python">def f():<br>    return <span class="k">1</span></pre>';
    expect(htmlToMarkdown(html)).toBe("```python\ndef f():\n    return 1\n```");
  });

  it("reads the language from a GitHub highlight wrapper", () => {
    const html = '<div class="highlight highlight-source-js"><pre><span>const</span> a = 1;</pre></div>';
    expect(htmlToMarkdown(html)).toBe("```js\nconst a = 1;\n```");
  });

  it("unwraps links that go nowhere and drops empty links and titles", () => {
    const html =
      '<p><a name="top">Anchor</a> <a href="#">Hash</a> <a href="javascript:void(0)">Script</a> <a href="https://example.com"></a><a href="https://example.com/x" title="Tooltip">Real</a> <a href="#section">Jump</a></p>';
    expect(htmlToMarkdown(html)).toBe("Anchor Hash Script [Real](https://example.com/x) [Jump](#section)");
  });

  it("keeps lists tight when items wrap their text in a paragraph or div", () => {
    const html = "<ul><li><p>one</p></li><li><div>two</div><ul><li><p>nested</p></li></ul></li></ul>";
    expect(htmlToMarkdown(html)).toBe("- one\n- two\n  - nested");
  });

  it("does not merge a list item's own text with a following paragraph", () => {
    const html = "<ul><li>lead<p>para</p></li></ul>";
    expect(htmlToMarkdown(html)).toBe("- lead\n\n  para");
  });

  it("promotes the first row of a header-less table to a header", () => {
    const html = "<table><tr><td>Name</td><td>Qty</td></tr><tr><td>Bolt</td><td>4</td></tr></table>";
    const lines = htmlToMarkdown(html).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^\| Name\s*\| Qty\s*\|$/);
    expect(lines[2]).toMatch(/^\| Bolt\s*\| 4\s*\|$/);
  });

  it("merges adjacent runs of the same formatting", () => {
    const html =
      '<p><b>Total</b><b>prijs</b> <span style="font-weight:bold">a</span><span style="font-weight:bold">b</span> <i>x</i><em>y</em></p>';
    expect(htmlToMarkdown(html)).toBe("**Totalprijs** **ab** *xy*");
  });

  it("moves a trailing line break out of formatting", () => {
    expect(htmlToMarkdown("<p><b>Title<br></b>Body</p>")).toBe("**Title**  \nBody");
  });

  it("drops formatting that wraps whole blocks instead of emitting stray markers", () => {
    const html = '<span style="font-weight:bold"><p>One</p><p>Two</p></span><b><p>Three</p></b>';
    expect(htmlToMarkdown(html)).toBe("One\n\nTwo\n\nThree");
  });

  it("flattens a link that wraps block content to a single-line link", () => {
    const html = '<a href="https://e.com/card"><div><h3>Card title</h3><p>Card desc</p></div></a>';
    expect(htmlToMarkdown(html)).toBe("[Card title Card desc](https://e.com/card)");
  });

  it("keeps the text of a button inside a heading but drops other buttons", () => {
    const html = '<h3><button aria-expanded="true">How do I reset?</button></h3><p>Go to settings.</p><button>Copy</button>';
    expect(htmlToMarkdown(html)).toBe("### How do I reset?\n\nGo to settings.");
  });

  it("promotes the header when the table has a colgroup", () => {
    const html =
      "<table><colgroup><col><col></colgroup><tbody><tr><td>A</td><td>B</td></tr><tr><td>1</td><td>2</td></tr></tbody></table>";
    const lines = htmlToMarkdown(html).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^\| A\s*\| B\s*\|$/);
  });

  it("expands a header colspan so the table stays valid", () => {
    const html =
      '<table><thead><tr><th colspan="2">Wide</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>';
    const lines = htmlToMarkdown(html).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^\| Wide\s*\|\s*\|$/);
    expect(lines[1]).toMatch(/^\| -+ \| -+ \|$/);
  });

  it("keeps tables with lists, headings or code in cells as Markdown tables", () => {
    const html =
      '<table class="MsoTableGrid" onclick="x()"><tr><td>Item</td><td>Notes</td></tr><tr><td><h3>Bolt</h3></td><td><ul><li>one</li><li>two</li></ul><pre>a = 1\nb = 2</pre></td></tr></table>';
    const markdown = htmlToMarkdown(html);
    expect(markdown).not.toContain("<table");
    expect(markdown).not.toContain("onclick");
    const lines = markdown.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[2]).toMatch(/^\| \*\*Bolt\*\*\s*\| • one<br>• two<br>`a = 1`<br>`b = 2`\s*\|$/);
  });

  it("keeps trailing text of a list item separate from its wrapped first line", () => {
    expect(htmlToMarkdown("<ul><li><div>x</div>tail text</li></ul>")).toBe("- x\n\n  tail text");
  });

  it("turns editor code (one element per line, VS Code) into a code block", () => {
    const html =
      "<div style=\"color:#ccc;font-family: 'Droid Sans Mono', 'monospace', monospace;white-space: pre;\"><div><span style=\"color:#c586c0\">const</span> a = 1;</div><br><div>b();</div></div>";
    expect(htmlToMarkdown(html)).toBe("```\nconst a = 1;\n\nb();\n```");
  });

  it("does not read a wrapper's lang- class as a code language", () => {
    expect(htmlToMarkdown('<div class="lang-en"><pre>x</pre></div>')).toBe("```\nx\n```");
  });

  it("writes inline code as plain text even when it contains markup", () => {
    expect(htmlToMarkdown('<p><code><a href="https://e.com">l</a></code></p>')).toBe("`l`");
  });

  it("keeps a heading with a line break on one line", () => {
    expect(htmlToMarkdown("<h2>Line one<br>line two</h2>")).toBe("## Line one line two");
  });

  it("separates a summary from the text that follows it", () => {
    expect(htmlToMarkdown("<details><summary>More</summary>Hidden text</details>")).toBe("More\n\nHidden text");
  });

  it("turns non-breaking spaces into ordinary spaces", () => {
    expect(htmlToMarkdown("<p>a&nbsp;&nbsp;&nbsp;b</p>")).toBe("a b");
  });

  it("converts a document whose body is marked hidden", () => {
    expect(htmlToMarkdown("<body hidden><p>x</p></body>")).toBe("x");
  });

  it("unwraps a heading's link to itself but keeps real links in headings", () => {
    const html =
      '<h2 id="usage"><a href="#usage">Concepts and usage</a></h2><h3><a href="https://example.com/page#usage">Self, absolute</a></h3><h3>See <a href="https://example.com/x">docs</a></h3>';
    expect(htmlToMarkdown(html)).toBe("## Concepts and usage\n\n### Self, absolute\n\n### See [docs](https://example.com/x)");
  });
});
