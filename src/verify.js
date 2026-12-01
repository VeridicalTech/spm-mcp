// Key check used by `init`, before anything is written.
//
// A one-result recall is the cheapest call that proves auth, routing and the
// memory service together. "Nothing to recall yet" (424) and "throttled after
// auth" (429) are passes: both mean the key itself was accepted.

export async function verifyKey(baseUrl, key, { fetchImpl = fetch, timeoutMs = 20_000 } = {}) {
  try {
    const response = await fetchImpl(`${baseUrl}/v2/recall`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ query: "connectivity check", top_k: 1, depth: "fast" }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok || response.status === 424 || response.status === 429) return { ok: true };
    const detail = await response.text();
    return { ok: false, detail: `HTTP ${response.status} ${detail.slice(0, 120)}` };
  } catch (error) {
    return { ok: false, detail: error?.message || String(error) };
  }
}
