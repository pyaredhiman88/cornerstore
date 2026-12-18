import { readFile } from "node:fs/promises";
import path from "node:path";
import { marked } from "marked";
import { cacheLife } from "next/cache";

// The legal pages are Markdown files in the repository: every change is a commit, with a date and an author.
// Each starts with its title, a version number and the date it was last changed.
export async function legalPage(name: "terms" | "privacy" | "returns" | "contact") {
  "use cache";
  cacheLife("hours");
  const file = await readFile(path.join(process.cwd(), "content/legal", `${name}.md`), "utf8");
  const [, head, body] = file.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  const meta = Object.fromEntries(head.split("\n").map(line => line.split(/:\s*/, 2)));
  return { title: meta.title, version: Number(meta.version), updated: meta.updated, html: await marked.parse(body) };
}
