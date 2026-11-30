import "./style.css";
import { htmlToMarkdown } from "./convert";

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

document.addEventListener("paste", (event) => {
  const data = event.clipboardData;
  if (!data) return;
  const html = data.getData("text/html");
  const text = data.getData("text/plain");
  // Plain text pasted into existing output is ordinary editing: let the browser do it.
  if (!html && document.activeElement === output && output.value !== "") return;
  event.preventDefault();
  if (!html && !text) {
    setStatus("Nothing to paste: the clipboard held no text.");
    return;
  }
  if (!html) {
    setOutput(text);
    setStatus("The clipboard held plain text only, so it is shown unchanged.");
    return;
  }
  try {
    const markdown = htmlToMarkdown(html);
    setOutput(markdown);
    setStatus(`Converted to ${markdown.length.toLocaleString()} characters of Markdown.`);
  } catch (error) {
    console.error(error);
    setOutput(text);
    setStatus("Could not convert this paste. Its plain text is shown instead.", true);
  }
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
