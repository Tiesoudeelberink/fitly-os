import { Card, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ClientForm } from "../client-form";

export default async function NewClientPage() {
  const viewer = await requireViewer();
  if (viewer.role !== "manager") redirect("/klanten");
  return (
    <>
      <PageHeader title="Nieuwe klant" description="Contract en garantie voeg je daarna toe op het klantprofiel." />
      <Card className="max-w-3xl p-5">
        <ClientForm />
      </Card>
    </>
  );
}
