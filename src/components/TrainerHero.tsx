import type { LucideIcon } from "lucide-react";

// The top of a topic page: only the topic's title, so that the task itself starts at once. The summary stays in the
// page for screen readers.

export function TrainerHero({
  title,
  summary,
}: {
  icon: LucideIcon;
  title: string;
  summary: string;
  gradient: string;
  section?: "html" | "css" | "js" | "python" | "jscore" | "sql";
}) {
  return (
    <div className="mb-4">
      <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">{title}</h1>
      <p className="sr-only">{summary}</p>
    </div>
  );
}
