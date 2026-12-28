import { createRemoteJWKSet, jwtVerify } from "jose";
import { getDB } from "../config/db.js";
import { getClientUrl, toObjectId } from "../utils/helpers.js";

let remoteJwks = null;
let jwksSourceUrl = "";

function getRemoteJWKS(clientUrl) {
  const source = `${clientUrl}/api/auth/jwks`;
  if (!remoteJwks || jwksSourceUrl !== source) {
    remoteJwks = createRemoteJWKSet(new URL(source));
    jwksSourceUrl = source;
  }
  return remoteJwks;
}

/**
 * Verifies a BetterAuth-issued JWT using the client's remote JWKS endpoint,
 * then loads the authoritative user document from MongoDB so role/status
 * changes (role updates, suspensions) take effect immediately.
 */
export async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in to continue.",
      });
    }

    const clientUrl = getClientUrl();
    let payload;
    try {
      const result = await jwtVerify(token, getRemoteJWKS(clientUrl), {
        clockTolerance: 30,
      });
      payload = result.payload;
    } catch (error) {
      const expired = error?.code === "ERR_JWT_EXPIRED";
      return res.status(401).json({
        success: false,
        message: expired
          ? "Your session has expired. Please sign in again."
          : "Invalid authentication token. Please sign in again.",
      });
    }

    const db = getDB();
    const lookups = [];
    if (payload.sub) {
      const objectId = toObjectId(payload.sub);
      if (objectId) lookups.push({ _id: objectId });
      lookups.push({ id: String(payload.sub) });
    }
    if (payload.email) {
      lookups.push({ email: String(payload.email).toLowerCase() });
    }
    if (!lookups.length) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token. Please sign in again.",
      });
    }

    const userDoc = await db.collection("user").findOne({ $or: lookups });
    if (!userDoc) {
      return res.status(401).json({
        success: false,
        message: "Account no longer exists. Please register again.",
      });
    }

    if (userDoc.status === "suspended" || userDoc.banned === true) {
      return res.status(403).json({
        success: false,
        message: "Your account has been suspended. Please contact CareSync support.",
      });
    }

    req.user = {
      id: String(userDoc._id),
      email: userDoc.email,
      name: userDoc.name || "",
      image: userDoc.image || "",
      role: userDoc.role || "patient",
      status: userDoc.status || "active",
      phone: userDoc.phone || "",
      bio: userDoc.bio || "",
      emailVerified: Boolean(userDoc.emailVerified),
    };
    next();
  } catch (error) {
    next(error);
  }
}
