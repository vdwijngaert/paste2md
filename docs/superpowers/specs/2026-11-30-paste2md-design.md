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
4. Turndown with `@joplin/turndown-plugin-gfm` converts the body to Markdown.
   The Joplin fork of the GFM plugin is used because it escapes `|` in table
   cells, writes `~~strikethrough~~`, and converts tables without a header.
5. A tidy step, outside fenced code blocks, collapses runs of blank lines to
   one and strips trailing whitespace. The two trailing spaces of a hard line
   break are kept when the next line has content.

## Markdown output

GitHub-flavoured Markdown:

- ATX headings (`#`), `**bold**`, `*italic*` (asterisks, so italics inside a
  word still render), `~~strikethrough~~`
- Lists as `- item` and `1. item`, nested by the width of the marker, tight
  (no blank lines between items)
- Task lists as `- [x] done`
- Fenced code blocks with ``` and the language when the source names one
- Inline links and images, without title text
- Tables
- `---` for horizontal rules
- Markdown special characters in ordinary text are escaped, including `<`,
  so pasted text can never become live HTML when the Markdown is rendered

## Cleanup rules

Rules run in this order: Word / Outlook, app-specific, images, generic.
Turndown already ignores comments, blank elements and unknown wrapper
elements such as `span`, `div`, `font` and `<o:p>`, so the rules only cover
what it gets wrong.

### Word / Outlook

- Rebuild lists: consecutive `<p>` elements whose class starts with
  `MsoListParagraph`, or whose style contains `mso-list: l<N> level<N>`,
  become a real `<ul>` or `<ol>`. The nesting level comes from `level<N>`.
  A list is ordered when its marker text is a number (also multi-level, such
  as `1.1.`) or up to four letters, followed by `.` or `)` and optionally in
  parentheses; otherwise it is unordered. A numbered list whose first marker
  is not 1 keeps that number as its start. A skipped level (1, 3, then 2)
  stays in the innermost open list. The marker is the
  `mso-list:Ignore` span. It is removed together with the surrounding
  `[if !supportLists]` ... `[endif]` block when that is present.
- Paragraphs with class `MsoTitle` become `<h1>`; `MsoSubtitle` becomes `<h2>`.

### App-specific (Confluence, Notion, Slack, GitHub)

- Code block language: a `<pre>` with `data-language`, an ancestor with
  `data-language`, or a `data-syntaxhighlighter-params` value containing
  `brush: <lang>` (Confluence) gets that language. `plain` and `none` are
  ignored.
- Editor code: a `div` styled with a monospace font and `white-space: pre`
  (VS Code) becomes a code block, one line per child element.
- Wikipedia's `[edit]` section links (`.mw-editsection`) are removed.
- Emoji images become text: an `<img>` with `data-stringify-emoji` (Slack),
  an `alt` of the form `:name:`, or the class `emoji` with an `alt` is
  replaced by that text.

### Images

- `src` starting with `http://` or `https://`: kept as `![alt](src)`.
- Protocol-relative `//host/path` becomes `https://host/path`.
- Anything else (`data:`, `file:`, `blob:`, `cid:`, relative or missing
  `src`): the image is removed.

### Generic

- Remove `script`, `style`, `noscript`, `template`, `iframe`, `object`,
  `embed`, `svg`, `canvas`, `button`, `select`, `textarea`, `source`, and
  every `input` that is not a checkbox. A `button` inside a heading or
  `summary` is unwrapped instead, because there it holds the heading text.
- Remove elements with the `hidden` attribute, `aria-hidden="true"`, or an
  inline `display: none`.
- Style-only formatting becomes semantic: a `span` or `font` whose inline
  style sets `font-weight` to `bold` or 600 and above becomes bold (not
  inside headings, table headers or existing bold); `font-style: italic`
  becomes italic; `text-decoration: line-through` becomes strikethrough.
  A `b` or `strong` with `font-weight: normal` is unwrapped (Google Docs
  wraps whole documents in one).
- Every `<pre>` is normalised to `<pre><code>` holding plain text, so syntax
  highlighting markup is dropped and `<br>` becomes a newline. The language
  comes from a `language-x` or `lang-x` class on the `pre` or its `code`, or
  a `highlight-source-x` class on the parent (GitHub).
- Inline code is written as plain text even when it contains markup. A
  `<br>` inside a heading becomes a space. A `summary` becomes a paragraph.
  Non-breaking spaces outside code become ordinary spaces.
- A link that wraps a heading's whole text and points at an anchor (the
  heading's own permalink) is unwrapped.
- Links: a link with no `href`, an `href` of `#`, or a `javascript:` URL is
  unwrapped and keeps its text. A link with no text and no image is removed.
  `title` attributes on links and images are dropped.
- Inline formatting is repaired: `span` and `font` wrappers are removed;
  formatting that wraps block elements is dropped; a `<br>` at the edge of a
  formatted run or link moves outside it; adjacent runs of the same
  formatting are merged.
- A link that wraps block content (a card) becomes a one-line link with the
  card's text.
- A list nested directly inside another list, instead of inside an item
  (Google Docs), is moved into the item before it.
- List items: when an item's first child is its only `<p>` or `<div>` and
  nothing but nested lists follows it, that wrapper is removed so the list
  stays tight.
- Tables always become Markdown tables. A table without a `<thead>` gets its
  first row promoted to the header. `colgroup` is removed and `colspan` is
  expanded into empty cells. Inside cells, list items become `• item` lines
  separated by `<br>`, headings become bold, code blocks become one inline
  code span per line, and rules and blockquote wrappers are removed.

## Code layout

| File | Responsibility |
|---|---|
| `src/clean.ts` | Cleanup rules. Exports `cleanDocument(doc: Document): void` and the individual rule functions for tests |
| `src/convert.ts` | `htmlToMarkdown(html: string): string`: parse, clean, convert, tidy. `clipboardToMarkdown(html, text)` picks between the converted HTML and the plain text and is the entry point the page uses. Also exports `tidy` |
| `src/joplin-gfm.d.ts` | Type declaration for the untyped GFM plugin |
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
- Paste anywhere on the page converts the clipboard and replaces the output.
  The exception: when the caret is in an output box that already has content,
  a paste is an edit. Rich text is converted and inserted at the caret
  (replacing the selection); plain text is left to the browser.
- When the HTML flavour converts to nothing, the plain-text flavour is shown.
- Buttons: Copy (disabled when empty) and Clear.
- A status line: "Converted to N characters of Markdown", "Inserted N
  characters of Markdown", "No rich formatting found, so the plain text is
  shown unchanged", "Copied to the clipboard", or an error.
- Footer with a link to the source.

## Error handling

- No clipboard data at all: status "Nothing to paste".
- Conversion throws: status "Could not convert this paste", the plain-text
  flavour is shown instead, and the error is logged to the console.
- `navigator.clipboard.writeText` rejects or is missing: the output is
  selected and the status says to press Ctrl+C.

## Testing

- `tests/convert.test.ts`: headings, emphasis, links, lists, nested lists,
  code, tables, blockquotes, escaping, tidy step.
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
- Google Docs-specific handling beyond basic formatting, links and lists
- Markup other than HTML (BBCode, wiki syntax, RTF)
- Raw HTML source pasted as plain text
