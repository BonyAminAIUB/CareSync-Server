import {
  createBookmark,
  deleteBookmark,
  findBookmark,
  findBookmarkIds,
  findBookmarkedDoctors,
  findUserById,
  updateLinkedDoctorProfile,
  updateUserProfile,
} from "./model.js";
import { findDoctorById } from "../doctor/model.js";
import { serializeDoc } from "../../utils/helpers.js";

function publicUser(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name || "",
    email: user.email || "",
    role: user.role || "patient",
    phone: user.phone || "",
    bio: user.bio || "",
    image: user.image || "",
    status: user.status || "active",
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function getMe(req, res, next) {
  try {
    const user = await findUserById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: "Account not found." });
    const bookmarkIds = await findBookmarkIds(req.user.id);
    res.json({ success: true, user: publicUser(user), bookmarkIds });
  } catch (error) {
    next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    const body = req.body || {};
    const update = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ success: false, message: "Name must be between 2 and 80 characters." });
      }
      update.name = name;
    }
    if (body.phone !== undefined) {
      const phone = String(body.phone).trim();
      if (phone && !/^[+()\-.\s\d]{6,25}$/.test(phone)) {
        return res.status(400).json({ success: false, message: "Please enter a valid phone number." });
      }
      update.phone = phone;
    }
    if (body.bio !== undefined) {
      update.bio = String(body.bio).trim().slice(0, 600);
    }
    if (body.image !== undefined) {
      const image = String(body.image).trim();
      if (image && !/^https?:\/\/\S+$/i.test(image)) {
        return res.status(400).json({ success: false, message: "Avatar URL must start with http:// or https://." });
      }
      update.image = image;
    }
    if (!Object.keys(update).length) {
      return res.status(400).json({ success: false, message: "No profile fields were provided to update." });
    }
    await updateUserProfile(req.user.id, update);

    // Keep the linked specialist profile in sync for operators.
    if (req.user.role === "operator") {
      const doctorUpdate = {};
      if (update.name !== undefined) doctorUpdate.name = update.name;
      if (update.image !== undefined) doctorUpdate.image = update.image;
      if (Object.keys(doctorUpdate).length) {
        await updateLinkedDoctorProfile(req.user.id, doctorUpdate);
      }
    }

    const updated = await findUserById(req.user.id);
    res.json({ success: true, message: "Profile updated successfully.", user: publicUser(updated) });
  } catch (error) {
    next(error);
  }
}

export async function getMyBookmarks(req, res, next) {
  try {
    const doctors = await findBookmarkedDoctors(req.user.id);
    res.json({
      success: true,
      bookmarks: doctors.map(serializeDoc),
      count: doctors.length,
    });
  } catch (error) {
    next(error);
  }
}

export async function toggleBookmark(req, res, next) {
  try {
    const doctor = await findDoctorById(req.params.doctorId);
    if (!doctor || !doctor.verified) {
      return res.status(404).json({ success: false, message: "Specialist not found." });
    }
    const existing = await findBookmark(req.user.id, doctor._id);
    if (existing) {
      await deleteBookmark(req.user.id, doctor._id);
      return res.json({
        success: true,
        bookmarked: false,
        doctorId: String(doctor._id),
        message: "Removed from your saved specialists.",
      });
    }
    await createBookmark(req.user.id, doctor._id);
    res.status(201).json({
      success: true,
      bookmarked: true,
      doctorId: String(doctor._id),
      message: "Saved to your specialists.",
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.json({ success: true, bookmarked: true, doctorId: req.params.doctorId });
    }
    next(error);
  }
}

export async function removeBookmark(req, res, next) {
  try {
    await deleteBookmark(req.user.id, req.params.doctorId);
    res.json({ success: true, bookmarked: false, doctorId: req.params.doctorId });
  } catch (error) {
    next(error);
  }
}
