import {
  countVerifiedDoctorsByDepartment,
  findAllDepartments,
  findDepartmentByIdOrSlug,
  findDoctorsByDepartmentName,
} from "./model.js";
import { serializeDoc } from "../../utils/helpers.js";

export async function getDepartments(req, res, next) {
  try {
    const [departments, counts] = await Promise.all([
      findAllDepartments(),
      countVerifiedDoctorsByDepartment(),
    ]);
    const payload = departments.map((dept) => ({
      ...serializeDoc(dept),
      doctorCount: counts[dept.name] || 0,
    }));
    res.json({ success: true, departments: payload });
  } catch (error) {
    next(error);
  }
}

export async function getDepartmentDetail(req, res, next) {
  try {
    const department = await findDepartmentByIdOrSlug(req.params.idOrSlug);
    if (!department) {
      return res.status(404).json({ success: false, message: "Department not found." });
    }
    const [counts, doctors] = await Promise.all([
      countVerifiedDoctorsByDepartment(),
      findDoctorsByDepartmentName(department.name, 8),
    ]);
    res.json({
      success: true,
      department: {
        ...serializeDoc(department),
        doctorCount: counts[department.name] || 0,
      },
      doctors: doctors.map(serializeDoc),
    });
  } catch (error) {
    next(error);
  }
}
