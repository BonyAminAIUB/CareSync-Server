import { getDB } from "../../config/db.js";
import { toObjectId } from "../../utils/helpers.js";

const col = () => getDB().collection("doctors");
const reviewsCol = () => getDB().collection("reviews");

export const PUBLIC_DOCTOR_MATCH = { verified: true, status: { $in: ["approved", "active"] } };

export function findDoctors({ filter, sort, skip, limit }) {
  return col().find(filter).sort(sort).skip(skip).limit(limit).toArray();
}

export function countDoctors(filter) {
  return col().countDocuments(filter);
}

export function findDoctorById(id) {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  return col().findOne({ _id: objectId });
}

export function findDoctorByUserId(userId) {
  if (!userId) return null;
  const objectId = toObjectId(userId);
  const lookups = [{ userId: String(userId) }];
  if (objectId) lookups.push({ userId: objectId });
  return col().findOne({ $or: lookups });
}

export function findDoctorByEmail(email) {
  return col().findOne({ email: String(email || "").toLowerCase() });
}

export function insertDoctor(doc) {
  return col().insertOne(doc);
}

export function updateDoctorById(id, update) {
  const objectId = toObjectId(id);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return col().updateOne({ _id: objectId }, { $set: update });
}

export async function ensureDoctorIndexes() {
  await col().createIndex({ email: 1 });
  await col().createIndex({ userId: 1 });
  await col().createIndex({ verified: 1, status: 1, department: 1 });
  await reviewsCol().createIndex({ doctorId: 1, patientId: 1 }, { unique: true });
}

export function getReviewsByDoctorId(doctorId) {
  return reviewsCol().find({ doctorId: String(doctorId) }).sort({ createdAt: -1 }).toArray();
}

export function findReviewByPatient(doctorId, patientId) {
  return reviewsCol().findOne({ doctorId: String(doctorId), patientId: String(patientId) });
}

export function upsertReview({ doctorId, patientId, patientName, patientImage, rating, comment }) {
  return reviewsCol().findOneAndUpdate(
    { doctorId: String(doctorId), patientId: String(patientId) },
    {
      $set: {
        doctorId: String(doctorId),
        patientId: String(patientId),
        patientName,
        patientImage: patientImage || "",
        rating,
        comment,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true, returnDocument: "after" }
  );
}

export async function recomputeDoctorRating(doctorId) {
  const stats = await reviewsCol()
    .aggregate([
      { $match: { doctorId: String(doctorId) } },
      {
        $group: {
          _id: null,
          averageRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          averageRating: { $round: ["$averageRating", 1] },
          reviewCount: 1,
        },
      },
    ])
    .toArray();
  const averageRating = stats[0]?.averageRating ?? 0;
  const reviewCount = stats[0]?.reviewCount ?? 0;
  const objectId = toObjectId(doctorId);
  if (objectId) {
    await col().updateOne(
      { _id: objectId },
      { $set: { rating: averageRating, reviewCount, updatedAt: new Date() } }
    );
  }
  return { averageRating, reviewCount };
}
