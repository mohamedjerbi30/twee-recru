const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  // Existing accounts (created before roles existed) are read as ADMIN,
  // matching the single-role model the platform used until now.
  role: {
    type: String,
    enum: ['ADMIN', 'HR'],
    default: 'ADMIN'
  },
  // Password reset fields
  resetPasswordCode: {
    type: String
  },
  resetPasswordExpires: {
    type: Date
  }
}, {
  timestamps: true
})

module.exports = mongoose.model('User', userSchema)