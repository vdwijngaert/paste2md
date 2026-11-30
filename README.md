# paste2md 📋

Paste rich text, get clean Markdown — entirely in your browser.

**Use it here: https://vdwijngaert.github.io/paste2md/**

## How it works

When you copy from a web page, Word, Outlook, Confluence, Notion or Slack, the
clipboard holds an HTML version of your selection. paste2md reads that HTML,
strips what the source app added, and converts the rest to GitHub-flavoured
Markdown. Nothing is uploaded anywhere: there is no server.

What it cleans up:

- Word and Outlook lists, which are really styled paragraphs, become real lists
- Bold, italic and strikethrough set through inline styles are kept
- Scripts, styles, hidden elements, buttons and form fields are removed
- Syntax-highlighted code becomes a plain fenced code block with its language
- Code copied from an editor such as VS Code becomes a fenced code block
- Tables always become Markdown tables, including ones with lists in their cells
- Embedded images (`data:`, `file:`) are dropped; images with a web address are kept
- Links that go nowhere are reduced to their text

## What it can't do

- **Plain-text pastes** are shown unchanged; there is no markup to convert.
- **Google Docs** works for headings, formatting, links and nested lists; other Docs features are untested.
- **Other markup languages** (BBCode, wiki syntax, RTF) are not supported.

If a paste converts badly, please open an issue with the source app and what
you expected.

## Development

```bash
npm install
npm run dev      # local dev server
npm test         # run the tests
npm run build    # type-check and build to dist/
```

Conversion lives in `src/convert.ts` and the cleanup rules in `src/clean.ts`.
Both are tested with HTML fixtures in `tests/`.

## Licence

[MIT](LICENSE)
