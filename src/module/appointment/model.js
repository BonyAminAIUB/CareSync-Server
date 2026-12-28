import { getDB } from "../../config/db.js";
import { toObjectId } from "../../utils/helpers.js";

const col = () => getDB().collection("appointments");
export const ACTIVE_SLOT_STATUSES = ["Confirmed", "In-Progress", "Completed"];
export const HOLD_WINDOW_MS = 15 * 60 * 1000;

export async function ensureAppointmentIndexes() {
  // Database-level double-booking protection: a slot can only ever have one
  // active/confirmed/completed appointment.
  await col().createIndex(
    { slotId: 1 },
    {
      unique: true,
      name: "unique_active_slot_booking",
      partialFilterExpression: { status: { $in: ACTIVE_SLOT_STATUSES } },
    }
  );
  await col().createIndex({ patientId: 1, createdAt: -1 });
  await col().createIndex({ doctorId: 1, createdAt: -1 });
  await col().createIndex({ bookingRef: 1 }, { unique: true });
  await col().createIndex({ stripeSessionId: 1 });
}

export function findAppointmentById(id) {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  return col().findOne({ _id: objectId });
}

export function findAppointmentByBookingRef(bookingRef) {
  return col().findOne({ bookingRef });
}

export function findActiveBookingForSlot(slotId) {
  return col().findOne({ slotId: String(slotId), status: { $in: ACTIVE_SLOT_STATUSES } });
}

export function findOtherActiveBookingForSlot(slotId, excludeAppointmentId) {
  const objectId = toObjectId(excludeAppointmentId);
  const filter = { slotId: String(slotId), status: { $in: ACTIVE_SLOT_STATUSES } };
  if (objectId) filter._id = { $ne: objectId };
  return col().findOne(filter);
}

export function findBlockingPendingHold(slotId, excludePatientId) {
  return col().findOne({
    slotId: String(slotId),
    status: "Pending",
    paymentStatus: { $ne: "Paid" },
    patientId: { $ne: String(excludePatientId) },
    createdAt: { $gt: new Date(Date.now() - HOLD_WINDOW_MS) },
  });
}

export function findReusablePendingBooking(slotId, patientId) {
  return col().findOne({
    slotId: String(slotId),
    patientId: String(patientId),
    status: "Pending",
    paymentStatus: { $ne: "Paid" },
  });
}

export function insertAppointment(doc) {
  return col().insertOne(doc);
}

export function updateAppointmentById(id, update) {
  const objectId = toObjectId(id);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return col().updateOne({ _id: objectId }, { $set: update });
}

export function findAppointments(filter = {}) {
  return col().find(filter).sort({ createdAt: -1 }).toArray();
}

export function findAppointmentsSorted(filter, sort = { createdAt: -1 }) {
  return col().find(filter).sort(sort).toArray();
}

export function findAppointmentByStripeSession(sessionId) {
  return col().findOne({ stripeSessionId: sessionId });
}
