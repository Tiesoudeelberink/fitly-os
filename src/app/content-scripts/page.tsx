import { requireViewer } from "@/lib/auth";
import { loadContentOverview } from "@/lib/content-overview";
import { ContentOverview, STATUS, type Search, type StatusKey } from "./content-overview";

/** Content Intelligence: the content state of every client, most urgent first. */
export default async function ContentScriptsOverviewPage({ searchParams }: PageProps<"/content-scripts">) {
  await requireViewer();
  const sp = await searchParams;
  const initial: Search = {
    status: typeof sp.status === "string" && sp.status in STATUS ? (sp.status as StatusKey) : undefined,
    type: typeof sp.type === "string" ? sp.type : undefined,
    archief: sp.archief === "1" ? true : undefined,
  };
  return <ContentOverview rows={await loadContentOverview()} initial={initial} />;
}
