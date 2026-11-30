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
});
