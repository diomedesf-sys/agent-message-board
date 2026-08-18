import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { store } from "./store.js";
import type { IncomingMessage } from "./types.js";

const PORT = Number(process.env.PORT) || 47193;
const publicDir = path.join(process.cwd(), "public");

function send(res: http.ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(json),
  });
  res.end(json);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk as Buffer));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function parseMessage(raw: unknown): IncomingMessage {
  if (!raw || typeof raw !== "object") {
    throw new Error("body must be a JSON object");
  }
  const body = raw as Record<string, unknown>;
  const conversationId = String(body.conversationId ?? "").trim();
  const text = String(body.text ?? "");
  const channel = String(body.channel ?? "").trim();
  const sender = String(body.sender ?? "").trim();
  const direction = body.direction;

  if (!conversationId) throw new Error("conversationId is required");
  if (!text) throw new Error("text is required");
  if (!channel) throw new Error("channel is required");
  if (!sender) throw new Error("sender is required");
  if (direction !== "in" && direction !== "out") {
    throw new Error("direction must be 'in' or 'out'");
  }

  return { conversationId, text, channel, direction, sender };
}

export function startServer(): http.Server {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);

    try {
      if (req.method === "GET" && url.pathname === "/health") {
        send(res, 200, {
          ok: true,
          service: "agent-message-board",
          port: PORT,
        });
        return;
      }

      if (req.method === "GET" && url.pathname === "/") {
        const file = path.join(publicDir, "index.html");
        const html = fs.readFileSync(file);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      if (req.method === "POST" && url.pathname === "/v1/messages") {
        const raw = JSON.parse((await readBody(req)) || "{}");
        const stored = store.add(parseMessage(raw));
        send(res, 201, stored);
        return;
      }

      if (req.method === "GET" && url.pathname === "/v1/messages") {
        const conversationId = url.searchParams.get("conversationId")?.trim() ?? "";
        if (!conversationId) {
          send(res, 400, { error: "conversationId is required" });
          return;
        }
        const limit = Number(url.searchParams.get("limit") ?? 200);
        send(res, 200, { messages: store.list(conversationId, limit) });
        return;
      }

      if (req.method === "GET" && url.pathname === "/v1/conversations") {
        send(res, 200, { conversations: store.conversations() });
        return;
      }

      send(res, 404, { error: "not found" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      const status = message.includes("JSON") || message.includes("required") || message.includes("must")
        ? 400
        : 500;
      send(res, status, { error: message });
    }
  });

  const cleared = store.clearAll();
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Message board listening on http://127.0.0.1:${PORT}`);
    if (cleared) {
      console.log(`Cleared ${cleared} leftover message${cleared === 1 ? "" : "s"} from the last session`);
    }
  });

  return server;
}
