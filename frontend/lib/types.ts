export type MessageKind = "log" | "tool" | "answer" | "error" | "user" | "session_id";

export type WsPayload = {
  type: MessageKind;
  content: string;
};
