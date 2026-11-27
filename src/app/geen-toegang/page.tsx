export default function NoAccessPage() {
  return (
    <div className="mx-auto mt-16 max-w-md">
      <h1 className="text-xl font-semibold">Geen toegang</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Je bent ingelogd, maar je account heeft nog geen rol in FITLY OS. Vraag een manager
        om je toe te voegen.
      </p>
      <form action="/auth/signout" method="post" className="mt-6">
        <button className="text-sm underline" type="submit">
          Uitloggen
        </button>
      </form>
    </div>
  );
}
