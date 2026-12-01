# Reference

Parameters, result shapes and failure codes. The short version lives in the
[README](../README.md); this page is for when something behaves unexpectedly.

## Parameters

| Name | Type | Required | Default | Meaning |
|---|---|---|---|---|
| `text` | string | `remember` | — | The memory. One decision or fact. |
| `idempotency_key` | string | `remember`, `delete` | — | Makes a retry a no-op instead of a second write. |
| `source_id` | string | `delete` | server-assigned | Identifies the saved content. |
| `source_ids[]` | string array | one of this or `read_tokens[]`, `read` | — | Source-level read. |
| `read_tokens[]` | string array | one of this or `source_ids[]`, `read` | — | Span-level read, short-lived, verbatim from `evidence_refs`. |
| `question` | string | `recall` | — | One intent. Extra clauses dilute the gate; lead with the main one. |
| `top_k` | integer | no | 20 | Raise only when several facts are needed. |
| `depth` | `fast` \| `auto` \| `deep` | no | account setting | How much gathering `recall` may do. |
| `lane_policy` | `explicit_first` \| `blended` \| `observed_only` | no | `explicit_first` | Where evidence may come from. |
| `user_partition` | string | no | derived from the repository | End-user isolation boundary. |
| `topic` | string | no | — | Groups related memories. |
| `source_timestamp` | ISO 8601 | no | — | When the event happened, if not now. |
| `wait_seconds` | 0–30 | no | 0 | How long `status` may wait. |

`status` and `delete` take no `user_partition`; target them with source IDs.

## `gate_reason`

| Value | Meaning |
|---|---|
| `passed` | Evidence supports the answer. |
| `no_candidate` | Nothing retrieved. |
| `no_semantic_support` | Retrieved, but nothing supported the question. |
| `ambiguous` / others | The verdict did not settle; treat the answer as unproven. |

Only `passed` carries an answer. Everything else is an abstention: correct
behaviour is to say so, not to improvise.

## Result shape

`answer` is the strongest saved line, not a summary. Each `evidence_refs` entry
carries `source_id`, a short-lived `read_token` and a `console_url` that opens
the source in the console (the reader signs in).

`read` returns chunks plus `content_truncated`, `chunks_total`,
`chunks_returned`, `tokens_dropped`.

## Failures

| Signal | Meaning |
|---|---|
| `AUTH_INVALID` / HTTP 401 | Wrong or revoked key. |
| HTTP 403 `TENANT_ACCESS_DENIED` | Key lacks the scope for that tool, or is scoped to another tenant. |
| HTTP 403 on `user_partition` | Key lacks `memory:partition`; the shim retries once without it and logs. |
| HTTP 429 | Plan rate limit. Honour `Retry-After`; the shim retries once. |
| `PARTITION_EMPTY` (424) | The partition has no sources yet — save something first. |
| `NO_READY_EVIDENCE` (424) | Sources exist, extraction has not finished. Poll `status`. |
| HTTP 503 `UPSTREAM_UNAVAILABLE` | The plane is down; the answer is not a memory problem. |

## Aliases

`add_memory`, `search_memory` and `delete_memory` are the same calls as
`remember`, `recall` and `delete`.
