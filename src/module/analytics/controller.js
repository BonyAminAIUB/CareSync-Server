import { aggregateOperatorAnalytics } from "./model.js";
import { findDoctorById, findDoctorByUserId } from "../doctor/model.js";
import { toObjectId } from "../../utils/helpers.js";

export async function getOperatorAnalytics(req, res, next) {
  try {
    let doctor = null;

    if (req.user.role === "operator") {
      doctor = await findDoctorByUserId(req.user.id);
    } else if (req.user.role === "admin") {
      if (req.query.doctorId) {
        doctor = await findDoctorById(String(req.query.doctorId));
      } else {
        doctor = await findDoctorByUserId(req.user.id);
      }
    }

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No specialist profile is linked to this account. Admin accounts can pass ?doctorId=<id> to inspect a doctor.",
      });
    }

    const analytics = await aggregateOperatorAnalytics(doctor._id);
    res.json({
      success: true,
      doctor: {
        id: String(doctor._id),
        name: doctor.name,
        department: doctor.department,
        specialty: doctor.specialty,
        rating: doctor.rating,
        reviewCount: doctor.reviewCount,
        verified: doctor.verified,
        status: doctor.status,
      },
      analytics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminAnalytics(req, res, next) {
  try {
    const { aggregateAdminAnalytics } = await import("./model.js");
    const analytics = await aggregateAdminAnalytics();
    res.json({ success: true, analytics });
  } catch (error) {
    next(error);
  }
}

export function unusedToObjectIdGuard(value) {
  return toObjectId(value);
}
