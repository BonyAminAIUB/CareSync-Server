import { insertContactTicket } from "./model.js";
import { serializeDoc } from "../../utils/helpers.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createContactTicket(req, res, next) {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const subject = String(req.body?.subject || "").trim();
    const message = String(req.body?.message || "").trim();

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: "Please enter your full name (2–80 characters)." });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address." });
    }
    if (subject.length < 3 || subject.length > 120) {
      return res.status(400).json({ success: false, message: "Subject must be between 3 and 120 characters." });
    }
    if (message.length < 10 || message.length > 2000) {
      return res.status(400).json({ success: false, message: "Message must be between 10 and 2,000 characters." });
    }

    const doc = {
      name,
      email,
      subject,
      message,
      status: "open",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await insertContactTicket(doc);
    res.status(201).json({
      success: true,
      message: "Your message has been received. Our care support team replies within one business day.",
      ticket: serializeDoc({ ...doc, _id: result.insertedId }),
    });
  } catch (error) {
    next(error);
  }
}
