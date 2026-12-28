import { Router } from "express";
import { chatWithAssistant } from "./controller.js";

const router = Router();

router.post("/chat", chatWithAssistant);

export default router;
