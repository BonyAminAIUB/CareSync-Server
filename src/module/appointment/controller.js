import {
  findActiveBookingForSlot,
  findAppointmentById,
  findAppointments,
  findBlockingPendingHold,
  findReusablePendingBooking,
  insertAppointment,
  updateAppointmentById,
} from "./model.js";
import { findSlotById, releaseSlot } from "../slot/model.js";
import { findDoctorById, findDoctorByUserId } from "../doctor/model.js";
import {
  generateBookingRef,
  isPastSlot,
  serializeDoc,
  todayDateString,
} from "../../utils/helpers.js";

function isDoctorPublic(doctor) {
  return Boolean(doctor && doctor.verified && ["approved", "active"].includes(doctor.status));
}

export async function createAppointment(req, res, next) {
  try {
    const slotId = String(req.body?.slotId || "").trim();
    if (!slotId) {
      return res.status(400).json({ success: false, message: "slotId is required." });
    }
    const slot = await findSlotById(slotId);
    if (!slot) return res.status(404).json({ success: false, message: "Selected slot was not found." });
    if (slot.isBooked) {
      return res.status(409).json({ success: false, message: "This slot has already been booked. Please choose another." });
    }
    if (slot.date < todayDateString() || isPastSlot(slot.date, slot.startTime)) {
      return res.status(400).json({ success: false, message: "This slot is in the past." });
    }
    const doctor = await findDoctorById(slot.doctorId);
    if (!isDoctorPublic(doctor)) {
      return res.status(409).json({ success: false, message: "This specialist is currently unavailable for booking." });
    }
    const active = await findActiveBookingForSlot(slot._id);
    if (active) {
      return res.status(409).json({ success: false, message: "This slot is already reserved. Please pick another time." });
    }
    const hold = await findBlockingPendingHold(slot._id, req.user.id);
    if (hold) {
      return res.status(409).json({
        success: false,
        message: "Another patient is currently completing payment for this slot. Please try again in a few minutes or choose another slot.",
      });
    }

    const now = new Date();
    let existing = await findReusablePendingBooking(slot._id, req.user.id);
    const wasExisting = Boolean(existing);
    const symptoms = String(req.body?.symptoms || "").trim().slice(0, 1000);
    const notes = String(req.body?.notes || "").trim().slice(0, 1000);

    const appointmentFields = {
      patientId: req.user.id,
      patientName: req.user.name || "CareSync Patient",
      patientEmail: req.user.email,
      patientPhone: req.user.phone || "",
      doctorId: String(doctor._id),
      doctorName: doctor.name,
      doctorRegistrationNumber: doctor.registrationNumber || "",
      department: doctor.department || "General Medicine",
      clinicAffiliation: doctor.clinicAffiliation || slot.clinicAffiliation || "",
      slotId: String(slot._id),
      slotDate: slot.date,
      slotTime: `${slot.startTime}-${slot.endTime}`,
      startTime: slot.startTime,
      endTime: slot.endTime,
      consultationMode: slot.mode,
      consultationFee: Number(slot.consultationFee),
      amount: Number(slot.consultationFee),
      symptoms,
      notes,
      updatedAt: now,
    };

    let bookingId;
    if (existing) {
      await updateAppointmentById(existing._id, appointmentFields);
      existing = { ...existing, ...appointmentFields };
      bookingId = String(existing._id);
    } else {
      const doc = {
        bookingRef: generateBookingRef(),
        status: "Pending",
        paymentStatus: "Unpaid",
        stripeSessionId: null,
        transactionId: null,
        paidAt: null,
        attended: null,
        prescription: null,
        consultationNotes: "",
        diagnosis: "",
        createdAt: now,
        ...appointmentFields,
      };
      const result = await insertAppointment(doc);
      bookingId = String(result.insertedId);
      existing = { ...doc, _id: result.insertedId };
    }

    res.status(wasExisting ? 200 : 201).json({
      success: true,
      message: "Appointment reserved. Complete payment from your dashboard to confirm it.",
      appointment: serializeDoc(existing),
    });
  } catch (error) {
    next(error);
  }
}

export async function listAppointments(req, res, next) {
  try {
    const { status } = req.query;
    const filter = {};
    if (req.user.role === "patient") {
      filter.patientId = req.user.id;
    } else if (req.user.role === "operator") {
      const doctor = await findDoctorByUserId(req.user.id);
      if (!doctor) return res.json({ success: true, appointments: [] });
      filter.doctorId = String(doctor._id);
    } else if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized to view appointments." });
    }
    if (status && ["Pending", "Confirmed", "In-Progress", "Completed", "Cancelled"].includes(String(status))) {
      filter.status = String(status);
    }
    const appointments = await findAppointments(filter);
    res.json({ success: true, appointments: appointments.map(serializeDoc) });
  } catch (error) {
    next(error);
  }
}

export async function getAppointmentDetail(req, res, next) {
  try {
    const appointment = await findAppointmentById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: "Appointment not found." });
    }
    if (req.user.role === "patient" && appointment.patientId !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only view your own appointments." });
    }
    if (req.user.role === "operator") {
      const doctor = await findDoctorByUserId(req.user.id);
      if (!doctor || appointment.doctorId !== String(doctor._id)) {
        return res.status(403).json({ success: false, message: "You can only view appointments assigned to you." });
      }
    }
    res.json({ success: true, appointment: serializeDoc(appointment) });
  } catch (error) {
    next(error);
  }
}

export async function cancelAppointment(req, res, next) {
  try {
    const appointment = await findAppointmentById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: "Appointment not found." });
    }
    const isOwner = appointment.patientId === req.user.id;
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "You can only cancel your own appointments." });
    }
    if (appointment.paymentStatus === "Paid") {
      return res.status(409).json({
        success: false,
        message: "Paid appointments cannot be cancelled online. Please contact CareSync support.",
      });
    }
    if (appointment.status !== "Pending") {
      return res.status(409).json({
        success: false,
        message: `Only Pending appointments can be cancelled. This booking is ${appointment.status}.`,
      });
    }
    const now = new Date();
    await updateAppointmentById(appointment._id, {
      status: "Cancelled",
      cancelledAt: now,
      cancelledBy: req.user.role,
      updatedAt: now,
    });
    await releaseSlot(appointment.slotId, appointment._id);
    const updated = await findAppointmentById(appointment._id);
    res.json({ success: true, message: "Appointment cancelled.", appointment: serializeDoc(updated) });
  } catch (error) {
    next(error);
  }
}

async function resolveOperatorAppointment(req, res) {
  const appointment = await findAppointmentById(req.params.id);
  if (!appointment) {
    res.status(404).json({ success: false, message: "Appointment not found." });
    return null;
  }
  if (req.user.role === "operator") {
    const doctor = await findDoctorByUserId(req.user.id);
    if (!doctor || appointment.doctorId !== String(doctor._id)) {
      res.status(403).json({ success: false, message: "You can only manage your own patients' appointments." });
      return null;
    }
  } else if (req.user.role !== "admin") {
    res.status(403).json({ success: false, message: "Only specialists or admins can perform this action." });
    return null;
  }
  return appointment;
}

export async function markAttendance(req, res, next) {
  try {
    const appointment = await resolveOperatorAppointment(req, res);
    if (!appointment) return;
    if (req.body?.attended === undefined || typeof req.body.attended !== "boolean") {
      return res.status(400).json({ success: false, message: "attended must be true or false." });
    }
    const now = new Date();
    await updateAppointmentById(appointment._id, {
      attended: req.body.attended,
      attendanceMarkedAt: now,
      updatedAt: now,
    });
    const updated = await findAppointmentById(appointment._id);
    res.json({
      success: true,
      message: req.body.attended ? "Patient marked as attended." : "Patient marked as no-show.",
      appointment: serializeDoc(updated),
    });
  } catch (error) {
    next(error);
  }
}

const ALLOWED_TRANSITIONS = {
  Pending: ["In-Progress"],
  Confirmed: ["In-Progress"],
  "In-Progress": ["Completed"],
};

export async function updateAppointmentStatus(req, res, next) {
  try {
    const appointment = await resolveOperatorAppointment(req, res);
    if (!appointment) return;
    const nextStatus = String(req.body?.status || "");
    const allowed = ALLOWED_TRANSITIONS[appointment.status] || [];
    if (!allowed.includes(nextStatus)) {
      return res.status(409).json({
        success: false,
        message: `Invalid status transition from ${appointment.status} to ${nextStatus || "unknown"}.`,
      });
    }
    if (nextStatus === "In-Progress" && appointment.paymentStatus !== "Paid") {
      return res.status(409).json({
        success: false,
        message: "This consultation is unpaid. Payment must be completed before starting the consultation.",
      });
    }
    const now = new Date();
    const update = { status: nextStatus, updatedAt: now };
    if (nextStatus === "In-Progress") update.startedAt = now;
    if (nextStatus === "Completed") update.completedAt = now;
    await updateAppointmentById(appointment._id, update);
    const updated = await findAppointmentById(appointment._id);
    res.json({
      success: true,
      message:
        nextStatus === "Completed"
          ? "Consultation marked as completed."
          : "Consultation moved to In-Progress.",
      appointment: serializeDoc(updated),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateConsultation(req, res, next) {
  try {
    const appointment = await resolveOperatorAppointment(req, res);
    if (!appointment) return;
    const { prescription, consultationNotes, diagnosis, followUpDate } = req.body || {};
    const now = new Date();
    const update = { updatedAt: now };

    if (consultationNotes !== undefined) {
      update.consultationNotes = String(consultationNotes || "").slice(0, 5000);
    }
    if (diagnosis !== undefined) {
      update.diagnosis = String(diagnosis || "").slice(0, 500);
    }
    if (followUpDate !== undefined) {
      update.followUpDate = String(followUpDate || "").slice(0, 40);
    }
    if (prescription !== undefined) {
      if (prescription === null) {
        update.prescription = null;
      } else {
        const meds = Array.isArray(prescription.medications) ? prescription.medications : [];
        const cleanedMeds = meds
          .map((med) => ({
            name: String(med?.name || "").trim().slice(0, 120),
            dosage: String(med?.dosage || "").trim().slice(0, 120),
            frequency: String(med?.frequency || "").trim().slice(0, 120),
            duration: String(med?.duration || "").trim().slice(0, 120),
            instructions: String(med?.instructions || "").trim().slice(0, 300),
          }))
          .filter((med) => med.name);
        update.prescription = {
          medications: cleanedMeds,
          advice: String(prescription.advice || "").trim().slice(0, 2000),
          followUpDate: String(prescription.followUpDate || followUpDate || "").slice(0, 40),
          issuedAt: now,
          issuedBy: appointment.doctorName,
          doctorRegistrationNumber: appointment.doctorRegistrationNumber || "",
        };
      }
    }
    await updateAppointmentById(appointment._id, update);
    const updated = await findAppointmentById(appointment._id);
    res.json({
      success: true,
      message: "Consultation notes and prescription saved.",
      appointment: serializeDoc(updated),
    });
  } catch (error) {
    next(error);
  }
}
