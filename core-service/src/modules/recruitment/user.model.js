const mongoose = require('mongoose');

/**
 * Minimal User model stub for core-service.
 * The full user management is in auth-service (back/).
 * This stub exists so Mongoose can resolve `ref: 'User'` in Job/Candidate models
 * without throwing "Schema hasn't been registered for model 'User'".
 */
const userSchema = new mongoose.Schema({
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    role: { type: String, default: 'USER' },
}, { timestamps: true });

// Prevent re-registering the model if already registered (hot-reload safe)
const User = mongoose.models.User || mongoose.model('User', userSchema);

module.exports = User;
