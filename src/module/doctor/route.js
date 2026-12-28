import { Router } from "express";
import {
  createDoctorReview,
  getDoctorDetail,
  getDoctorReviews,
  getFeaturedDoctors,
  getMyDoctorProfile,
  listDoctors,
  updateMyDoctorProfile,
} from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyOperator, verifyPatient } from "../../middleware/verifyRole.js";

const router = Router();

router.get("/", listDoctors);
router.get("/featured", getFeaturedDoctors);
router.get("/me", verifyToken, verifyOperator, getMyDoctorProfile);
router.put("/me", verifyToken, verifyOperator, updateMyDoctorProfile);
router.get("/:id/reviews", getDoctorReviews);
router.post("/:id/reviews", verifyToken, verifyPatient, createDoctorReview);
router.get("/:id", getDoctorDetail);

export default router;
