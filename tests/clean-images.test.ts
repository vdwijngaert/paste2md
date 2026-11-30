import { describe, expect, it } from "vitest";
import { htmlToMarkdown } from "../src/convert";

describe("images", () => {
  it("keeps http and https images", () => {
    expect(htmlToMarkdown('<p><img src="https://example.com/a.png" alt="A chart" title="tip"></p>')).toBe(
      "![A chart](https://example.com/a.png)",
    );
  });

  it("makes protocol-relative sources https", () => {
    expect(htmlToMarkdown('<p><img src="//cdn.example.com/a.png" alt="A"></p>')).toBe(
      "![A](https://cdn.example.com/a.png)",
    );
  });

  it("drops embedded, local and source-less images", () => {
    const html =
      '<p>Before <img src="data:image/png;base64,AAAA" alt="x"><img src="file:///C:/tmp/clip.png"><img src="blob:https://a/b"><img src="cid:image001.png@01D"><img alt="none"><img src="relative.png"> after</p>';
    expect(htmlToMarkdown(html)).toBe("Before after");
  });

  it("removes a link whose only content was a dropped image", () => {
    expect(htmlToMarkdown('<p>Text <a href="https://example.com"><img src="data:image/png;base64,AA"></a></p>')).toBe(
      "Text",
    );
  });
});
