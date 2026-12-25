const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

const unauthorized = (res, error, message) =>
    res.status(401).json({ error, message, timestamp: new Date().toISOString() });

/**
 * JWT Authentication Middleware
 *
 * The JWT is always verified here, even behind the gateway. Identity headers such as
 * X-User-Id are NOT trusted on their own: the service can be reached without the gateway
 * (host port, public URL), so a client could forge them.
 */
const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return unauthorized(res, 'Unauthorized', 'No token provided');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        logger.error('JWT_SECRET is not configured');
        return res.status(500).json({
            error: 'Internal Server Error',
            message: 'Authentication is not configured',
            timestamp: new Date().toISOString(),
        });
    }

    try {
        const decoded = jwt.verify(authHeader.substring(7), secret);

        // Candidate interview links are signed with the same secret: never accept them as user tokens.
        if (decoded.type === 'interview' || decoded.candidateId) {
            return unauthorized(res, 'Invalid Token', 'Authentication token is invalid');
        }

        const userId = decoded.userId || decoded.id;
        if (!userId) {
            return unauthorized(res, 'Invalid Token', 'Authentication token is invalid');
        }

        req.user = {
            userId,
            email: decoded.email,
            role: decoded.role,
        };

        return next();
    } catch (jwtError) {
        if (jwtError.name === 'TokenExpiredError') {
            return unauthorized(res, 'Token Expired', 'Authentication token has expired');
        }
        return unauthorized(res, 'Invalid Token', 'Authentication token is invalid');
    }
};

module.exports = authMiddleware;
