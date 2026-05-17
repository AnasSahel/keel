import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@keel/db";
import { getSession } from "@/lib/session";
import { TenantForm, type TenantSummary } from "./tenant-form";

export const dynamic = "force-dynamic";

export default async function TenantSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/settings/tenant");

  const [row] = await db
    .select({
      baseUrl: schema.tenants.baseUrl,
      clientId: schema.tenants.clientId,
      lastTestedAt: schema.tenants.lastTestedAt,
      lastTestStatus: schema.tenants.lastTestStatus,
      lastTestError: schema.tenants.lastTestError,
    })
    .from(schema.tenants)
    .where(eq(schema.tenants.userId, session.user.id))
    .limit(1);

  const initial: TenantSummary | null = row
    ? {
        baseUrl: row.baseUrl,
        clientId: row.clientId,
        lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
        lastTestStatus: row.lastTestStatus,
        lastTestError: row.lastTestError,
      }
    : null;

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <div className="mb-8 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Tenant connection</h1>
        <p className="text-sm text-muted-foreground">
          Connect Keel to your SailPoint ISC tenant. Credentials are encrypted at rest and never
          shown again after saving.
        </p>
      </div>
      <TenantForm initial={initial} />
    </main>
  );
}
