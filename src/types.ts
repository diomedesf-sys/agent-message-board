export type Direction = "in" | "out";

export interface IncomingMessage {
  conversationId: string;
  text: string;
  channel: string;
  direction: Direction;
  sender: string;
}

export interface StoredMessage extends IncomingMessage {
  id: number;
  createdAt: string;
}

export interface ConversationSummary {
  conversationId: string;
  messageCount: number;
  lastCreatedAt: string;
}
