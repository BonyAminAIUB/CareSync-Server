import { getDB } from "./db.js";
import { ensureDoctorIndexes } from "../module/doctor/model.js";
import { ensureSlotIndexes } from "../module/slot/model.js";
import { ensureAppointmentIndexes } from "../module/appointment/model.js";
import { ensurePaymentIndexes } from "../module/payment/model.js";

let indexesPromise = null;

async function createAllIndexes() {
  const db = getDB();
  const tasks = [
    ["doctors/reviews", () => ensureDoctorIndexes()],
    ["slots", () => ensureSlotIndexes()],
    ["appointments", () => ensureAppointmentIndexes()],
    ["payments", () => ensurePaymentIndexes()],
    ["departments", () => db.collection("departments").createIndex({ slug: 1 }, { unique: true })],
    ["bookmarks", () => db.collection("bookmarks").createIndex({ userId: 1, doctorId: 1 }, { unique: true })],
    ["contact", () => db.collection("contact").createIndex({ status: 1, createdAt: -1 })],
  ];
  for (const [name, fn] of tasks) {
    try {
      await fn();
    } catch (error) {
      console.warn(`[indexes] Could not ensure indexes for ${name}: ${error.message}`);
    }
  }
}

export function ensureAllIndexes() {
  if (!indexesPromise) {
    indexesPromise = createAllIndexes().catch((error) => {
      indexesPromise = null;
      console.warn("[indexes] Index setup failed:", error.message);
    });
  }
  return indexesPromise;
}
