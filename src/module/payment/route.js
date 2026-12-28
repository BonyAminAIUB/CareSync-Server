import { Router } from "express";
import {
  cancelPayment,
  createCheckoutSession,
  failPayment,
  getMyPayments,
  verifySession,
} from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";

const router = Router();

router.use(verifyToken);

router.post("/create-checkout-session", createCheckoutSession);
router.post("/verify-session", verifySession);
router.post("/cancel", cancelPayment);
router.post("/fail", failPayment);
router.get("/my", getMyPayments);

export default router;
