import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@keel/db";
import { decrypt } from "@keel/crypto";
import { ISCClient } from "@keel/isc-client";
import { getSession } from "@/lib/session";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const [row] = await db
    .select()
    .from(schema.tenants)
    .where(eq(schema.tenants.userId, userId))
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: "No tenant configured" }, { status: 404 });
  }

  let clientSecret: string;
  try {
    clientSecret = decrypt({
      ciphertext: row.encryptedSecret,
      iv: row.encIv,
      tag: row.encTag,
    });
  } catch {
    // Don't leak envelope state — the stored secret is unreadable, user has to
    // re-enter it.
    const status = "failed";
    const message = "Stored secret could not be decrypted. Re-enter and save again.";
    await db
      .update(schema.tenants)
      .set({ lastTestedAt: new Date(), lastTestStatus: status, lastTestError: message })
      .where(eq(schema.tenants.id, row.id));
    return NextResponse.json({
      ok: false,
      message,
      summary: await loadSummary(userId),
    });
  }

  const isc = new ISCClient({
    baseUrl: row.baseUrl,
    clientId: row.clientId,
    clientSecret,
  });
  const result = await isc.testConnection();

  const now = new Date();
  if (result.ok) {
    await db
      .update(schema.tenants)
      .set({ lastTestedAt: now, lastTestStatus: "success", lastTestError: null })
      .where(eq(schema.tenants.id, row.id));
  } else {
    await db
      .update(schema.tenants)
      .set({
        lastTestedAt: now,
        lastTestStatus: "failed",
        lastTestError: `${result.status}: ${result.message}`.slice(0, 500),
      })
      .where(eq(schema.tenants.id, row.id));
  }

  const summary = await loadSummary(userId);
  if (result.ok) {
    return NextResponse.json({ ok: true, summary });
  }
  return NextResponse.json({ ok: false, message: result.message, status: result.status, summary });
}

async function loadSummary(userId: string) {
  const [row] = await db
    .select({
      baseUrl: schema.tenants.baseUrl,
      clientId: schema.tenants.clientId,
      lastTestedAt: schema.tenants.lastTestedAt,
      lastTestStatus: schema.tenants.lastTestStatus,
      lastTestError: schema.tenants.lastTestError,
    })
    .from(schema.tenants)
    .where(eq(schema.tenants.userId, userId))
    .limit(1);
  if (!row) return null;
  return {
    baseUrl: row.baseUrl,
    clientId: row.clientId,
    lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
    lastTestStatus: row.lastTestStatus,
    lastTestError: row.lastTestError,
  };
}
