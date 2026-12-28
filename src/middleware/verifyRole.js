/**
 * Role authorization middleware. Always pair with verifyToken upstream.
 * Returns 401 when req.user is absent and 403 when the role is insufficient.
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in to continue.",
      });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
    }
    next();
  };
}

export const verifyAdmin = requireRole("admin");
export const verifyOperator = requireRole("operator");
export const verifyPatient = requireRole("patient");
export const verifyOperatorOrAdmin = requireRole("operator", "admin");
