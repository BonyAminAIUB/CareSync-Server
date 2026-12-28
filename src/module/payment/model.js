import { getDB } from "../../config/db.js";

const col = () => getDB().collection("payments");

export async function ensurePaymentIndexes() {
  await col().createIndex({ bookingId: 1 }, { unique: true });
  await col().createIndex({ stripeSessionId: 1 });
  await col().createIndex({ patientId: 1, createdAt: -1 });
  await col().createIndex({ paymentStatus: 1 });
}

export function findPaymentByBookingId(bookingId) {
  return col().findOne({ bookingId: String(bookingId) });
}

export function findPaymentByBookingRef(bookingRef) {
  return col().findOne({ bookingRef: String(bookingRef) });
}

export function findPaymentsByPatient(patientId) {
  return col().find({ patientId: String(patientId) }).sort({ createdAt: -1 }).toArray();
}

export function upsertPaymentForCheckout({ bookingId, data }) {
  const now = new Date();
  return col().findOneAndUpdate(
    { bookingId: String(bookingId) },
    {
      $set: { ...data, bookingId: String(bookingId), updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true, returnDocument: "after" }
  );
}

export function updatePaymentByBookingId(bookingId, update) {
  return col().updateOne(
    { bookingId: String(bookingId) },
    { $set: { ...update, updatedAt: new Date() } }
  );
}

export function recordPaymentConflict(bookingId, note) {
  return col().updateOne(
    { bookingId: String(bookingId) },
    {
      $set: {
        auditNote: note,
        needsRefundReview: true,
        updatedAt: new Date(),
      },
    }
  );
}
