"use client";

import { useState } from "react";
import { Button, Input, Label } from "@keel/ui";

export interface TenantSummary {
  baseUrl: string;
  clientId: string;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  lastTestError: string | null;
}

interface TenantFormProps {
  initial: TenantSummary | null;
}

const SECRET_PLACEHOLDER = "••••••••";

export function TenantForm({ initial }: TenantFormProps) {
  const [current, setCurrent] = useState<TenantSummary | null>(initial);
  const [baseUrl, setBaseUrl] = useState(initial?.baseUrl ?? "");
  const [clientId, setClientId] = useState(initial?.clientId ?? "");
  const [clientSecret, setClientSecret] = useState("");
  // Only relevant when a tenant already exists: when true the user is about
  // to replace the stored secret. When false (default), leaving the field
  // blank keeps the existing secret.
  const [replaceSecret, setReplaceSecret] = useState(!initial);

  const [savePending, setSavePending] = useState(false);
  const [testPending, setTestPending] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<
    { ok: true } | { ok: false; message: string } | null
  >(null);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    setTestResult(null);

    // If a tenant exists and the user hasn't opted into replacing the secret,
    // require all three fields so the server gets a full triplet. Otherwise
    // the user must also provide a non-empty secret.
    if (!baseUrl || !clientId) {
      setSaveError("baseUrl and clientId are required");
      return;
    }
    if (!current && !clientSecret) {
      setSaveError("clientSecret is required");
      return;
    }
    if (current && replaceSecret && !clientSecret) {
      setSaveError("clientSecret is required when replacing the stored secret");
      return;
    }

    setSavePending(true);
    const body: Record<string, string> = { baseUrl, clientId };
    if (!current || replaceSecret) body.clientSecret = clientSecret;
    const res = await fetch("/api/tenant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    setSavePending(false);
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setSaveError(data.error ?? `Save failed (${res.status})`);
      return;
    }
    const summary = (await res.json()) as TenantSummary;
    setCurrent(summary);
    setClientSecret("");
    setReplaceSecret(false);
  }

  async function onTest() {
    setTestPending(true);
    setTestResult(null);
    const res = await fetch("/api/tenant/test", { method: "POST" });
    setTestPending(false);
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      summary?: TenantSummary;
      error?: string;
    };
    if (data.summary) setCurrent(data.summary);
    if (data.ok) {
      setTestResult({ ok: true });
    } else {
      setTestResult({ ok: false, message: data.message ?? data.error ?? "Test failed" });
    }
  }

  const showSecretField = !current || replaceSecret;
  const formattedLastTested = current?.lastTestedAt
    ? new Date(current.lastTestedAt).toLocaleString()
    : null;

  return (
    <div className="space-y-8">
      <form onSubmit={onSave} className="space-y-5 rounded-lg border p-6">
        <div className="space-y-1.5">
          <Label htmlFor="baseUrl" className="text-xs">
            Tenant base URL
          </Label>
          <Input
            id="baseUrl"
            type="url"
            required
            placeholder="https://<tenant>.api.identitynow.com"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
          />
          <p className="text-[0.65rem] text-muted-foreground">
            The ISC API base URL, typically{" "}
            <span className="font-mono">https://&lt;tenant&gt;.api.identitynow.com</span>.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="clientId" className="text-xs">
            Client ID
          </Label>
          <Input
            id="clientId"
            required
            autoComplete="off"
            spellCheck={false}
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="clientSecret" className="text-xs">
              Client secret
            </Label>
            {current && !replaceSecret ? (
              <button
                type="button"
                onClick={() => setReplaceSecret(true)}
                className="text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                Replace
              </button>
            ) : current && replaceSecret ? (
              <button
                type="button"
                onClick={() => {
                  setReplaceSecret(false);
                  setClientSecret("");
                }}
                className="text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                Keep existing
              </button>
            ) : null}
          </div>
          {showSecretField ? (
            <Input
              id="clientSecret"
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder="paste the PAT client secret"
            />
          ) : (
            <div className="rounded-md border bg-muted/40 px-3 py-2 font-mono text-sm text-muted-foreground">
              {SECRET_PLACEHOLDER}
            </div>
          )}
        </div>

        {saveError ? <p className="text-xs text-destructive">{saveError}</p> : null}

        <div className="flex items-center gap-2">
          <Button type="submit" disabled={savePending}>
            {savePending ? "Saving…" : current ? "Update" : "Save"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!current || testPending}
            onClick={onTest}
          >
            {testPending ? "Testing…" : "Test connection"}
          </Button>
        </div>
      </form>

      {current ? (
        <div className="rounded-lg border p-6 text-sm">
          <h2 className="text-[0.7rem] font-medium uppercase tracking-wider text-muted-foreground">
            Last test
          </h2>
          <dl className="mt-3 space-y-1.5">
            <div className="flex gap-3">
              <dt className="w-32 text-muted-foreground">Status</dt>
              <dd>
                {testResult
                  ? testResult.ok
                    ? <span className="text-emerald-600">success</span>
                    : <span className="text-destructive">failed — {testResult.message}</span>
                  : current.lastTestStatus === "success"
                    ? <span className="text-emerald-600">success</span>
                    : current.lastTestStatus === "failed"
                      ? <span className="text-destructive">
                          failed{current.lastTestError ? ` — ${current.lastTestError}` : ""}
                        </span>
                      : <span className="text-muted-foreground">never tested</span>}
              </dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-32 text-muted-foreground">At</dt>
              <dd className="font-mono text-xs">{formattedLastTested ?? "—"}</dd>
            </div>
          </dl>
        </div>
      ) : null}
    </div>
  );
}
