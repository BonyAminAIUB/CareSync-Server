import { ObjectId } from "mongodb";
import crypto from "node:crypto";

export function normalizeUrl(url) {
  return String(url || "")
    .trim()
    .replace(/\/+$/, "");
}

let warnedMalformed = false;

/**
 * Defensive CLIENT_URL reader: trims whitespace, strips trailing slashes and
 * warns loudly when the value is clearly malformed (e.g. starts with "=").
 */
export function getClientUrl() {
  const raw = process.env.CLIENT_URL || "";
  let url = normalizeUrl(raw);
  const malformed = !url || url.startsWith("=") || !/^https?:\/\//i.test(url);
  if (malformed && raw && !warnedMalformed) {
    warnedMalformed = true;
    console.warn(
      `[config] CLIENT_URL looks malformed (${JSON.stringify(raw)}). Expected something like "http://localhost:3000". Falling back to http://localhost:3000.`
    );
  }
  if (malformed) {
    url = "http://localhost:3000";
  }
  return url;
}

export function toObjectId(value) {
  if (!value) return null;
  if (value instanceof ObjectId) return value;
  const str = String(value);
  if (!/^[a-fA-F0-9]{24}$/.test(str)) return null;
  try {
    return new ObjectId(str);
  } catch {
    return null;
  }
}

export function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isValidDateStr(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidTimeStr(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

export function todayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function generateBookingRef() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const bytes = crypto.randomBytes(4);
  for (let i = 0; i < 4; i++) suffix += chars[bytes[i] % chars.length];
  return `CS-${y}${m}${d}-${suffix}`;
}

export function serializeDoc(doc) {
  if (!doc) return doc;
  if (Array.isArray(doc)) return doc.map(serializeDoc);
  const { _id, ...rest } = doc;
  return { id: _id ? String(_id) : rest.id, ...rest };
}

export function isPastSlot(dateStr, startTime) {
  const now = new Date();
  const slotDateTime = new Date(`${dateStr}T${startTime}:00`);
  return slotDateTime.getTime() < now.getTime();
}

export function httpError(status, message, extra = {}) {
  const err = new Error(message);
  err.status = status;
  Object.assign(err, extra);
  return err;
}
