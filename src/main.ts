import "./style.css";
import { clipboardToMarkdown } from "./convert";

const output = document.querySelector<HTMLTextAreaElement>("#output")!;
const copyButton = document.querySelector<HTMLButtonElement>("#copy")!;
const clearButton = document.querySelector<HTMLButtonElement>("#clear")!;
const status = document.querySelector<HTMLParagraphElement>("#status")!;

function setStatus(message: string, isError = false): void {
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function setOutput(markdown: string): void {
  output.value = markdown;
  output.scrollTop = 0;
  copyButton.disabled = markdown === "";
}

/** Inserts text at the caret of the output box, replacing any selection and keeping undo history. */
function insertAtCaret(text: string): void {
  if (!document.execCommand("insertText", false, text)) {
    output.setRangeText(text, output.selectionStart, output.selectionEnd, "end");
  }
  copyButton.disabled = output.value === "";
}

document.addEventListener("paste", (event) => {
  const data = event.clipboardData;
  if (!data) return;
  const html = data.getData("text/html");
  const text = data.getData("text/plain");
  // With the caret in existing output a paste is an edit: insert, never replace the lot.
  const editing = document.activeElement === output && output.value !== "";
  // Plain text into existing output needs no conversion: let the browser do it.
  if (editing && !html) return;
  event.preventDefault();

  let result;
  try {
    result = clipboardToMarkdown(html, text);
  } catch (error) {
    console.error(error);
    if (editing) insertAtCaret(text);
    else setOutput(text);
    setStatus("Could not convert this paste. Its plain text is shown instead.", true);
    return;
  }
  if (result.source === "none") {
    setStatus("Nothing to paste: the clipboard held no text.");
    return;
  }
  if (editing) insertAtCaret(result.markdown);
  else setOutput(result.markdown);
  const count = result.markdown.length.toLocaleString();
  setStatus(
    result.source === "html"
      ? `${editing ? "Inserted" : "Converted to"} ${count} characters of Markdown.`
      : "No rich formatting found, so the plain text is shown unchanged.",
  );
});

output.addEventListener("input", () => {
  copyButton.disabled = output.value === "";
});

copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    setStatus("Copied to the clipboard.");
  } catch {
    output.focus();
    output.select();
    setStatus("Could not copy automatically. Press Ctrl+C (⌘C on Mac) to copy.", true);
  }
});

clearButton.addEventListener("click", () => {
  setOutput("");
  setStatus("");
  output.focus();
});
