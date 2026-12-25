const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret, isInterviewToken } = require('../utils/config');

const auth = async (req, res, next) => {
    try {
        const header = req.header('Authorization') || '';
        if (!header) {
            return res.status(401).json({ message: 'Access denied - No token provided' });
        }

        const token = header.startsWith('Bearer ') ? header.slice(7) : header;
        const decoded = jwt.verify(token, getJwtSecret());

        if (isInterviewToken(decoded)) {
            return res.status(401).json({ message: 'Invalid token' });
        }

        const user = await User.findById(decoded.id).select('-password');
        if (!user) {
            return res.status(401).json({ message: 'Invalid token - User not found' });
        }

        req.user = { id: user._id, email: user.email, name: user.name, role: user.role };
        next();
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token expired' });
        }
        if (err.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: 'Invalid token format' });
        }
        console.error('Auth middleware error:', err.message);
        res.status(401).json({ message: 'Token verification failed' });
    }
};

module.exports = auth;
