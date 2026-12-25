const logger = require('../utils/logger');

/**
 * Role-Based Access Control
 *
 * Roles (issued by the Auth Service):
 *  - ADMIN : full access
 *  - HR    : day-to-day HR operations (no admin-only actions)
 *
 * Tokens issued before roles existed carry role "USER" and are rejected:
 * users simply need to log in again.
 */
const ROLES = Object.freeze({ ADMIN: 'ADMIN', HR: 'HR' });

const checkRole = (...allowedRoles) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'User not authenticated',
            timestamp: new Date().toISOString(),
        });
    }

    if (!allowedRoles.includes(req.user.role)) {
        logger.warn(`Access denied for user ${req.user.userId} with role ${req.user.role} on ${req.method} ${req.originalUrl}`);
        return res.status(403).json({
            error: 'Forbidden',
            message: 'You do not have permission to perform this action',
            timestamp: new Date().toISOString(),
        });
    }

    return next();
};

const isHR = checkRole(ROLES.ADMIN, ROLES.HR);
const isHRAdmin = checkRole(ROLES.ADMIN);
const isAdmin = checkRole(ROLES.ADMIN);

module.exports = {
    ROLES,
    checkRole,
    isHR,
    isHRAdmin,
    isAdmin,
};
