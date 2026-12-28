import { getDB } from "../../config/db.js";
import { toObjectId } from "../../utils/helpers.js";

const col = () => getDB().collection("departments");

export const findAllDepartments = () => col().find({}).sort({ order: 1, name: 1 }).toArray();

export async function findDepartmentByIdOrSlug(idOrSlug) {
  if (!idOrSlug) return null;
  const lookups = [{ slug: String(idOrSlug).toLowerCase() }];
  const objectId = toObjectId(idOrSlug);
  if (objectId) lookups.push({ _id: objectId });
  return col().findOne({ $or: lookups });
}

export function findDepartmentByName(name) {
  if (!name) return null;
  return col().findOne({ name: new RegExp(`^${String(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") });
}

export function findDepartmentBySlug(slug) {
  return col().findOne({ slug: slug });
}

export async function countVerifiedDoctorsByDepartment() {
  const rows = await getDB()
    .collection("doctors")
    .aggregate([
      { $match: { verified: true, status: { $in: ["approved", "active"] } } },
      { $group: { _id: "$department", count: { $sum: 1 } } },
    ])
    .toArray();
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

export function insertDepartment(doc) {
  return col().insertOne(doc);
}

export function updateDepartmentById(id, update) {
  const objectId = toObjectId(id);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return col().updateOne({ _id: objectId }, { $set: update });
}

export function deleteDepartmentById(id) {
  const objectId = toObjectId(id);
  if (!objectId) return { deletedCount: 0 };
  return col().deleteOne({ _id: objectId });
}

export function findDoctorsByDepartmentName(department, limit = 6) {
  return getDB()
    .collection("doctors")
    .find({ department, verified: true, status: { $in: ["approved", "active"] } })
    .sort({ rating: -1, reviewCount: -1 })
    .limit(limit)
    .toArray();
}
