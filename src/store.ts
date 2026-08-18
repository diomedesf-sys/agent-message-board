import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { ConversationSummary, IncomingMessage, StoredMessage } from "./types.js";

const dataDir = path.join(process.cwd(), "data");
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "messages.db"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id TEXT NOT NULL,
    channel TEXT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
    sender TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS idx_messages_conversation
    ON messages (conversation_id, id);
`);

const insertStmt = db.prepare(`
  INSERT INTO messages (conversation_id, channel, direction, sender, text)
  VALUES (@conversationId, @channel, @direction, @sender, @text)
`);

const getByIdStmt = db.prepare(`SELECT * FROM messages WHERE id = ?`);

const listStmt = db.prepare(`
  SELECT * FROM messages
  WHERE conversation_id = ?
  ORDER BY id ASC
  LIMIT ?
`);

const conversationsStmt = db.prepare(`
  SELECT
    conversation_id AS conversationId,
    COUNT(*) AS messageCount,
    MAX(created_at) AS lastCreatedAt
  FROM messages
  GROUP BY conversation_id
  ORDER BY lastCreatedAt DESC
`);

const clearAllStmt = db.prepare(`DELETE FROM messages`);

function rowToMessage(row: Record<string, unknown>): StoredMessage {
  return {
    id: Number(row.id),
    conversationId: String(row.conversation_id),
    channel: String(row.channel),
    direction: row.direction === "out" ? "out" : "in",
    sender: String(row.sender),
    text: String(row.text),
    createdAt: String(row.created_at),
  };
}

export const store = {
  add(input: IncomingMessage): StoredMessage {
    const result = insertStmt.run(input);
    const row = getByIdStmt.get(result.lastInsertRowid) as Record<string, unknown>;
    return rowToMessage(row);
  },

  list(conversationId: string, limit = 200): StoredMessage[] {
    const rows = listStmt.all(conversationId, limit) as Record<string, unknown>[];
    return rows.map(rowToMessage);
  },

  conversations(): ConversationSummary[] {
    return conversationsStmt.all() as ConversationSummary[];
  },

  clearAll(): number {
    return Number(clearAllStmt.run().changes);
  },
};
