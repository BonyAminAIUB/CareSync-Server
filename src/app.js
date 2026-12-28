import express from "express";
import cors from "cors";
import { databaseMiddleware } from "./middleware/databaseMiddleware.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { getClientUrl } from "./utils/helpers.js";

import departmentRoutes from "./module/department/route.js";
import doctorRoutes from "./module/doctor/route.js";
import slotRoutes from "./module/slot/route.js";
import appointmentRoutes from "./module/appointment/route.js";
import paymentRoutes from "./module/payment/route.js";
import analyticsRoutes from "./module/analytics/route.js";
import adminRoutes from "./module/admin/route.js";
import aiRoutes from "./module/ai/route.js";
import contactRoutes from "./module/contact/route.js";
import userRoutes from "./module/user/route.js";

const app = express();

const clientUrl = getClientUrl();
console.log(`[caresync-server] CORS origin: ${clientUrl}`);

app.disable("x-powered-by");
app.use(
  cors({
    origin: clientUrl,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/", (req, res) => {
  res.json({
    success: true,
    service: "CareSync API",
    version: "1.0.0",
    status: "ok",
    endpoints: {
      departments: "/api/departments",
      doctors: "/api/doctors",
      slots: "/api/slots",
      appointments: "/api/appointments",
      payments: "/api/payments",
      analytics: "/api/analytics/operator",
      admin: "/api/admin/*",
      ai: "/api/ai/chat",
      contact: "/api/contact",
      users: "/api/users/me",
    },
    timestamp: new Date().toISOString(),
  });
});

app.use(databaseMiddleware);

app.use("/api/departments", departmentRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/slots", slotRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/users", userRoutes);

// Express 5 compatible catch-all fallback.
app.use(notFound);
app.use(errorHandler);

export default app;
