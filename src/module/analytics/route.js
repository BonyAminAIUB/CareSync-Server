import { Router } from "express";
import { getOperatorAnalytics } from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyOperatorOrAdmin } from "../../middleware/verifyRole.js";

const router = Router();

router.get("/operator", verifyToken, verifyOperatorOrAdmin, getOperatorAnalytics);

export default router;
