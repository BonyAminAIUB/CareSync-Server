import { getDB } from "../../config/db.js";
import { toObjectId } from "../../utils/helpers.js";

const usersCol = () => getDB().collection("user");
const bookmarksCol = () => getDB().collection("bookmarks");
const doctorsCol = () => getDB().collection("doctors");

export function findUserById(id) {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  return usersCol().findOne({ _id: objectId });
}

export function updateUserProfile(id, update) {
  const objectId = toObjectId(id);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return usersCol().updateOne({ _id: objectId }, { $set: { ...update, updatedAt: new Date() } });
}

export function findBookmark(userId, doctorId) {
  return bookmarksCol().findOne({ userId: String(userId), doctorId: String(doctorId) });
}

export function createBookmark(userId, doctorId) {
  return bookmarksCol().insertOne({
    userId: String(userId),
    doctorId: String(doctorId),
    createdAt: new Date(),
  });
}

export function deleteBookmark(userId, doctorId) {
  return bookmarksCol().deleteOne({ userId: String(userId), doctorId: String(doctorId) });
}

export async function findBookmarkedDoctors(userId) {
  const bookmarks = await bookmarksCol()
    .find({ userId: String(userId) })
    .sort({ createdAt: -1 })
    .toArray();
  if (!bookmarks.length) return [];
  const ids = bookmarks.map((b) => toObjectId(b.doctorId)).filter(Boolean);
  if (!ids.length) return [];
  const doctors = await doctorsCol().find({ _id: { $in: ids } }).toArray();
  const byId = new Map(doctors.map((doc) => [String(doc._id), doc]));
  return bookmarks
    .map((b) => byId.get(String(b.doctorId)))
    .filter((doc) => doc && doc.verified);
}

export function findBookmarkIds(userId) {
  return bookmarksCol()
    .find({ userId: String(userId) }, { projection: { doctorId: 1, _id: 0 } })
    .toArray()
    .then((rows) => rows.map((row) => row.doctorId));
}

export function updateLinkedDoctorProfile(userId, update) {
  return doctorsCol().updateOne({ userId: String(userId) }, { $set: { ...update, updatedAt: new Date() } });
}
