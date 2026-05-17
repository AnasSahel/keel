import Link from "next/link";
import { Button } from "@keel/ui";
import { getSession } from "@/lib/session";

export default async function HomePage() {
  const session = await getSession();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-semibold tracking-tight">Keel</h1>
        <p className="text-lg text-muted-foreground">
          Admin tool for SailPoint ISC — the keel for your identity governance.
        </p>
      </div>

      <p className="text-base leading-relaxed text-foreground/80">
        Keel surfaces API-only features that SailPoint Identity Security Cloud hides behind its
        REST endpoints and sharpens the rough edges of the native admin UI. Manage what the
        console cannot, from one place.
      </p>

      <div className="flex flex-wrap gap-3 pt-2">
        {session ? (
          <>
            <Button asChild>
              <Link href="/settings/tenant">Tenant settings</Link>
            </Button>
            <Button variant="secondary">Docs</Button>
          </>
        ) : (
          <>
            <Button asChild>
              <Link href="/register">Get started</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/login">Sign in</Link>
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
