"use client";

import { useEffect, useState } from "react";

/** Landing page of the email link: hands the session from the link to the server, then opens the app. */
export default function Bevestig() {
  const [msg, setMsg] = useState("Bezig met inloggen…");
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    // Remove the tokens from the address bar right away.
    window.history.replaceState(null, "", window.location.pathname);
    if (!access_token || !refresh_token) {
      window.location.replace("/login?fout=link");
      return;
    }
    fetch("/auth/sessie", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access_token, refresh_token }),
    })
      .then((r) => {
        if (r.ok) window.location.replace("/vandaag");
        else {
          setMsg("Deze link werkt niet meer. Vraag een nieuwe aan.");
          window.location.replace("/login?fout=link");
        }
      })
      .catch(() => setMsg("Inloggen lukte niet. Probeer het opnieuw."));
  }, []);
  return (
    <main className="flex min-h-screen items-center justify-center p-6 text-sm">
      <p>{msg}</p>
    </main>
  );
}
