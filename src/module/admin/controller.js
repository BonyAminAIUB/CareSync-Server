import {
  countDoctorsByStatus,
  doctorExistsForUser,
  findAdminAppointments,
  findAdminDoctorById,
  findAdminPayments,
  findContactTickets,
  findDoctorsForAdmin,
  findUserById,
  findUserByEmail,
  findUsers,
  getPaymentSummary,
  insertUserRoleStubForDoctor,
  linkDoctorUser,
  updateAdminDoctor,
  updateContactTicket,
  updateUserById,
} from "./model.js";
import { aggregateAdminAnalytics } from "../analytics/model.js";
import {
  deleteDepartmentById,
  findAllDepartments,
  findDepartmentByIdOrSlug,
  findDepartmentByName,
  findDepartmentBySlug,
  insertDepartment,
  updateDepartmentById,
} from "../department/model.js";
import { escapeRegex, serializeDoc, toObjectId } from "../../utils/helpers.js";

function isLinkedToDoctor(doctor, user) {
  if (!user) return false;
  if (doctor.userId && String(doctor.userId) === String(user._id)) return true;
  if (doctor.email && user.email && doctor.email.toLowerCase() === user.email.toLowerCase()) return true;
  return false;
}

async function syncLinkedUserStatus(doctor, status) {
  if (!doctor) return;
  let user = null;
  if (doctor.userId) {
    const objectId = toObjectId(doctor.userId);
    user = objectId
      ? await (await import("../../config/db.js")).getDB().collection("user").findOne({ _id: objectId })
      : null;
  }
  if (!user && doctor.email) user = await findUserByEmail(doctor.email);
  if (user) {
    await updateUserById(user._id, { status, updatedAt: new Date() });
  }
}

/* ------------------------------ Doctors ------------------------------ */

export async function listAdminDoctors(req, res, next) {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && ["pending", "approved", "rejected", "suspended"].includes(String(status))) {
      filter.status = String(status);
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [
        { name: regex },
        { email: regex },
        { specialty: regex },
        { department: regex },
        { registrationNumber: regex },
        { city: regex },
      ];
    }
    const [doctors, counts] = await Promise.all([
      findDoctorsForAdmin(filter),
      countDoctorsByStatus(),
    ]);
    res.json({ success: true, doctors: doctors.map(serializeDoc), counts });
  } catch (error) {
    next(error);
  }
}

export async function approveDoctor(req, res, next) {
  try {
    const doctor = await findAdminDoctorById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor application not found." });
    if (!doctor.registrationNumber) {
      return res.status(400).json({
        success: false,
        message: "This application is missing a medical registration number and cannot be approved yet.",
      });
    }
    const now = new Date();
    await updateAdminDoctor(doctor._id, {
      verified: true,
      status: "approved",
      rejectionReason: "",
      approvedAt: now,
      suspendedAt: null,
      updatedAt: now,
    });
    await syncLinkedUserStatus(doctor, "active");
    const updated = await findAdminDoctorById(doctor._id);
    res.json({ success: true, message: "Doctor approved and verified.", doctor: serializeDoc(updated) });
  } catch (error) {
    next(error);
  }
}

export async function rejectDoctor(req, res, next) {
  try {
    const doctor = await findAdminDoctorById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor application not found." });
    const now = new Date();
    const reason = String(req.body?.reason || "Application did not meet CareSync verification standards.").slice(0, 500);
    await updateAdminDoctor(doctor._id, {
      verified: false,
      status: "rejected",
      rejectionReason: reason,
      updatedAt: now,
    });
    const updated = await findAdminDoctorById(doctor._id);
    res.json({ success: true, message: "Doctor application rejected.", doctor: serializeDoc(updated) });
  } catch (error) {
    next(error);
  }
}

export async function toggleDoctorVerified(req, res, next) {
  try {
    const doctor = await findAdminDoctorById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor not found." });
    const nextVerified = !doctor.verified;
    const now = new Date();
    await updateAdminDoctor(doctor._id, {
      verified: nextVerified,
      status: doctor.status === "suspended" ? "suspended" : nextVerified ? "approved" : doctor.status || "approved",
      updatedAt: now,
    });
    const updated = await findAdminDoctorById(doctor._id);
    res.json({
      success: true,
      message: nextVerified ? "Verification badge granted." : "Verification badge removed.",
      doctor: serializeDoc(updated),
    });
  } catch (error) {
    next(error);
  }
}

export async function suspendDoctor(req, res, next) {
  try {
    const doctor = await findAdminDoctorById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor not found." });
    const now = new Date();
    await updateAdminDoctor(doctor._id, { status: "suspended", suspendedAt: now, updatedAt: now });
    await syncLinkedUserStatus(doctor, "suspended");
    const updated = await findAdminDoctorById(doctor._id);
    res.json({
      success: true,
      message: "Doctor suspended. Their listings are hidden and booking is disabled.",
      doctor: serializeDoc(updated),
    });
  } catch (error) {
    next(error);
  }
}

export async function reactivateDoctor(req, res, next) {
  try {
    const doctor = await findAdminDoctorById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor not found." });
    const now = new Date();
    await updateAdminDoctor(doctor._id, {
      status: "approved",
      verified: true,
      suspendedAt: null,
      updatedAt: now,
    });
    await syncLinkedUserStatus(doctor, "active");
    const updated = await findAdminDoctorById(doctor._id);
    res.json({ success: true, message: "Doctor reactivated and visible to patients again.", doctor: serializeDoc(updated) });
  } catch (error) {
    next(error);
  }
}

/* ------------------------------- Users ------------------------------- */

export async function listAdminUsers(req, res, next) {
  try {
    const { role, search } = req.query;
    const filter = {};
    if (role && ["patient", "operator", "admin"].includes(String(role))) {
      filter.role = String(role);
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }
    const users = await findUsers(filter);
    res.json({ success: true, users: users.map(serializeDoc) });
  } catch (error) {
    next(error);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const role = String(req.body?.role || "");
    if (!["patient", "operator", "admin"].includes(role)) {
      return res.status(400).json({ success: false, message: "Role must be patient, operator, or admin." });
    }
    const user = await findUserById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    if (String(user._id) === req.user.id && role !== "admin") {
      return res.status(400).json({ success: false, message: "You cannot remove your own admin privileges." });
    }
    await updateUserById(user._id, { role, updatedAt: new Date() });
    if (role === "operator") {
      const existing = await doctorExistsForUser(user._id);
      if (!existing) {
        await insertUserRoleStubForDoctor({
          userId: String(user._id),
          name: user.name,
          email: user.email,
          image: user.image,
        });
      }
    }
    const updated = await findUserById(user._id);
    res.json({ success: true, message: `User role updated to ${role}.`, user: serializeDoc(updated) });
  } catch (error) {
    next(error);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const status = String(req.body?.status || "");
    if (!["active", "suspended"].includes(status)) {
      return res.status(400).json({ success: false, message: "Status must be active or suspended." });
    }
    const user = await findUserById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    if (String(user._id) === req.user.id) {
      return res.status(400).json({ success: false, message: "You cannot suspend your own account." });
    }
    await updateUserById(user._id, { status, updatedAt: new Date() });
    const updated = await findUserById(user._id);
    res.json({ success: true, message: `Account ${status === "suspended" ? "suspended" : "reactivated"}.`, user: serializeDoc(updated) });
  } catch (error) {
    next(error);
  }
}

export function isDoctorLinked(doctor, user) {
  return isLinkedToDoctor(doctor, user);
}

/* ---------------------------- Appointments --------------------------- */

export async function listAdminAppointments(req, res, next) {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && ["Pending", "Confirmed", "In-Progress", "Completed", "Cancelled"].includes(String(status))) {
      filter.status = String(status);
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [
        { bookingRef: regex },
        { patientName: regex },
        { patientEmail: regex },
        { doctorName: regex },
        { department: regex },
      ];
    }
    const appointments = await findAdminAppointments(filter);
    res.json({ success: true, appointments: appointments.map(serializeDoc) });
  } catch (error) {
    next(error);
  }
}

/* ----------------------------- Payments ------------------------------ */

export async function listAdminTransactions(req, res, next) {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && ["Paid", "Unpaid", "Cancelled", "Failed"].includes(String(status))) {
      filter.paymentStatus = String(status);
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [
        { bookingRef: regex },
        { transactionId: regex },
        { customerEmail: regex },
        { patientEmail: regex },
        { stripeSessionId: regex },
        { doctorName: regex },
      ];
    }
    const [payments, summary] = await Promise.all([
      findAdminPayments(filter),
      getPaymentSummary(),
    ]);
    res.json({ success: true, payments: payments.map(serializeDoc), summary });
  } catch (error) {
    next(error);
  }
}

export async function getAdminAnalytics(req, res, next) {
  try {
    const analytics = await aggregateAdminAnalytics();
    res.json({ success: true, analytics });
  } catch (error) {
    next(error);
  }
}

/* ---------------------------- Departments ---------------------------- */

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function listAdminDepartments(req, res, next) {
  try {
    const departments = await findAllDepartments();
    res.json({ success: true, departments: departments.map(serializeDoc) });
  } catch (error) {
    next(error);
  }
}

export async function createAdminDepartment(req, res, next) {
  try {
    const name = String(req.body?.name || "").trim();
    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ success: false, message: "Department name must be between 2 and 60 characters." });
    }
    const duplicate = await findDepartmentByName(name);
    if (duplicate) {
      return res.status(409).json({ success: false, message: "A department with this name already exists." });
    }
    const slug = slugify(req.body?.slug || name);
    if (!slug) return res.status(400).json({ success: false, message: "A valid department slug is required." });
    const slugExists = await findDepartmentBySlug(slug);
    if (slugExists) {
      return res.status(409).json({ success: false, message: "A department with this slug already exists." });
    }
    const doc = {
      name,
      slug,
      description: String(req.body?.description || "").trim().slice(0, 600),
      icon: String(req.body?.icon || "Stethoscope").trim().slice(0, 50),
      image: String(req.body?.image || "").trim(),
      order: Number(req.body?.order) || 99,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await insertDepartment(doc);
    res.status(201).json({
      success: true,
      message: "Department created.",
      department: serializeDoc({ ...doc, _id: result.insertedId }),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminDepartment(req, res, next) {
  try {
    const existing = await findDepartmentByIdOrSlug(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Department not found." });
    const update = { updatedAt: new Date() };
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (name.length < 2) return res.status(400).json({ success: false, message: "Department name is too short." });
      const duplicate = await findDepartmentByName(name);
      if (duplicate && String(duplicate._id) !== String(existing._id)) {
        return res.status(409).json({ success: false, message: "Another department already uses this name." });
      }
      update.name = name;
    }
    if (req.body?.description !== undefined) update.description = String(req.body.description).trim().slice(0, 600);
    if (req.body?.icon !== undefined) update.icon = String(req.body.icon).trim().slice(0, 50);
    if (req.body?.image !== undefined) update.image = String(req.body.image).trim();
    if (req.body?.order !== undefined) update.order = Number(req.body.order) || 0;
    if (req.body?.slug !== undefined) {
      const slug = slugify(req.body.slug);
      if (slug) update.slug = slug;
    }
    await updateDepartmentById(existing._id, update);
    const updated = await findDepartmentByIdOrSlug(String(existing._id));
    res.json({ success: true, message: "Department updated.", department: serializeDoc(updated) });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminDepartment(req, res, next) {
  try {
    const existing = await findDepartmentByIdOrSlug(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Department not found." });
    await deleteDepartmentById(existing._id);
    res.json({ success: true, message: "Department deleted." });
  } catch (error) {
    next(error);
  }
}

/* --------------------------- Support tickets ------------------------- */

export async function listAdminContactTickets(req, res, next) {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && ["open", "in_progress", "resolved"].includes(String(status))) {
      filter.status = String(status);
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [{ name: regex }, { email: regex }, { subject: regex }, { message: regex }];
    }
    const tickets = await findContactTickets(filter);
    res.json({ success: true, tickets: tickets.map(serializeDoc) });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminContactTicket(req, res, next) {
  try {
    const status = String(req.body?.status || "");
    if (!["open", "in_progress", "resolved"].includes(status)) {
      return res.status(400).json({ success: false, message: "Status must be open, in_progress, or resolved." });
    }
    const now = new Date();
    const update = {
      status,
      updatedAt: now,
      resolvedAt: status === "resolved" ? now : null,
    };
    if (req.body?.adminNote !== undefined) {
      update.adminNote = String(req.body.adminNote || "").slice(0, 1000);
    }
    const result = await updateContactTicket(req.params.id, update);
    if (!result.matchedCount) {
      return res.status(404).json({ success: false, message: "Support ticket not found." });
    }
    res.json({ success: true, message: `Ticket marked as ${status.replace("_", " ")}.` });
  } catch (error) {
    next(error);
  }
}
