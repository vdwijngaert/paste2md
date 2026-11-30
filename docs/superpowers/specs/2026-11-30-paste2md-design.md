# paste2md — design

Date: 2026-11-30
Status: approved (MVP)

## Purpose

A single web page where you paste rich text copied from somewhere else and get
clean Markdown back. It is for personal use first, published as open source.

Success means: copy a section from a web page, a Word or Outlook document, or a
Confluence, Notion or Slack page; paste it; get Markdown that needs little or
no manual cleanup; copy it out with one click.

## Constraints

- Fully client-side. Nothing is uploaded; there is no server.
- Hosted on GitHub Pages at `https://vdwijngaert.github.io/paste2md/`.
- Public repo `vdwijngaert/paste2md`, MIT licence.
- Same stack as xlunlokr: Vite, TypeScript, Vitest, no UI framework.

## Pipeline

1. A document-level `paste` listener reads `text/html` from the clipboard.
   If there is no HTML flavour it uses `text/plain` unchanged and shows a note
   saying the clipboard held plain text only.
2. The HTML is parsed with `DOMParser` (`text/html`). The parsed document is
   inert: scripts do not run and resources do not load.
3. The cleanup pass rewrites the parsed document in place.
4. Turndown with `turndown-plugin-gfm` converts the body to Markdown.
5. A tidy step collapses three or more newlines to two, strips trailing
   whitespace on each line, and trims the result.

## Markdown output

GitHub-flavoured Markdown:

- ATX headings (`#`), `-` bullets, `**bold**`, `_italic_`
- Fenced code blocks with ``` and the language when the source names one
- Inline links
- Tables, strikethrough and task lists through the GFM plugin
- `---` for horizontal rules

## Cleanup rules

Rules run in this order.

### Word / Outlook

- Remove `<o:p>` and other namespaced Office elements, keeping their text
  where it is real content (empty `<o:p>` is dropped).
- Remove conditional comments and their contents (`<!--[if ...]>` blocks).
- Rebuild lists: consecutive paragraphs whose class starts with
  `MsoListParagraph`, or whose style contains `mso-list:`, become a real
  `<ul>` or `<ol>`. The level comes from `level<N>` in the `mso-list` style.
  The list is ordered when the marker text is a number or letter followed by
  `.` or `)`; otherwise it is unordered. The marker span (the content of the
  `<!--[if !supportLists]-->` block, or the leading `mso-list:Ignore` span) is
  removed.
- Paragraphs with class `MsoTitle` become `<h1>`; `MsoSubtitle` becomes `<h2>`.

### App wrappers (Confluence, Notion, Slack)

- Confluence code macro (`.code.panel pre`, `pre.syntaxhighlighter-pre`,
  `[data-macro-name="code"]`): becomes `<pre><code>`, with the language taken
  from `data-language` or the `brush:` parameter when present.
- Slack: `.c-mrkdwn__pre` and `pre[data-stringify-type="pre"]` become
  `<pre><code>`; `[data-stringify-type="code"]` becomes `<code>`;
  `[data-stringify-type="bold"|"italic"|"strike"]` become `<strong>`, `<em>`,
  `<del>`. Emoji images with a `data-stringify-emoji` attribute or an `alt`
  like `:name:` become their alt text.
- Notion: code blocks rendered as `<pre>` keep their content; a language class
  (`language-xyz`) is kept.

### Generic

- Remove `script`, `style`, `meta`, `link`, `title`, `head`, `noscript`,
  `template`, `iframe`, `object`, `embed`, `svg`, `canvas`, `button`, `input`,
  `select`, `textarea`, and comments.
- Convert style-only formatting to semantic tags: a `span` (or `b` with
  `font-weight: normal`) whose inline style sets `font-weight` to `bold` or
  700 and above becomes `<strong>`; `font-style: italic` becomes `<em>`;
  `text-decoration: line-through` becomes `<del>`. A `b` or `strong` with
  `font-weight: normal` is unwrapped.
- Unwrap `span`, `font`, `div` wrappers that carry no meaning. A `div` that
  directly contains text or inline content becomes a `<p>`.
- Remove elements hidden with `display: none` or the `hidden` attribute, and
  elements with `aria-hidden="true"` that contain no text.
- Strip all attributes except: `href`, `title` on `a`; `src`, `alt`, `title`
  on `img`; `colspan`, `rowspan`, `align` on table cells; `class` on `code`
  and `pre` when it names a language; `type`, `checked` on checkboxes kept for
  task lists; `start` on `ol`.
- Links: drop `javascript:` links (keep their text). Links with no `href`, or
  an `href` that is only `#`, are unwrapped.
- Remove empty inline and block elements left behind (no text, no `img`,
  `br`, `hr`, table cell or checkbox inside).

### Images

- `src` starting with `http://` or `https://`: kept as `![alt](src)`.
- `data:`, `file:`, `blob:`, `cid:` or missing `src`: the image is removed.
- Protocol-relative `//host/path` becomes `https://host/path`.

## Code layout

| File | Responsibility |
|---|---|
| `src/clean.ts` | Cleanup rules. Exports `cleanDocument(doc: Document): void` and the individual rule functions for tests |
| `src/convert.ts` | `htmlToMarkdown(html: string): string`: parse, clean, convert, tidy. The only entry point the page uses |
| `src/main.ts` | Page behaviour: paste handling, copy, clear, status messages |
| `src/style.css` | Styles, light and dark through `prefers-color-scheme` |
| `index.html` | Static markup |
| `tests/*.test.ts` | Vitest, DOM environment, fixture-driven |

`convert.ts` and `clean.ts` do not touch the page DOM or the clipboard, so they
are tested without a browser.

## Page

- Header with name, one-line description and the privacy statement.
- An output `<textarea>`, editable, which is also the visual paste target. Its
  placeholder says to paste with Ctrl+V / Cmd+V.
- Paste anywhere on the page triggers conversion and replaces the output. The
  exception: when the textarea already has content and is focused, a
  plain-text-only paste is left to the browser so editing works normally.
- Buttons: Copy (disabled when empty) and Clear.
- A status line: "Converted N characters of rich text", "Clipboard held plain
  text only", "Copied", or an error.
- Footer with a link to the source.

## Error handling

- No clipboard data at all: status "Nothing to paste".
- Conversion throws: status "Could not convert this paste", the plain-text
  flavour is shown instead, and the error is logged to the console.
- `navigator.clipboard.writeText` rejects or is missing: the output is
  selected and the status says to press Ctrl+C.

## Testing

- `tests/convert.test.ts`: headings, emphasis, links, lists, nested lists,
  code, tables, blockquotes, tidy step.
- `tests/clean-generic.test.ts`, `tests/clean-images.test.ts`,
  `tests/clean-word.test.ts`, `tests/clean-apps.test.ts`: one per rule group.
- Fixtures are hand-written HTML that follows the structure each source is
  known to produce. They are not captured from real clipboards; real pastes
  that convert badly are added as fixtures later.
- The page behaviour (`main.ts`) is checked manually in a browser for the MVP.

## Delivery

- GitHub Actions workflow copied from xlunlokr: `npm ci`, `npm test`,
  `npm run build`, deploy `dist` to Pages on push to `main`.
- Vite `base` is `/paste2md/`.
- GitHub issues track the slices: scaffold and deploy; core conversion and
  page; generic cleanup and images; Word/Outlook; Confluence/Notion/Slack;
  README and polish.

## Out of scope for the MVP

- Rendered preview, auto-copy on paste, output options
- Google Docs-specific handling
- Markup other than HTML (BBCode, wiki syntax, RTF)
- Raw HTML source pasted as plain text
