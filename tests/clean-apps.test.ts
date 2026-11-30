import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "../src/convert";

describe("app-specific cleanup", () => {
  it("reads the language of a Confluence code macro from its brush parameter", () => {
    const html =
      '<div class="code panel pdl"><div class="codeContent panelContent pdl"><pre class="syntaxhighlighter-pre" data-syntaxhighlighter-params="brush: java; gutter: false; theme: Confluence">int a = 1;\nreturn a;</pre></div></div>';
    expect(htmlToMarkdown(html)).toBe("```java\nint a = 1;\nreturn a;\n```");
  });

  it("reads the language from data-language on the pre or an ancestor", () => {
    expect(htmlToMarkdown('<pre data-language="SQL">select 1</pre>')).toBe("```sql\nselect 1\n```");
    expect(htmlToMarkdown('<div data-language="yaml"><pre><code>a: 1</code></pre></div>')).toBe("```yaml\na: 1\n```");
  });

  it("ignores placeholder languages and keeps an explicit class", () => {
    expect(htmlToMarkdown('<pre data-syntaxhighlighter-params="brush: plain">text</pre>')).toBe("```\ntext\n```");
    expect(htmlToMarkdown('<pre class="language-ts" data-language="other">let a</pre>')).toBe("```ts\nlet a\n```");
  });

  it("converts a Slack message with a code block and inline formatting", () => {
    const html =
      '<div class="p-rich_text_section">Run <code data-stringify-type="code" class="c-mrkdwn__code">make</code> then <b data-stringify-type="bold">check</b> <s data-stringify-type="strike">this</s></div><pre class="c-mrkdwn__pre" data-stringify-type="pre">line 1<br>line 2</pre>';
    expect(htmlToMarkdown(html)).toBe("Run `make` then **check** ~~this~~\n\n```\nline 1\nline 2\n```");
  });

  it("turns emoji images into text", () => {
    const html =
      '<p>Done <img data-stringify-emoji=":tada:" alt=":tada:" src="https://a.slack-edge.com/tada.png" aria-hidden="true"> ok <img class="emoji" alt="👍" src="https://github.githubassets.com/1f44d.png"> and <img alt=":wave:" src="https://example.com/wave.png"></p>';
    expect(htmlToMarkdown(html)).toBe("Done :tada: ok 👍 and :wave:");
  });

  it("converts a Notion-style export with a language class", () => {
    const html =
      '<h2>Notes</h2><ul><li>Point</li></ul><pre><code class="language-javascript">let a = 1;</code></pre>';
    expect(htmlToMarkdown(html)).toBe("## Notes\n\n- Point\n\n```javascript\nlet a = 1;\n```");
  });

  it("converts a Google Docs paste", () => {
    const span = (style: string, text: string) =>
      `<span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;font-weight:400;font-style:normal;text-decoration:none;${style}">${text}</span>`;
    const html =
      '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1a2b">' +
      `<h1 dir="ltr" style="margin-top:20pt;">${span("font-size:20pt;", "Plan")}</h1>` +
      `<p dir="ltr">${span("", "Some ")}${span("font-weight:700;", "bold")}${span("", " and ")}${span("font-style:italic;", "italic")}${span("", " and a ")}<a href="https://example.com/" style="text-decoration:none;">${span("color:#1155cc;text-decoration:underline;", "link")}</a></p>` +
      `<ul style="margin-top:0;"><li dir="ltr" style="list-style-type:disc;" aria-level="1"><p dir="ltr" role="presentation">${span("", "One")}</p></li>` +
      `<ul><li dir="ltr" style="list-style-type:circle;" aria-level="2"><p dir="ltr" role="presentation">${span("", "Nested")}</p></li></ul>` +
      `<li dir="ltr" style="list-style-type:disc;" aria-level="1"><p dir="ltr" role="presentation">${span("", "Two")}</p></li></ul>` +
      '</b><br class="Apple-interchange-newline">';
    expect(htmlToMarkdown(html)).toBe(
      "# Plan\n\nSome **bold** and *italic* and a [link](https://example.com/)\n\n- One\n  - Nested\n- Two",
    );
  });

  it("drops Wikipedia section edit links", () => {
    const html =
      '<div class="mw-heading mw-heading2"><h2 id="History">History</h2><span class="mw-editsection"><span class="mw-editsection-bracket">[</span><a href="https://en.wikipedia.org/w/index.php?action=edit">edit</a><span class="mw-editsection-bracket">]</span></span></div><p>Text</p>';
    expect(htmlToMarkdown(html)).toBe("## History\n\nText");
  });
});
