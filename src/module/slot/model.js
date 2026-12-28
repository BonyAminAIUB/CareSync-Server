import { getDB } from "../../config/db.js";
import { toObjectId } from "../../utils/helpers.js";

const col = () => getDB().collection("slots");

export function findSlotById(id) {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  return col().findOne({ _id: objectId });
}

export function findAvailableSlots({ doctorId, date, today }) {
  const filter = { doctorId: String(doctorId), isBooked: { $ne: true }, date: { $gte: today } };
  if (date) filter.date = date;
  return col().find(filter).sort({ date: 1, startTime: 1 }).toArray();
}

export function findSlotsByDoctorId(doctorId) {
  return col().find({ doctorId: String(doctorId) }).sort({ date: -1, startTime: 1 }).toArray();
}

export function findOverlappingSlot({ doctorId, date, startTime, endTime, excludeId }) {
  const filter = {
    doctorId: String(doctorId),
    date,
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };
  if (excludeId) {
    const objectId = toObjectId(excludeId);
    if (objectId) filter._id = { $ne: objectId };
  }
  return col().findOne(filter);
}

export function insertSlot(doc) {
  return col().insertOne(doc);
}

export function updateSlotById(id, update) {
  const objectId = toObjectId(id);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return col().updateOne({ _id: objectId }, { $set: update });
}

export function deleteSlotById(id) {
  const objectId = toObjectId(id);
  if (!objectId) return { deletedCount: 0 };
  return col().deleteOne({ _id: objectId });
}

export function markSlotBooked(slotId, bookingId) {
  const objectId = toObjectId(slotId);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return col().updateOne(
    { _id: objectId },
    { $set: { isBooked: true, bookedAppointmentId: String(bookingId), updatedAt: new Date() } }
  );
}

export function releaseSlot(slotId, bookingId) {
  const objectId = toObjectId(slotId);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return col().updateOne(
    {
      _id: objectId,
      $or: [{ bookedAppointmentId: String(bookingId) }, { bookedAppointmentId: null }],
    },
    { $set: { isBooked: false, bookedAppointmentId: null, updatedAt: new Date() } }
  );
}

export async function ensureSlotIndexes() {
  await col().createIndex({ doctorId: 1, date: 1, startTime: 1 });
}
