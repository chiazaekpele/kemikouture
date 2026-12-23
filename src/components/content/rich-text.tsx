// Renders owner-written plain text: blank lines = paragraphs, "## " = heading,
// "- " = bullet list. No HTML is interpreted, so nothing can be injected.
export function RichText({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-5 leading-relaxed text-body/90">
      {blocks.map((block, i) => {
        if (block.startsWith("## ")) return <h2 key={i} className="title-card pt-4 text-body">{block.slice(3)}</h2>;
        const lines = block.split("\n");
        if (lines.every((l) => l.trim().startsWith("- "))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => <li key={j}>{l.trim().slice(2)}</li>)}
            </ul>
          );
        }
        return <p key={i} className="whitespace-pre-line">{block}</p>;
      })}
    </div>
  );
}
