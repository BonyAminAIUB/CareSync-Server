import { Router } from "express";
import {
  createSlot,
  deleteSlot,
  getAvailableSlots,
  getMySlots,
  updateSlot,
} from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyOperator } from "../../middleware/verifyRole.js";

const router = Router();

router.get("/", getAvailableSlots);
router.get("/mine", verifyToken, verifyOperator, getMySlots);
router.post("/", verifyToken, verifyOperator, createSlot);
router.put("/:id", verifyToken, verifyOperator, updateSlot);
router.delete("/:id", verifyToken, verifyOperator, deleteSlot);

export default router;
