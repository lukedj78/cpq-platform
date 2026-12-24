"use client";

import "@cpq-platform/ui/globals.css";
import { Button } from "@cpq-platform/ui/components/button";
import { useEffect } from "react";
import { sendClientError } from "@/lib/send-client-error";

const words = {
  it: { title: "Qualcosa si è rotto da parte nostra", retry: "Riprova" },
  en: { title: "Something broke on our side", retry: "Try again" },
};

/** The last net under board Z2: the layout itself broke, so its languages and frame are not there to use. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const locale = typeof window !== "undefined" && window.location.pathname.startsWith("/en") ? "en" : "it";
  useEffect(() => {
    if (!error.digest) sendClientError("error", error);
  }, [error]);
  return (
    <html lang={locale}>
      <body className="font-sans">
        <main className="flex min-h-svh flex-col items-start justify-center gap-4.5 bg-background px-5 text-foreground sm:px-30">
          <h1 className="text-headline-system-sm font-medium">{words[locale].title}</h1>
          {error.digest ? <p className="font-mono text-caption text-muted-foreground">req {error.digest}</p> : null}
          <Button onClick={() => retry()}>{words[locale].retry}</Button>
        </main>
      </body>
    </html>
  );
}
