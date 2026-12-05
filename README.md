# SPM MCP

Your agent forgets the repository every session. This fixes that: it recalls
what was decided here last time before it starts, and refuses to guess when
nothing supports the answer.

```bash
npx -y @spmos/spm-mcp init
```

One command. It opens the key page, takes the key once, proves it with a real
call, and writes the client config (`--write`) or prints it. The default entry
runs this package as a local stdio shim; `--direct` writes the hosted
`streamableHttp` entry instead. Then paste
[the agent instructions](docs/agent-instructions.md) into `AGENTS.md`.

That is the whole first run. The next session in this repository starts with
the agent already knowing what this one decided.

## What the agent sees

`recall` answers with the stored line and a link to its source, or abstains
with a reason (`no_candidate`, `no_semantic_support`) instead of inventing
something plausible. `remember` saves a decision idempotently.

## Beyond memory

The hosted relay also exposes these tool groups:

- **Lessons:** list, propose, and review lessons.
- **Sessions:** commit sessions and distill lesson proposals; refused turns are
  reported by index and code.
- **Skills:** list, apply, create, and publish skills.
- **Teams:** list teams, create teams, manage members and partitions, and
  delete a team.
- **Delegation:** mint a narrower key for a sub-agent. Scope names may also be
  the tool names `read`, `remember` and `delete`.
- **Usage:** read account usage, agent presence, artifacts, and case timelines.

These tools need the matching key scopes. Their responses use the same JSON
shapes as the corresponding `/v2` endpoints.

Memory follows the repository: the checkout path or git remote is hashed into
a partition, so two sessions here share context and two different repositories
never mix. Nothing to configure.

Set `SPM_OTLP_ENDPOINT` and each call also emits an OpenTelemetry GenAI memory
span (OTLP/HTTP). See [docs/tracing.md](docs/tracing.md).

## Install without `init`

Manual config, if you prefer:

```json
{
  "mcpServers": {
    "spm": {
      "type": "streamableHttp",
      "url": "https://api.spmos.ai/mcp",
      "headers": { "Authorization": "Bearer spm_live_v1_YOUR_KEY" },
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

Clients that can only run a command:

```json
{
  "mcpServers": {
    "spm": {
      "command": "npx",
      "args": ["-y", "@spmos/spm-mcp"],
      "env": { "SPM_API_KEY": "spm_live_v1_YOUR_KEY" }
    }
  }
}
```

Create the key at <https://app.spmos.ai/api?utm_source=spm-mcp&utm_medium=readme>
with `memory:read` and `memory:write`; tick `memory:partition` too, otherwise
the server falls back to one shared partition and says so once on stderr.
`SPM_USER_PARTITION` overrides the derived one, `SPM_BASE_URL` points at
another deployment.

A revoked key stops working immediately. Tokens obtained through the hosted
OAuth flow are bound to the key that authorized them and die with it. A `429`
means the edge window (120 requests a minute per client IP) or the plan
allowance is full; honor `Retry-After` instead of retrying in a tight loop.

## Tools

| Tool | Scope | Notes |
|---|---|---|
| `remember` | `memory:write` | Idempotent via `idempotency_key`. |
| `recall` | `memory:read` | `depth`: `fast`, `auto`, `deep`. |
| `status` | `memory:read` | Whether saved sources are ready to recall. |
| `read` | `memory:read` | Original text for a ref, with truncation counts. |
| `delete` | `memory:delete` | Removes a source and everything derived from it. |

`idempotency_key` must be 8–128 characters; the same key on a retry does not
write or delete twice. `delete` answers `status: "not_found"` with the id in
`not_found[]` for a missing or already-purged source, matching `status`/`read`,
so a retry is safe. Finished agents can be removed with `agent_delete`.

Aliases `add_memory`, `search_memory`, `delete_memory` take the same
arguments. Parameters, result shape and failure codes:
[docs/reference.md](docs/reference.md).

## Self-hosted

The same tools run offline against [SPM Lite](https://github.com/VeridicalTech/spm-lite):
Postgres with pgvector and a bundled embedding model, no account, no
telemetry. The stack serves `/mcp` on loopback and `bin/spm-local endpoint`
prints the URL and the bearer. Point `SPM_BASE_URL` at it and use that bearer
as `SPM_API_KEY`.

## Development

```bash
npm install
npm test                       # unit tests, no network
SPM_API_KEY=spm_live_v1_... npm run smoke   # read-only, one real recall
```

## Data and isolation

The key, the tool arguments and the text you save; nothing else. Tenants are
fenced server-side, repositories by partition. See [SECURITY.md](SECURITY.md).

## License

MIT.
