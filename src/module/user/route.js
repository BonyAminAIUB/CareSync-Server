import { Router } from "express";
import {
  getMe,
  getMyBookmarks,
  removeBookmark,
  toggleBookmark,
  updateMe,
} from "./controller.js";
import { verifyToken } from "../../middleware/verifyToken.js";

const router = Router();

router.use(verifyToken);

router.get("/me", getMe);
router.patch("/me", updateMe);
router.get("/bookmarks", getMyBookmarks);
router.post("/bookmarks/:doctorId", toggleBookmark);
router.delete("/bookmarks/:doctorId", removeBookmark);

export default router;
