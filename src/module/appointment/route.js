import { Router } from "express";
import {
  cancelAppointment,
  createAppointment,
  getAppointmentDetail,
  listAppointments,
  markAttendance,
  updateAppointmentStatus,
  updateConsultation,
} from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyPatient } from "../../middleware/verifyRole.js";

const router = Router();

router.use(verifyToken);

router.get("/", listAppointments);
router.post("/", verifyPatient, createAppointment);
router.get("/:id", getAppointmentDetail);
router.patch("/:id/cancel", cancelAppointment);
router.patch("/:id/attendance", markAttendance);
router.patch("/:id/status", updateAppointmentStatus);
router.patch("/:id/consultation", updateConsultation);

export default router;
