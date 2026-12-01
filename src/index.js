#!/usr/bin/env node
// stdio MCP server that relays to an SPM memory plane over Streamable HTTP.
//
// Most MCP clients can run a local command; fewer can attach an
// Authorization header to a remote URL. This shim covers the first group
// without reimplementing any tools: every request is forwarded to the hosted
// server, which stays the only place that validates keys, fences tenants and
// decides whether an answer is supported.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const BASE_URL = (process.env.SPM_BASE_URL || "https://api.spmos.ai").replace(/\/$/, "");
const API_KEY = (process.env.SPM_API_KEY || "").trim();
const PARTITION = (process.env.SPM_USER_PARTITION || "").trim();
const TIMEOUT_MS = Number(process.env.SPM_TIMEOUT_MS || 30_000);

if (!API_KEY) {
  process.stderr.write(
    "spm-mcp: SPM_API_KEY is not set.\n" +
      "Create a key at https://app.spmos.ai/api and pass it in the server env.\n",
  );
  process.exit(2);
}

function log(message) {
  process.stderr.write(`spm-mcp: ${message}\n`);
}

let client = null;
let connecting = null;

async function remote() {
  if (client) return client;
  if (connecting) return connecting;
  connecting = (async () => {
    const transport = new StreamableHTTPClientTransport(new URL(`${BASE_URL}/mcp`), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          "x-spm-client": "spm-mcp-shim",
        },
      },
    });
    const next = new Client({ name: "spm-mcp", version: "0.1.0" }, { capabilities: {} });
    await next.connect(transport);
    client = next;
    connecting = null;
    return next;
  })().catch((error) => {
    connecting = null;
    throw error;
  });
  return connecting;
}

// A dropped session must not poison the process: the next call reconnects.
function drop() {
  client = null;
}

async function forward(label, run) {
  const started = Date.now();
  try {
    const result = await run(await remote());
    log(`${label} ok ${Date.now() - started}ms`);
    return result;
  } catch (error) {
    drop();
    log(`${label} failed ${Date.now() - started}ms: ${error?.message || error}`);
    throw error;
  }
}

function withPartition(name, args) {
  if (!PARTITION) return args;
  if (name === "remember" || name === "recall") {
    return { user_partition: PARTITION, ...(args || {}) };
  }
  return args;
}

function failure(error) {
  const message = error?.message || String(error);
  const hint =
    /40[13]/.test(message) || /auth/i.test(message)
      ? "\nThe key was rejected: check SPM_API_KEY and that it has memory:read."
      : "";
  return {
    isError: true,
    content: [{ type: "text", text: `SPM request failed: ${message}${hint}` }],
  };
}

const server = new Server(
  { name: "spm-mcp", version: "0.1.0" },
  { capabilities: { tools: {}, prompts: {}, resources: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, () => forward("tools/list", (c) => c.listTools()));
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    return await forward(`tools/call ${request.params.name}`, (c) =>
      c.callTool(
        {
          name: request.params.name,
          arguments: withPartition(request.params.name, request.params.arguments),
        },
        undefined,
        { timeout: TIMEOUT_MS },
      ),
    );
  } catch (error) {
    return failure(error);
  }
});
server.setRequestHandler(ListPromptsRequestSchema, () => forward("prompts/list", (c) => c.listPrompts()));
server.setRequestHandler(GetPromptRequestSchema, (request) =>
  forward("prompts/get", (c) => c.getPrompt(request.params)),
);
server.setRequestHandler(ListResourcesRequestSchema, () =>
  forward("resources/list", (c) => c.listResources()),
);
server.setRequestHandler(ReadResourceRequestSchema, (request) =>
  forward("resources/read", (c) => c.readResource(request.params)),
);

process.on("uncaughtException", (error) => {
  log(`uncaught: ${error?.message || error}`);
});
process.on("unhandledRejection", (error) => {
  log(`unhandled: ${error?.message || error}`);
});

await server.connect(new StdioServerTransport());
log(`relaying to ${BASE_URL}/mcp${PARTITION ? ` partition=${PARTITION}` : ""}`);

// Surface a broken key at start instead of on the first tool call, but never
// block startup on it: a momentarily unreachable SPM must not kill the client.
remote()
  .then(() => log("remote ready"))
  .catch((error) => log(`remote not ready yet: ${error?.message || error}`));

