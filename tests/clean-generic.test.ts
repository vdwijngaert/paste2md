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
    expect(htmlToMarkdown(html)).toBe("**bold** _italic_ ~~gone~~ _**both**_ plain");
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
});
