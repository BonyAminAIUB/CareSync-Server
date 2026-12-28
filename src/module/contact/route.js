import { Router } from "express";
import { createContactTicket } from "./controller.js";

const router = Router();

router.post("/", createContactTicket);

export default router;
