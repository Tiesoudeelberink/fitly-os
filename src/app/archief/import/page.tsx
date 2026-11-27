import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader, Panel } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CsvImport } from "./csv-import";
import { PdfSnapshot } from "./pdf-snapshot";

export default async function ImportPage({ searchParams }: PageProps<"/archief/import">) {
  const viewer = await requireViewer();
  if (viewer.role !== "manager") redirect("/archief");
  const params = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("id, slug, name").order("name");
  const clients = data ?? [];
  const chosen = clients.find((c) => c.slug === params.klant)?.id;
  const options = clients.map((c) => ({ id: c.id, name: c.name }));
  return (
    <>
      <Link href="/archief" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Performance Archive
      </Link>
      <PageHeader
        title="Historie importeren"
        description="Elke import wordt een vaste momentopname per periode. Bestaat er voor een periode al data uit een andere bron, dan wordt die overgeslagen zodat niets dubbel telt."
      />
      <div className="space-y-4">
        <Panel title="CSV of Google Sheet" description="Eén rij per periode. Je koppelt zelf de kolommen en ziet een voorbeeld voordat er iets wordt opgeslagen.">
          <CsvImport clients={options} defaultClientId={chosen} />
        </Panel>
        <Panel title="Performance Report (PDF)" description="Bewaar het rapport en neem de kerncijfers over. Opslaan geldt als bevestiging door jou.">
          <PdfSnapshot clients={options} defaultClientId={chosen} />
        </Panel>
      </div>
    </>
  );
}
