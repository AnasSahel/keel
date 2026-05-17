import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@keel/db";
import { encrypt } from "@keel/crypto";
import { getSession } from "@/lib/session";

interface TenantBody {
  baseUrl?: unknown;
  clientId?: unknown;
  clientSecret?: unknown;
}

function asString(v: unknown): string | null {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : null;
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const body = (await req.json().catch(() => null)) as TenantBody | null;
  if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

  const baseUrl = asString(body.baseUrl);
  const clientId = asString(body.clientId);
  const clientSecret = asString(body.clientSecret); // may be null on secret-keep path

  if (!baseUrl) return NextResponse.json({ error: "baseUrl is required" }, { status: 400 });
  if (!clientId) return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  try {
    // Quick shape check — guard against obvious bad input before we encrypt.
    // Accept any http(s) URL; ISC customers sometimes point at region-specific
    // hosts so we don't whitelist the suffix here.
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return NextResponse.json({ error: "baseUrl must be http(s)" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "baseUrl is not a valid URL" }, { status: 400 });
  }

  const [existing] = await db
    .select({ id: schema.tenants.id })
    .from(schema.tenants)
    .where(eq(schema.tenants.userId, userId))
    .limit(1);

  const now = new Date();

  if (!existing) {
    if (!clientSecret) {
      return NextResponse.json({ error: "clientSecret is required" }, { status: 400 });
    }
    const envelope = encrypt(clientSecret);
    await db.insert(schema.tenants).values({
      userId,
      baseUrl,
      clientId,
      encryptedSecret: envelope.ciphertext,
      encIv: envelope.iv,
      encTag: envelope.tag,
      updatedAt: now,
    });
  } else {
    const update: Partial<typeof schema.tenants.$inferInsert> = {
      baseUrl,
      clientId,
      updatedAt: now,
    };
    if (clientSecret) {
      const envelope = encrypt(clientSecret);
      update.encryptedSecret = envelope.ciphertext;
      update.encIv = envelope.iv;
      update.encTag = envelope.tag;
    }
    await db.update(schema.tenants).set(update).where(eq(schema.tenants.id, existing.id));
  }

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

  if (!row) {
    return NextResponse.json({ error: "Tenant not found after save" }, { status: 500 });
  }
  return NextResponse.json({
    baseUrl: row.baseUrl,
    clientId: row.clientId,
    lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
    lastTestStatus: row.lastTestStatus,
    lastTestError: row.lastTestError,
  });
}
