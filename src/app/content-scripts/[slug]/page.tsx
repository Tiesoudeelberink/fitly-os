import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { loadContentClient } from "@/lib/content-scripts";
import type { Ci } from "@/components/content/content-types";
import { ContentView, type ContentPageData } from "./content-view";

/**
 * Client Intelligence › Content & Scripts: what was filmed, what ran and what it brought (from FITLY OS
 * data), with film days, scripts and versions, the backlog, the test plan, learnings and the Script
 * assistant managed here.
 */
export default async function ContentScriptsPage({ params }: PageProps<"/content-scripts/[slug]">) {
  const viewer = await requireViewer();
  const { slug } = await params;
  const r = await loadContentClient(slug);
  if (!r) notFound();
  let ci: Ci | null = null;
  try {
    ci = r.content ? (JSON.parse(r.content) as Ci) : null;
  } catch {
    ci = null;
  }
  const data: ContentPageData = { ...r, ci };
  return <ContentView data={JSON.parse(JSON.stringify(data)) as ContentPageData} canEdit={viewer.role !== "sales"} />;
}
