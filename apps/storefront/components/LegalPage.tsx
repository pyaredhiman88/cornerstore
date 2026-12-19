import { legalPage } from "@/lib/legal";

// Real headings, short paragraphs, the version and the date at the top
export default async function LegalPage({ name }: { name: Parameters<typeof legalPage>[0] }) {
  const page = await legalPage(name);
  return (
    <article className="legal">
      <h2>{page.title}</h2>
      <p className="muted">
        Version {page.version}, last updated {page.updated}
      </p>
      <div dangerouslySetInnerHTML={{ __html: page.html }} />
    </article>
  );
}
