# Install SPM MCP

Machine-readable install notes for an agent setting this up for a human.
Pick the hosted path unless the client cannot send headers.

## Requirements

- An SPM API key (`spm_live_v1_...`) with scope `memory:read`, created at
  https://app.spmos.ai/api. Add `memory:write` only if the agent should save.
- Node.js >= 18, only for the stdio path.

## Hosted (preferred)

Server URL: `https://api.spmos.ai/mcp`, transport `streamableHttp`,
header `Authorization: Bearer <key>`.

Cline settings file (`~/.cline/data/settings/cline_mcp_settings.json`, or
`$CLINE_MCP_SETTINGS_PATH`):

```json
{
  "mcpServers": {
    "spm": {
      "type": "streamableHttp",
      "url": "https://api.spmos.ai/mcp",
      "headers": { "Authorization": "Bearer <key>" },
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

Merge into an existing `mcpServers` object instead of replacing it.

## Local stdio

Use only when the client has no way to attach a header:

```json
{
  "mcpServers": {
    "spm": {
      "command": "npx",
      "args": ["-y", "--allow-git=all", "github:VeridicalTech/spm-mcp"],
      "env": { "SPM_API_KEY": "<key>" },
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

## Verify

Ask the agent to run `recall` with `{"question": "anything", "top_k": 1, "depth": "fast"}`.
Success is a JSON body containing `gate_reason` — including `no_candidate` on
an empty account. A 401 means the key is wrong; a 403 means the key lacks the
scope the tool needs.

Read-only check from a shell: `SPM_API_KEY=<key> npm run smoke` in a clone of
this repository.
