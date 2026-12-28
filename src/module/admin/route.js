import { Router } from "express";
import {
  approveDoctor,
  createAdminDepartment,
  deleteAdminDepartment,
  getAdminAnalytics,
  listAdminAppointments,
  listAdminContactTickets,
  listAdminDepartments,
  listAdminDoctors,
  listAdminTransactions,
  listAdminUsers,
  reactivateDoctor,
  rejectDoctor,
  suspendDoctor,
  toggleDoctorVerified,
  updateAdminContactTicket,
  updateAdminDepartment,
  updateUserRole,
  updateUserStatus,
} from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyAdmin } from "../../middleware/verifyRole.js";

const router = Router();

// Strictly admin-only: verifyToken -> verifyAdmin on every route.
router.use(verifyToken, verifyAdmin);

router.get("/doctors", listAdminDoctors);
router.patch("/doctors/:id/approve", approveDoctor);
router.patch("/doctors/:id/reject", rejectDoctor);
router.patch("/doctors/:id/toggle-verified", toggleDoctorVerified);
router.patch("/doctors/:id/suspend", suspendDoctor);
router.patch("/doctors/:id/reactivate", reactivateDoctor);

router.get("/users", listAdminUsers);
router.patch("/users/:id/role", updateUserRole);
router.patch("/users/:id/status", updateUserStatus);

router.get("/appointments", listAdminAppointments);
router.get("/transactions", listAdminTransactions);
router.get("/analytics", getAdminAnalytics);

router.get("/departments", listAdminDepartments);
router.post("/departments", createAdminDepartment);
router.put("/departments/:id", updateAdminDepartment);
router.delete("/departments/:id", deleteAdminDepartment);

router.get("/contact", listAdminContactTickets);
router.patch("/contact/:id", updateAdminContactTicket);

export default router;
