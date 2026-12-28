import {
  deleteSlotById,
  findAvailableSlots,
  findOverlappingSlot,
  findSlotById,
  findSlotsByDoctorId,
  insertSlot,
  updateSlotById,
} from "./model.js";
import { findDoctorById, findDoctorByUserId } from "../doctor/model.js";
import {
  isValidDateStr,
  isValidTimeStr,
  isPastSlot,
  serializeDoc,
  todayDateString,
} from "../../utils/helpers.js";

const VALID_MODES = ["In-Person", "Online"];

function validateSlotPayload({ date, startTime, endTime, consultationFee, mode }) {
  if (!isValidDateStr(date)) return "Date must be a valid date in YYYY-MM-DD format.";
  if (!isValidTimeStr(startTime) || !isValidTimeStr(endTime)) {
    return "Start time and end time must use 24-hour HH:mm format.";
  }
  if (startTime >= endTime) return "End time must be later than start time.";
  const fee = Number(consultationFee);
  if (!Number.isFinite(fee) || fee < 1 || fee > 1000) {
    return "Consultation fee must be a valid amount between $1 and $1,000.";
  }
  if (!VALID_MODES.includes(mode)) return "Consultation mode must be In-Person or Online.";
  return null;
}

export async function getAvailableSlots(req, res, next) {
  try {
    const { doctorId, date } = req.query;
    if (!doctorId) {
      return res.status(400).json({ success: false, message: "doctorId query parameter is required." });
    }
    if (date && !isValidDateStr(String(date))) {
      return res.status(400).json({ success: false, message: "Date must be in YYYY-MM-DD format." });
    }
    const slots = await findAvailableSlots({
      doctorId,
      date: date ? String(date) : undefined,
      today: todayDateString(),
    });
    res.json({ success: true, slots: slots.map(serializeDoc) });
  } catch (error) {
    next(error);
  }
}

export async function getMySlots(req, res, next) {
  try {
    const doctor = await findDoctorByUserId(req.user.id);
    if (!doctor) {
      return res.json({ success: true, slots: [], doctor: null });
    }
    const slots = await findSlotsByDoctorId(doctor._id);
    res.json({ success: true, slots: slots.map(serializeDoc), doctor: serializeDoc(doctor) });
  } catch (error) {
    next(error);
  }
}

export async function createSlot(req, res, next) {
  try {
    const doctor = await findDoctorByUserId(req.user.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Complete your specialist profile before creating slots.",
      });
    }
    if (!doctor.verified || doctor.status !== "approved") {
      return res.status(403).json({
        success: false,
        message: "Your specialist profile must be verified and approved by an admin before you can publish slots.",
      });
    }
    const { date, startTime, endTime, consultationFee, mode } = req.body || {};
    const errorMessage = validateSlotPayload({ date, startTime, endTime, consultationFee, mode });
    if (errorMessage) {
      return res.status(400).json({ success: false, message: errorMessage });
    }
    if (isPastSlot(date, startTime)) {
      return res.status(400).json({ success: false, message: "You cannot create a slot in the past." });
    }
    const doctorId = String(doctor._id);
    const overlap = await findOverlappingSlot({ doctorId, date, startTime, endTime });
    if (overlap) {
      return res.status(409).json({
        success: false,
        message: `This time overlaps with an existing slot (${overlap.startTime}–${overlap.endTime}) on ${date}.`,
      });
    }
    const now = new Date();
    // Authoritative doctor fields are always injected from the verified session + DB record.
    const slotDoc = {
      doctorId,
      doctorName: doctor.name,
      clinicAffiliation: doctor.clinicAffiliation || "CareSync Partner Clinic",
      date,
      startTime,
      endTime,
      consultationFee: Math.round(Number(consultationFee) * 100) / 100,
      mode,
      isBooked: false,
      bookedAppointmentId: null,
      createdAt: now,
      updatedAt: now,
    };
    const result = await insertSlot(slotDoc);
    res.status(201).json({
      success: true,
      message: "Slot published successfully.",
      slot: serializeDoc({ ...slotDoc, _id: result.insertedId }),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateSlot(req, res, next) {
  try {
    const doctor = await findDoctorByUserId(req.user.id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: "Specialist profile not found." });
    }
    if (!doctor.verified || doctor.status !== "approved") {
      return res.status(403).json({ success: false, message: "Only approved specialists can modify slots." });
    }
    const slot = await findSlotById(req.params.id);
    if (!slot) {
      return res.status(404).json({ success: false, message: "Slot not found." });
    }
    if (slot.doctorId !== String(doctor._id)) {
      return res.status(403).json({ success: false, message: "You can only edit your own slots." });
    }
    if (slot.isBooked) {
      return res.status(409).json({ success: false, message: "Booked slots cannot be edited." });
    }
    const merged = {
      date: req.body?.date ?? slot.date,
      startTime: req.body?.startTime ?? slot.startTime,
      endTime: req.body?.endTime ?? slot.endTime,
      consultationFee: req.body?.consultationFee ?? slot.consultationFee,
      mode: req.body?.mode ?? slot.mode,
    };
    const errorMessage = validateSlotPayload(merged);
    if (errorMessage) {
      return res.status(400).json({ success: false, message: errorMessage });
    }
    if (isPastSlot(merged.date, merged.startTime)) {
      return res.status(400).json({ success: false, message: "Slots cannot be moved into the past." });
    }
    const overlap = await findOverlappingSlot({
      doctorId: slot.doctorId,
      date: merged.date,
      startTime: merged.startTime,
      endTime: merged.endTime,
      excludeId: slot._id,
    });
    if (overlap) {
      return res.status(409).json({
        success: false,
        message: `This time overlaps with an existing slot (${overlap.startTime}–${overlap.endTime}) on ${merged.date}.`,
      });
    }
    const update = {
      date: merged.date,
      startTime: merged.startTime,
      endTime: merged.endTime,
      consultationFee: Math.round(Number(merged.consultationFee) * 100) / 100,
      mode: merged.mode,
      // Keep authoritative doctor details in sync, never from client payload.
      doctorName: doctor.name,
      clinicAffiliation: doctor.clinicAffiliation || slot.clinicAffiliation || "CareSync Partner Clinic",
      updatedAt: new Date(),
    };
    await updateSlotById(slot._id, update);
    const updated = await findSlotById(slot._id);
    res.json({ success: true, message: "Slot updated successfully.", slot: serializeDoc(updated) });
  } catch (error) {
    next(error);
  }
}

export async function deleteSlot(req, res, next) {
  try {
    const doctor = await findDoctorByUserId(req.user.id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: "Specialist profile not found." });
    }
    const slot = await findSlotById(req.params.id);
    if (!slot) {
      return res.status(404).json({ success: false, message: "Slot not found." });
    }
    if (slot.doctorId !== String(doctor._id)) {
      return res.status(403).json({ success: false, message: "You can only delete your own slots." });
    }
    if (slot.isBooked) {
      return res.status(409).json({
        success: false,
        message: "This slot has a booked appointment and cannot be deleted.",
      });
    }
    await deleteSlotById(slot._id);
    res.json({ success: true, message: "Slot deleted successfully." });
  } catch (error) {
    next(error);
  }
}

export async function getDoctorForSlotRoute(doctorId) {
  return findDoctorById(doctorId);
}
