# Changelog

## 0.2.0 — first run, not a tool list

- `init`: one command from no key to installed — opens the tagged key page,
  takes the key once, verifies it with a real call, writes the client config.
- Memory follows the repository. The checkout path or git remote is hashed into
  a partition, so `user_partition` is no longer something to learn.
- A key without `memory:partition` no longer fails outright: one retry without
  the partition, logged once.
- The client header now carries the shim version and repository, which is what
  the "second session in the same repository" metric counts.
- Docs split: first screen is the first run, tool tables moved to
  `docs/reference.md`, agent instructions to `docs/agent-instructions.md`.

## 0.1.0 — initial

Hosted-first relay, stdio fallback, smoke test, provenance publishing.
