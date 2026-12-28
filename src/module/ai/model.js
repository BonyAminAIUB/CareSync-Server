import { getDB } from "../../config/db.js";

export async function logAiChat(entry) {
  try {
    await getDB().collection("ai_chats").insertOne({
      ...entry,
      createdAt: new Date(),
    });
  } catch (error) {
    // Chat logging must never break the AI assistant response.
    console.warn("[ai] Failed to persist chat log:", error.message);
  }
}
