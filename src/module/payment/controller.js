import { getStripe } from "../../config/stripe.js";
import { findDoctorById } from "../doctor/model.js";
import { findSlotById, markSlotBooked, releaseSlot } from "../slot/model.js";
import {
  findActiveBookingForSlot,
  findAppointmentById,
  findAppointmentByBookingRef,
  findBlockingPendingHold,
  findOtherActiveBookingForSlot,
  findReusablePendingBooking,
  insertAppointment,
  updateAppointmentById,
} from "../appointment/model.js";
import {
  findPaymentByBookingId,
  findPaymentsByPatient,
  recordPaymentConflict,
  updatePaymentByBookingId,
  upsertPaymentForCheckout,
} from "./model.js";
import {
  generateBookingRef,
  getClientUrl,
  isPastSlot,
  serializeDoc,
  todayDateString,
} from "../../utils/helpers.js";

function isDoctorPublic(doctor) {
  return Boolean(doctor && doctor.verified && ["approved", "active"].includes(doctor.status));
}

function displayDoctorName(name) {
  const clean = String(name || "Specialist").trim();
  return /^dr\.?\s/i.test(clean) ? clean : `Dr. ${clean}`;
}

async function resolveOwnedBooking(req, res) {
  const bookingId = String(req.body?.bookingId || req.body?.bookingRef || "").trim();
  if (!bookingId) {
    res.status(400).json({ success: false, message: "bookingId is required." });
    return null;
  }
  let booking = await findAppointmentById(bookingId);
  if (!booking) booking = await findAppointmentByBookingRef(bookingId);
  if (!booking) {
    res.status(404).json({ success: false, message: "Booking not found." });
    return null;
  }
  if (booking.patientId !== req.user.id && req.user.role !== "admin") {
    res.status(403).json({ success: false, message: "You do not have access to this booking." });
    return null;
  }
  return booking;
}

export async function createCheckoutSession(req, res, next) {
  try {
    if (req.user.role !== "patient") {
      return res.status(403).json({
        success: false,
        message: "Only patient accounts can book and pay for consultations.",
      });
    }
    const slotId = String(req.body?.slotId || "").trim();
    if (!slotId) {
      return res.status(400).json({ success: false, message: "slotId is required." });
    }
    const slot = await findSlotById(slotId);
    if (!slot) {
      return res.status(404).json({ success: false, message: "Selected slot was not found." });
    }
    if (slot.isBooked) {
      return res.status(409).json({
        success: false,
        message: "This slot has just been booked by another patient. Please choose a different slot.",
      });
    }
    if (slot.date < todayDateString() || isPastSlot(slot.date, slot.startTime)) {
      return res.status(400).json({ success: false, message: "This slot is in the past. Please select an upcoming slot." });
    }
    const doctor = await findDoctorById(slot.doctorId);
    if (!isDoctorPublic(doctor)) {
      return res.status(409).json({
        success: false,
        message: "This specialist is not currently accepting bookings.",
      });
    }

    // Slot collision checks (Challenge 2)
    const activeBooking = await findActiveBookingForSlot(slot._id);
    if (activeBooking) {
      return res.status(409).json({
        success: false,
        message: "This slot is already reserved. Please choose another time.",
      });
    }
    const blockingHold = await findBlockingPendingHold(slot._id, req.user.id);
    if (blockingHold) {
      return res.status(409).json({
        success: false,
        message: "Another patient is currently completing payment for this slot. Please try again shortly or pick another slot.",
      });
    }

    const amountCents = Math.round(Number(slot.consultationFee) * 100);
    if (!Number.isFinite(amountCents) || amountCents < 50) {
      return res.status(400).json({
        success: false,
        message: "This slot has an invalid consultation fee. Please contact support.",
      });
    }

    const now = new Date();
    const symptoms = String(req.body?.symptoms || "").trim().slice(0, 1000);
    const notes = String(req.body?.notes || "").trim().slice(0, 1000);
    const bookingFields = {
      patientId: req.user.id,
      patientName: req.user.name || "CareSync Patient",
      patientEmail: req.user.email,
      patientPhone: req.user.phone || "",
      doctorId: String(doctor._id),
      doctorName: doctor.name,
      doctorRegistrationNumber: doctor.registrationNumber || "",
      department: doctor.department || "General Medicine",
      clinicAffiliation: doctor.clinicAffiliation || slot.clinicAffiliation || "CareSync Partner Clinic",
      slotId: String(slot._id),
      slotDate: slot.date,
      slotTime: `${slot.startTime}-${slot.endTime}`,
      startTime: slot.startTime,
      endTime: slot.endTime,
      consultationMode: slot.mode,
      consultationFee: slot.consultationFee,
      amount: amountCents / 100,
      symptoms,
      notes,
      status: "Pending",
      paymentStatus: "Unpaid",
      updatedAt: now,
    };

    let booking = await findReusablePendingBooking(slot._id, req.user.id);
    if (booking) {
      await updateAppointmentById(booking._id, bookingFields);
      booking = { ...booking, ...bookingFields };
    } else {
      const doc = {
        bookingRef: generateBookingRef(),
        stripeSessionId: null,
        transactionId: null,
        paidAt: null,
        attended: null,
        prescription: null,
        consultationNotes: "",
        diagnosis: "",
        createdAt: now,
        ...bookingFields,
      };
      const result = await insertAppointment(doc);
      booking = { ...doc, _id: result.insertedId };
    }

    const bookingId = String(booking._id);
    const clientUrl = getClientUrl();
    const metadata = {
      bookingId,
      bookingRef: String(booking.bookingRef),
      slotId: String(slot._id),
      doctorId: String(doctor._id),
      doctorName: String(doctor.name),
      clinicAffiliation: String(bookingFields.clinicAffiliation),
      department: String(bookingFields.department),
      consultationMode: String(slot.mode),
      slotDate: String(slot.date),
      slotTime: `${slot.startTime}-${slot.endTime}`,
      patientId: String(req.user.id),
      patientName: String(bookingFields.patientName),
      patientEmail: String(req.user.email),
    };

    const productData = {
      name: `CareSync Consultation — ${displayDoctorName(doctor.name)}`,
      description: `${bookingFields.department} | ${slot.date} ${slot.startTime}-${slot.endTime} (${slot.mode})`,
    };
    if (typeof doctor.image === "string" && /^https:\/\//i.test(doctor.image)) {
      productData.images = [doctor.image];
    }

    let session;
    try {
      const stripe = getStripe();
      session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: req.user.email,
        client_reference_id: bookingId,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: amountCents,
              product_data: productData,
            },
          },
        ],
        metadata,
        payment_intent_data: { metadata },
        success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}&bookingId=${bookingId}`,
        cancel_url: `${clientUrl}/payment/cancel?bookingId=${bookingId}`,
      });
    } catch (stripeError) {
      console.error("[payments] Stripe checkout session creation failed:", stripeError.message);
      const status = stripeError.status && stripeError.status < 500 ? stripeError.status : 502;
      return res.status(status).json({
        success: false,
        message:
          stripeError.status === 401
            ? "Payment provider authentication failed. Please check the Stripe configuration."
            : "Unable to start the payment session right now. Please try again in a moment.",
      });
    }

    await updateAppointmentById(booking._id, {
      stripeSessionId: session.id,
      updatedAt: new Date(),
    });
    await upsertPaymentForCheckout({
      bookingId,
      data: {
        bookingRef: booking.bookingRef,
        stripeSessionId: session.id,
        transactionId: null,
        patientId: req.user.id,
        patientEmail: req.user.email,
        customerEmail: req.user.email,
        doctorId: String(doctor._id),
        doctorName: doctor.name,
        amount: amountCents / 100,
        amountPaid: 0,
        currency: "usd",
        paymentStatus: "Unpaid",
        metadata,
        paymentMethod: null,
        paidAt: null,
      },
    });

    res.json({
      success: true,
      url: session.url,
      sessionId: session.id,
      bookingId,
      bookingRef: booking.bookingRef,
    });
  } catch (error) {
    next(error);
  }
}

export async function verifySession(req, res, next) {
  try {
    const sessionId = String(req.body?.sessionId || "").trim();
    const bookingId = String(req.body?.bookingId || "").trim();
    if (!sessionId || !bookingId) {
      return res.status(400).json({
        success: false,
        message: "Both sessionId and bookingId are required to verify payment.",
      });
    }
    let booking = await findAppointmentById(bookingId);
    if (!booking) booking = await findAppointmentByBookingRef(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }
    if (booking.patientId !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "You do not have access to this booking." });
    }

    let payment = await findPaymentByBookingId(booking._id);

    // Idempotent fast-path: already confirmed and paid.
    if (
      booking.paymentStatus === "Paid" &&
      ["Confirmed", "In-Progress", "Completed"].includes(booking.status)
    ) {
      return res.json({
        success: true,
        paid: true,
        alreadyVerified: true,
        booking: serializeDoc(booking),
        payment: serializeDoc(payment),
      });
    }

    let session;
    try {
      const stripe = getStripe();
      session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
    } catch (stripeError) {
      console.error("[payments] Stripe session retrieval failed:", stripeError.message);
      const invalid = stripeError.status === 400 || stripeError.status === 404 || stripeError.code === "resource_missing";
      return res.status(invalid ? 400 : 502).json({
        success: false,
        message: invalid
          ? "We could not find that checkout session. Please contact support with your booking reference."
          : "Unable to reach the payment provider to verify this payment. Please try again.",
      });
    }

    const meta = session.metadata || {};
    if (meta.bookingId && String(meta.bookingId) !== String(booking._id)) {
      return res.status(400).json({
        success: false,
        message: "This checkout session does not belong to the specified booking.",
      });
    }
    if (meta.patientId && String(meta.patientId) !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "This checkout session belongs to another patient.",
      });
    }

    if (session.payment_status !== "paid") {
      if (payment) {
        await updatePaymentByBookingId(booking._id, {
          paymentStatus: session.payment_status === "unpaid" ? "Unpaid" : String(session.payment_status),
          metadata: meta,
        });
      }
      return res.json({
        success: true,
        paid: false,
        paymentStatus: session.payment_status || "unpaid",
        message: "Payment has not been completed yet. If you just paid, please wait a moment and verify again.",
        booking: serializeDoc(booking),
        payment: serializeDoc(payment),
      });
    }

    // Paid according to Stripe. Guard against race conditions before confirming.
    const otherBooking = await findOtherActiveBookingForSlot(booking.slotId, booking._id);
    if (otherBooking) {
      const note = `Paid session ${sessionId} could not be confirmed because slot ${booking.slotId} was already booked by appointment ${otherBooking.bookingRef}. Needs manual refund review.`;
      console.error("[payments][conflict]", note);
      await recordPaymentConflict(booking._id, note);
      return res.status(409).json({
        success: false,
        paid: true,
        conflict: true,
        message:
          "This time slot was already confirmed for another patient before your payment completed. You have not been double-booked. Please contact CareSync support with your booking reference for a full refund.",
        bookingRef: booking.bookingRef,
      });
    }

    const paymentIntent = session.payment_intent;
    const transactionId =
      (paymentIntent && typeof paymentIntent === "object" ? paymentIntent.id : paymentIntent) ||
      session.id;
    const paidAt = new Date();
    const amountPaid =
      typeof session.amount_total === "number" ? session.amount_total / 100 : Number(booking.consultationFee);

    try {
      await updateAppointmentById(booking._id, {
        paymentStatus: "Paid",
        status: "Confirmed",
        transactionId,
        paidAt,
        stripeSessionId: session.id,
        updatedAt: paidAt,
      });
    } catch (updateError) {
      if (updateError.code === 11000) {
        const note = `Duplicate active booking detected while confirming ${booking.bookingRef} (session ${sessionId}). Needs manual refund review.`;
        console.error("[payments][conflict]", note);
        await recordPaymentConflict(booking._id, note);
        return res.status(409).json({
          success: false,
          paid: true,
          conflict: true,
          message:
            "This time slot was already confirmed for another patient. You have not been double-booked. Please contact CareSync support with your booking reference for a full refund.",
          bookingRef: booking.bookingRef,
        });
      }
      throw updateError;
    }

    await markSlotBooked(booking.slotId, booking._id);

    const paymentUpdate = {
      paymentStatus: "Paid",
      status: "Paid",
      transactionId,
      stripeSessionId: session.id,
      amount: Number(booking.consultationFee),
      amountPaid,
      currency: (session.currency || "usd").toLowerCase(),
      customerEmail: session.customer_details?.email || session.customer_email || booking.patientEmail,
      metadata: meta,
      paymentMethod: session.payment_method_types?.[0] || "card",
      paidAt,
    };
    await updatePaymentByBookingId(booking._id, paymentUpdate);
    payment = await findPaymentByBookingId(booking._id);
    const updatedBooking = await findAppointmentById(booking._id);

    res.json({
      success: true,
      paid: true,
      alreadyVerified: false,
      message: "Payment verified — your consultation is confirmed.",
      booking: serializeDoc(updatedBooking),
      payment: serializeDoc(payment),
    });
  } catch (error) {
    next(error);
  }
}

async function handleAbort(req, res, next, kind) {
  try {
    const booking = await resolveOwnedBooking(req, res);
    if (!booking) return;
    if (booking.paymentStatus === "Paid") {
      return res.status(409).json({
        success: false,
        message: "This booking is already paid and confirmed; it cannot be cancelled or downgraded.",
      });
    }
    if (booking.status !== "Pending") {
      return res.status(409).json({
        success: false,
        message: `Only Pending unpaid bookings can be marked as ${kind}.`,
      });
    }
    const now = new Date();
    await updateAppointmentById(booking._id, {
      status: "Cancelled",
      cancelledAt: now,
      cancelledBy: kind === "failed" ? "payment_failed" : "payment_cancelled",
      updatedAt: now,
    });
    await releaseSlot(booking.slotId, booking._id);
    await updatePaymentByBookingId(booking._id, {
      paymentStatus: kind === "failed" ? "Failed" : "Cancelled",
      status: kind === "failed" ? "Failed" : "Cancelled",
    });
    const updated = await findAppointmentById(booking._id);
    res.json({
      success: true,
      message:
        kind === "failed"
          ? "Payment failure recorded. You can book another slot anytime."
          : "Checkout cancelled. No charge was made.",
      booking: serializeDoc(updated),
    });
  } catch (error) {
    next(error);
  }
}

export function cancelPayment(req, res, next) {
  return handleAbort(req, res, next, "cancelled");
}

export function failPayment(req, res, next) {
  return handleAbort(req, res, next, "failed");
}

export async function getMyPayments(req, res, next) {
  try {
    const payments = await findPaymentsByPatient(req.user.id);
    res.json({ success: true, payments: payments.map(serializeDoc) });
  } catch (error) {
    next(error);
  }
}
