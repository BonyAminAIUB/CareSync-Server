import {
  PUBLIC_DOCTOR_MATCH,
  countDoctors,
  findDoctorById,
  findDoctorByUserId,
  findDoctors,
  findReviewByPatient,
  getReviewsByDoctorId,
  insertDoctor,
  recomputeDoctorRating,
  updateDoctorById,
  upsertReview,
} from "./model.js";
import { findDepartmentByName } from "../department/model.js";
import { escapeRegex, serializeDoc } from "../../utils/helpers.js";

const SORT_MAP = {
  rating: { rating: -1, reviewCount: -1 },
  fee_asc: { consultationFee: 1 },
  fee_desc: { consultationFee: -1 },
  newest: { createdAt: -1 },
  experience: { experienceYears: -1 },
};

const EDITABLE_FIELDS = [
  "department",
  "specialty",
  "qualifications",
  "experienceYears",
  "consultationFee",
  "bio",
  "clinicAffiliation",
  "clinicAddress",
  "city",
  "registrationNumber",
  "licenseImage",
  "modes",
  "conditions",
  "languages",
  "image",
];

export async function listDoctors(req, res, next) {
  try {
    const {
      search,
      department,
      minFee,
      maxFee,
      location,
      mode,
      featured,
      sort,
      page: pageRaw,
      limit: limitRaw,
    } = req.query;

    const page = Math.max(1, parseInt(String(pageRaw || "1"), 10) || 1);
    const parsedLimit = parseInt(String(limitRaw || "9"), 10) || 9;
    const limit = Math.min(50, Math.max(1, parsedLimit));

    const filter = { ...PUBLIC_DOCTOR_MATCH };

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [
        { name: regex },
        { specialty: regex },
        { conditions: regex },
        { bio: regex },
        { clinicAffiliation: regex },
        { department: regex },
        { city: regex },
      ];
    }
    if (department && String(department).trim()) {
      filter.department = new RegExp(`^${escapeRegex(String(department).trim())}$`, "i");
    }
    const minFeeNum = Number(minFee);
    const maxFeeNum = Number(maxFee);
    if (minFee !== undefined && minFee !== "" && Number.isFinite(minFeeNum)) {
      filter.consultationFee = { ...(filter.consultationFee || {}), $gte: minFeeNum };
    }
    if (maxFee !== undefined && maxFee !== "" && Number.isFinite(maxFeeNum)) {
      filter.consultationFee = { ...(filter.consultationFee || {}), $lte: maxFeeNum };
    }
    if (location && String(location).trim()) {
      filter.city = new RegExp(`^${escapeRegex(String(location).trim())}$`, "i");
    }
    if (mode && ["In-Person", "Online"].includes(String(mode))) {
      filter.modes = String(mode);
    }
    if (featured === "true" || featured === true) {
      filter.featured = true;
    }

    const sortKey = SORT_MAP[String(sort || "rating")] ? String(sort || "rating") : "rating";
    const sortSpec = SORT_MAP[sortKey];

    const [docs, total] = await Promise.all([
      findDoctors({ filter, sort: sortSpec, skip: (page - 1) * limit, limit }),
      countDoctors(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    res.json({
      success: true,
      doctors: docs.map(serializeDoc),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      filters: { sort: sortKey },
    });
  } catch (error) {
    next(error);
  }
}

export async function getFeaturedDoctors(req, res, next) {
  try {
    const docs = await findDoctors({
      filter: { ...PUBLIC_DOCTOR_MATCH, featured: true },
      sort: { rating: -1, reviewCount: -1 },
      skip: 0,
      limit: 6,
    });
    res.json({ success: true, doctors: docs.map(serializeDoc) });
  } catch (error) {
    next(error);
  }
}

export async function getDoctorDetail(req, res, next) {
  try {
    const doctor = await findDoctorById(req.params.id);
    if (!doctor || !doctor.verified || !["approved", "active"].includes(doctor.status)) {
      return res.status(404).json({ success: false, message: "Specialist not found." });
    }
    res.json({ success: true, doctor: serializeDoc(doctor) });
  } catch (error) {
    next(error);
  }
}

export async function getDoctorReviews(req, res, next) {
  try {
    const doctor = await findDoctorById(req.params.id);
    if (!doctor || !doctor.verified) {
      return res.status(404).json({ success: false, message: "Specialist not found." });
    }
    const reviews = await getReviewsByDoctorId(doctor._id);
    res.json({
      success: true,
      reviews: reviews.map(serializeDoc),
      averageRating: doctor.rating || 0,
      reviewCount: reviews.length,
    });
  } catch (error) {
    next(error);
  }
}

export async function createDoctorReview(req, res, next) {
  try {
    const doctor = await findDoctorById(req.params.id);
    if (!doctor || !doctor.verified) {
      return res.status(404).json({ success: false, message: "Specialist not found." });
    }
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || "").trim();
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5." });
    }
    if (comment.length < 5) {
      return res.status(400).json({ success: false, message: "Please write at least a few words in your review." });
    }

    const existing = await findReviewByPatient(doctor._id, req.user.id);
    const review = await upsertReview({
      doctorId: doctor._id,
      patientId: req.user.id,
      patientName: req.user.name || "CareSync Patient",
      patientImage: req.user.image || "",
      rating: Math.round(rating),
      comment: comment.slice(0, 1200),
    });
    const stats = await recomputeDoctorRating(doctor._id);
    res.status(existing ? 200 : 201).json({
      success: true,
      message: existing ? "Your review has been updated." : "Thank you for sharing your experience.",
      review: serializeDoc(review),
      doctorStats: { rating: stats.averageRating, reviewCount: stats.reviewCount },
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyDoctorProfile(req, res, next) {
  try {
    let doctor = await findDoctorByUserId(req.user.id);
    if (!doctor) {
      const now = new Date();
      const stub = {
        userId: req.user.id,
        name: req.user.name || "Dr. New Specialist",
        email: req.user.email,
        image: req.user.image || "",
        department: "General Medicine",
        specialty: "General Physician",
        qualifications: [],
        experienceYears: 0,
        consultationFee: 50,
        bio: "",
        clinicAffiliation: "",
        clinicAddress: "",
        city: "Dhaka",
        registrationNumber: "",
        modes: ["In-Person", "Online"],
        conditions: [],
        languages: ["English", "Bangla"],
        rating: 0,
        reviewCount: 0,
        verified: false,
        featured: false,
        status: "pending",
        licenseImage: "",
        createdAt: now,
        updatedAt: now,
      };
      const result = await insertDoctor(stub);
      doctor = { ...stub, _id: result.insertedId };
    }
    res.json({ success: true, doctor: serializeDoc(doctor) });
  } catch (error) {
    next(error);
  }
}

export async function updateMyDoctorProfile(req, res, next) {
  try {
    const body = req.body || {};
    let doctor = await findDoctorByUserId(req.user.id);
    const now = new Date();
    const update = {};

    for (const field of EDITABLE_FIELDS) {
      if (body[field] === undefined) continue;
      if (field === "experienceYears" || field === "consultationFee") {
        const num = Number(body[field]);
        if (!Number.isFinite(num) || num < 0) {
          return res.status(400).json({ success: false, message: `${field} must be a valid positive number.` });
        }
        update[field] = field === "consultationFee" ? Math.round(num * 100) / 100 : Math.round(num);
        continue;
      }
      if (field === "modes") {
        if (!Array.isArray(body.modes) || body.modes.length === 0) {
          return res.status(400).json({ success: false, message: "Select at least one consultation mode." });
        }
        const clean = body.modes.filter((m) => ["In-Person", "Online"].includes(m));
        if (!clean.length) {
          return res.status(400).json({ success: false, message: "Consultation modes must be In-Person or Online." });
        }
        update.modes = clean;
        continue;
      }
      if (field === "conditions" || field === "languages" || field === "qualifications") {
        update[field] = Array.isArray(body[field])
          ? body[field].map((v) => String(v).trim()).filter(Boolean).slice(0, 20)
          : [];
        continue;
      }
      update[field] = typeof body[field] === "string" ? body[field].trim().slice(0, 500) : body[field];
    }

    if (update.department) {
      const department = await findDepartmentByName(update.department);
      if (!department) {
        return res.status(400).json({ success: false, message: "Please choose a valid department." });
      }
      update.department = department.name;
    }
    if (update.consultationFee !== undefined) {
      if (update.consultationFee < 1 || update.consultationFee > 1000) {
        return res.status(400).json({ success: false, message: "Consultation fee must be between $1 and $1,000." });
      }
    }
    if (update.name === undefined) {
      update.name = req.user.name || doctor?.name || "Dr. CareSync Specialist";
    }
    update.updatedAt = now;

    if (!doctor) {
      const doc = {
        userId: req.user.id,
        email: req.user.email,
        image: req.user.image || "",
        department: "General Medicine",
        specialty: "General Physician",
        qualifications: [],
        experienceYears: 0,
        consultationFee: 50,
        bio: "",
        clinicAffiliation: "",
        clinicAddress: "",
        city: "Dhaka",
        registrationNumber: "",
        modes: ["In-Person", "Online"],
        conditions: [],
        languages: ["English", "Bangla"],
        rating: 0,
        reviewCount: 0,
        verified: false,
        featured: false,
        status: "pending",
        licenseImage: "",
        createdAt: now,
        ...update,
      };
      const result = await insertDoctor(doc);
      return res.status(201).json({
        success: true,
        message: "Profile submitted. Our verification team will review your credentials shortly.",
        doctor: serializeDoc({ ...doc, _id: result.insertedId }),
      });
    }

    if (doctor.status === "rejected") {
      update.status = "pending";
      update.rejectionReason = "";
    }
    await updateDoctorById(doctor._id, update);
    const updated = await findDoctorById(doctor._id);
    res.json({
      success: true,
      message:
        updated.status === "pending"
          ? "Profile saved. Admin verification is pending for your medical license."
          : "Profile updated successfully.",
      doctor: serializeDoc(updated),
    });
  } catch (error) {
    next(error);
  }
}
