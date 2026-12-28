import { Router } from "express";
import { getDepartmentDetail, getDepartments } from "./controller.js";

const router = Router();

router.get("/", getDepartments);
router.get("/:idOrSlug", getDepartmentDetail);

export default router;
