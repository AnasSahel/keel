# Keel

> Admin tool for SailPoint ISC — the keel for your identity governance.

Keel surfaces what the SailPoint ISC admin UI hides: API-only features, bulk
operations, and visual tooling for the configuration objects that are painful
to manage otherwise.

## Status

Pre-MVP. First killer feature in design: **visual transforms editor and
debugger**.

## Stack

- Next.js 16 (self-host)
- Dokploy deployment
- Drizzle + Postgres (planned)

## Dev setup

```bash
cp .env.example .env
# Generate a dev master key for envelope encryption of tenant secrets:
echo "KEEL_MASTER_KEY=$(openssl rand -base64 32)" >> .env
# Generate a better-auth signing secret:
echo "BETTER_AUTH_SECRET=$(openssl rand -base64 32)" >> .env

docker compose up -d                       # Postgres on :55432
pnpm install
pnpm --filter @keel/db db:migrate          # apply schema
pnpm dev                                   # Next on :3010
```

## Roadmap

- [ ] v0 — Visual transforms editor & debugger
- [ ] Bulk operations (accounts, entitlements, identities)
- [ ] Search export tooling
- [ ] Workflow designer
- [ ] Admin copilot (LLM-assisted)

## Model

Open source + paid services (managed hosting, support, integration) via
[TrustIn](https://trustin.fr). No SaaS-only product. See positioning ADR in the
internal docs.

## License

TBD.
