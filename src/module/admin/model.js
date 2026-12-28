import { getDB } from "../../config/db.js";
import { toObjectId } from "../../utils/helpers.js";

const doctorsCol = () => getDB().collection("doctors");
const usersCol = () => getDB().collection("user");
const appointmentsCol = () => getDB().collection("appointments");
const paymentsCol = () => getDB().collection("payments");
const contactCol = () => getDB().collection("contact");

export function findDoctorsForAdmin(filter = {}) {
  return doctorsCol().find(filter).sort({ createdAt: -1 }).toArray();
}

export async function countDoctorsByStatus() {
  const rows = await doctorsCol()
    .aggregate([
      { $group: { _id: { $ifNull: ["$status", "unknown"] }, count: { $sum: 1 } } },
      { $project: { _id: 0, status: "$_id", count: 1 } },
    ])
    .toArray();
  return rows.reduce(
    (acc, row) => {
      acc[row.status] = row.count;
      acc.total += row.count;
      return acc;
    },
    { total: 0, pending: 0, approved: 0, rejected: 0, suspended: 0 }
  );
}

export function findAdminDoctorById(id) {
  const objectId = toObjectId(id);
  if (!objectId) return null;
  return doctorsCol().findOne({ _id: objectId });
}

export function updateAdminDoctor(id, update) {
  const objectId = toObjectId(id);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return doctorsCol().updateOne({ _id: objectId }, { $set: update });
}

export function findUserById(id) {
  const objectId = toObjectId(id);
  const lookups = [];
  if (objectId) lookups.push({ _id: objectId });
  lookups.push({ id: String(id) });
  return usersCol().findOne({ $or: lookups });
}

export function findUserByEmail(email) {
  return usersCol().findOne({ email: String(email || "").toLowerCase() });
}

export function findUsers(filter = {}) {
  return usersCol()
    .find(filter, {
      projection: {
        password: 0,
        accessToken: 0,
        refreshToken: 0,
        idToken: 0,
      },
    })
    .sort({ createdAt: -1 })
    .toArray();
}

export function updateUserById(id, update) {
  const objectId = toObjectId(id);
  const lookup = objectId ? { _id: objectId } : { id: String(id) };
  return usersCol().updateOne(lookup, { $set: update });
}

export function insertUserRoleStubForDoctor({ userId, name, email, image, department, specialty }) {
  const now = new Date();
  return doctorsCol().insertOne({
    userId: String(userId),
    name: name || "Dr. New Specialist",
    email: String(email || "").toLowerCase(),
    image: image || "",
    department: department || "General Medicine",
    specialty: specialty || "General Physician",
    qualifications: [],
    experienceYears: 0,
    consultationFee: 50,
    bio: "",
    clinicAffiliation: "",
    clinicAddress: "",
    city: "Dhaka",
    registrationNumber: "",
    modes: ["In-Person", "Online"],
    conditions: [],
    languages: ["English", "Bangla"],
    rating: 0,
    reviewCount: 0,
    verified: false,
    featured: false,
    status: "pending",
    licenseImage: "",
    createdAt: now,
    updatedAt: now,
  });
}

export function doctorExistsForUser(userId) {
  return doctorsCol().findOne({ userId: String(userId) });
}

export function linkDoctorUser(doctorId, update) {
  const objectId = toObjectId(doctorId);
  if (!objectId) return null;
  return doctorsCol().updateOne({ _id: objectId }, { $set: update });
}

export function findAdminAppointments(filter = {}) {
  return appointmentsCol().find(filter).sort({ createdAt: -1 }).toArray();
}

export function findAdminPayments(filter = {}) {
  return paymentsCol().find(filter).sort({ createdAt: -1 }).toArray();
}

export async function getPaymentSummary() {
  const rows = await paymentsCol()
    .aggregate([
      {
        $group: {
          _id: { $ifNull: ["$paymentStatus", "Unpaid"] },
          count: { $sum: 1 },
          amount: { $sum: { $ifNull: ["$amountPaid", 0] } },
        },
      },
      { $project: { _id: 0, status: "$_id", count: 1, amount: { $round: ["$amount", 2] } } },
    ])
    .toArray();
  return rows.reduce(
    (acc, row) => {
      acc.totalRecords += row.count;
      if (row.status === "Paid") {
        acc.paidCount += row.count;
        acc.paidAmount += row.amount;
      } else if (row.status === "Unpaid") {
        acc.unpaidCount += row.count;
        acc.unpaidAmount += row.amount;
      } else {
        acc.otherCount += row.count;
      }
      return acc;
    },
    { totalRecords: 0, paidCount: 0, paidAmount: 0, unpaidCount: 0, unpaidAmount: 0, otherCount: 0 }
  );
}

export function findContactTickets(filter = {}) {
  return contactCol().find(filter).sort({ createdAt: -1 }).toArray();
}

export function updateContactTicket(id, update) {
  const objectId = toObjectId(id);
  if (!objectId) return { matchedCount: 0, modifiedCount: 0 };
  return contactCol().updateOne({ _id: objectId }, { $set: update });
}
