import { marked } from "marked";

/** Content is written by the store admin, so it is trusted. */
export function renderMarkdown(source: string): string {
  return marked.parse(source ?? "", { async: false, gfm: true, breaks: false }) as string;
}

export function plainText(source: string, max = 160): string {
  const text = (source ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\|/g, " ")
    .replace(/[#>*_`~-]+/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
