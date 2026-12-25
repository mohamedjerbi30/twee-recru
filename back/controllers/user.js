const bcrypt = require("bcrypt")
const User = require("../models/User")
const jwt = require("jsonwebtoken")
const nodemailer = require("nodemailer")
const { getJwtSecret, ROLES, isInterviewToken } = require("../utils/config")

/**
 * Registration policy:
 *  - the very first account (empty database) can be created freely (bootstrap admin);
 *  - afterwards only an authenticated ADMIN can create accounts;
 *  - ALLOW_PUBLIC_REGISTRATION=true re-opens self sign-up (creates HR accounts, never ADMIN).
 * Returns the role to give to the new account, or null if registration is not allowed.
 */
const resolveRegistrationRole = async (req) => {
  const userCount = await User.estimatedDocumentCount()
  if (userCount === 0) return ROLES.ADMIN

  const header = req.headers.authorization || ""
  if (header.startsWith("Bearer ")) {
    try {
      const decoded = jwt.verify(header.slice(7), getJwtSecret())
      if (!isInterviewToken(decoded)) {
        const requester = await User.findById(decoded.id).select("role")
        if (requester && requester.role === ROLES.ADMIN) {
          return Object.values(ROLES).includes(req.body.role) ? req.body.role : ROLES.HR
        }
      }
    } catch (_) {
      // Invalid token: fall through to the public policy below.
    }
  }

  if (process.env.ALLOW_PUBLIC_REGISTRATION === "true") return ROLES.HR
  return null
}

// Helper function for email normalization
const normalizeEmail = (email) => email.toLowerCase().trim()

// Configuration du transporter Gmail
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
})

// Transporter de secours
const createFallbackTransporter = () => {
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  })
}

// Vérifier la configuration au démarrage
transporter.verify((error, success) => {
  if (error) {
    console.error("❌ Erreur configuration email:", error.message)
  } else {
    console.log("✅ Serveur email prêt")
  }
})

// ============================================================================
// PASSWORD RESET FUNCTIONS
// ============================================================================

// Never returned by the API: a pending reset code is enough to take over an account
const PRIVATE_FIELDS = "-password -resetPasswordCode -resetPasswordExpires"

// The code must be 6 digits: an object such as {"$ne": null} would be run as a MongoDB
// operator and match any account
const isResetCode = (code) => typeof code === "string" && /^\d{6}$/.test(code)

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body

    // Validate input
    if (!email) {
      return res.status(400).json({ message: "Email is required" })
    }

    // Check if email credentials are available
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.error("Missing email credentials:")
      console.error("EMAIL_USER:", process.env.EMAIL_USER ? "Present" : "Missing")
      console.error("EMAIL_PASS:", process.env.EMAIL_PASS ? "Present" : "Missing")
      return res.status(500).json({
        message: "Email service not configured. Please contact support."
      })
    }

    // Normalize email
    const normalizedEmail = normalizeEmail(email)

    const user = await User.findOne({ email: normalizedEmail })
    if (!user) {
      // Security: Don't reveal if email exists or not
      return res.json({
        message: "If this email exists, a reset code has been sent"
      })
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString()
    user.resetPasswordCode = code
    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000 // 15 min
    await user.save()

    // Enhanced mail options
    const mailOptions = {
      from: `"Your App Support" <${process.env.EMAIL_USER}>`,
      to: normalizedEmail,
      subject: "Password Reset Code - Your App",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Password Reset Request</h2>
          <p>You have requested a password reset. Please use the following code:</p>
          <div style="background-color: #f4f4f4; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 3px; margin: 20px 0;">
            ${code}
          </div>
          <p><strong>This code will expire in 15 minutes.</strong></p>
          <p>If you didn't request this password reset, please ignore this email.</p>
        </div>
      `,
      text: `Your password reset code: ${code} (expires in 15 minutes)`,
    }

    console.log("Attempting to send email with credentials:")
    console.log("From:", process.env.EMAIL_USER)
    console.log("To:", normalizedEmail)

    // Try with primary transporter first
    let emailSent = false
    try {
      await transporter.sendMail(mailOptions)
      emailSent = true
      console.log("Password reset email sent successfully to:", normalizedEmail)
    } catch (primaryError) {
      console.error("Primary transporter failed:", primaryError)

      // Try with fallback transporter
      try {
        const fallbackTransporter = createFallbackTransporter()
        await fallbackTransporter.sendMail(mailOptions)
        emailSent = true
        console.log("Password reset email sent successfully via fallback to:", normalizedEmail)
      } catch (fallbackError) {
        console.error("Fallback transporter also failed:", fallbackError)
        throw fallbackError
      }
    }

    if (emailSent) {
      res.json({ message: "Reset code sent to email" })
    }
  } catch (error) {
    console.error("Erreur forgotPassword:", error)
    console.error("Error details:")
    console.error("- Code:", error.code)
    console.error("- Command:", error.command)
    console.error("- Response:", error.response)

    // Handle specific email errors
    if (error.code === 'EAUTH') {
      return res.status(500).json({
        message: "Email authentication failed. Please verify your Gmail app password is correct."
      })
    }

    if (error.code === 'ENOTFOUND' || error.code === 'ECONNECTION') {
      return res.status(500).json({
        message: "Cannot connect to email server. Please try again later."
      })
    }

    res.status(500).json({
      message: "Failed to send reset email. Please try again.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    })
  }
}

exports.verifyResetCode = async (req, res) => {
  try {
    const { email, code } = req.body

    // Validate input
    if (!email || !code) {
      return res.status(400).json({ message: "Email and code are required" })
    }

    // Normalize email
    const normalizedEmail = normalizeEmail(email)

    if (!isResetCode(code)) {
      return res.status(400).json({ message: "Invalid code" })
    }

    const user = await User.findOne({
      email: normalizedEmail,
      resetPasswordCode: code
    })

    if (!user) {
      return res.status(400).json({ message: "Invalid code" })
    }

    if (!user.resetPasswordExpires || Date.now() > user.resetPasswordExpires) {
      return res.status(400).json({ message: "Code expired" })
    }

    res.json({ message: "Code valid" })
  } catch (error) {
    console.error("Verify reset code error:", error)
    res.status(500).json({ message: "Server error" })
  }
}

exports.resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body

    // Validate input
    if (!email || !code || !newPassword) {
      return res.status(400).json({
        message: "Email, code, and new password are required"
      })
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long"
      })
    }

    // Normalize email
    const normalizedEmail = normalizeEmail(email)

    if (!isResetCode(code)) {
      return res.status(400).json({ message: "Invalid code" })
    }

    const user = await User.findOne({
      email: normalizedEmail,
      resetPasswordCode: code
    })

    if (!user) {
      return res.status(400).json({ message: "Invalid code" })
    }

    if (!user.resetPasswordExpires || Date.now() > user.resetPasswordExpires) {
      return res.status(400).json({ message: "Code expired" })
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10)
    user.password = hashedPassword
    user.resetPasswordCode = undefined
    user.resetPasswordExpires = undefined
    await user.save()

    res.json({ message: "Password updated successfully" })
  } catch (error) {
    console.error("Reset password error:", error)
    res.status(500).json({ message: "Server error" })
  }
}

// ============================================================================
// USER MANAGEMENT FUNCTIONS
// ============================================================================

// Get all users
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find().select(PRIVATE_FIELDS)
    return res.json(users)
  } catch (err) {
    console.error("Get users error:", err)
    return res.status(500).json({ message: "Server error" })
  }
}

// Get user by id
exports.getUserByid = async (req, res) => {
  const id = req.params.id
  try {
    const user = await User.findById(id).select(PRIVATE_FIELDS)
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }
    return res.json(user)
  } catch (err) {
    console.error("Get user by ID error:", err)
    return res.status(400).json({ message: "Invalid user ID" })
  }
}

// ============================================================================
// AUTHENTICATION FUNCTIONS
// ============================================================================

// Register a new user
exports.createUser = async (req, res) => {
  try {
    const role = await resolveRegistrationRole(req)
    if (!role) {
      return res.status(403).json({
        message: "Registration is disabled. Ask an administrator to create your account.",
      })
    }

    const { name, fname, lname, email, password } = req.body

    // Combine first and last name if provided separately
    const fullName = name || (fname && lname ? `${fname} ${lname}` : fname || lname || "")

    // Basic validation
    if (!email || !password) {
      console.log("Validation failed: Missing email or password")
      return res.status(400).json({
        message: "Email and password are required",
      })
    }

    if (password.length < 6) {
      console.log("Validation failed: Password too short")
      return res.status(400).json({
        message: "Password must be at least 6 characters long"
      })
    }

    // Normalize email
    const normalizedEmail = normalizeEmail(email)

    // Check if user already exists
    console.log("Checking if user exists with email:", normalizedEmail)
    const existing = await User.findOne({ email: normalizedEmail })
    if (existing) {
      console.log("User already exists")
      return res.status(400).json({ message: "Email already exists" })
    }

    // Hash password
    console.log("Hashing password...")
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create user object
    const userData = {
      email: normalizedEmail,
      password: hashedPassword,
      role,
    }
    if (fullName) userData.name = fullName

    const newUser = new User(userData)
    const savedUser = await newUser.save()

    console.log("User created successfully with ID:", savedUser._id)

    res.status(201).json({
      message: "User registered successfully",
      user: {
        id: savedUser._id,
        name: savedUser.name || null,
        email: savedUser.email,
      },
    })
  } catch (err) {
    console.error("=== REGISTRATION ERROR ===")
    console.error("Error name:", err.name)
    console.error("Error message:", err.message)
    console.error("Full error:", err)

    // Handle specific mongoose errors
    if (err.name === "ValidationError") {
      const validationErrors = Object.values(err.errors).map((e) => e.message)
      return res.status(400).json({
        message: "Validation failed",
        errors: validationErrors,
      })
    }

    if (err.code === 11000) {
      return res.status(400).json({ message: "Email already exists" })
    }

    return res.status(500).json({
      message: "Server error",
      error: process.env.NODE_ENV === "development" ? err.message : undefined,
    })
  }
}

// Login a user
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body

    // Basic validation
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" })
    }

    // Normalize email
    const normalizedEmail = normalizeEmail(email)

    // Check if user exists
    const user = await User.findOne({ email: normalizedEmail })
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password" })
    }

    // Check if password matches
    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid email or password" })
    }

    // Create JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role, type: "access" },
      getJwtSecret(),
      { expiresIn: process.env.JWT_EXPIRES_IN || "6h" }
    )

    // Send response
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name || null,
        email: user.email,
      },
    })
  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({ message: "Server error" })
  }
}

// Verify token
exports.verifyToken = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')
    if (!token) {
      return res.status(401).json({ message: "No token provided" })
    }

    const decoded = jwt.verify(token, getJwtSecret())
    if (isInterviewToken(decoded)) {
      return res.status(401).json({ message: "Invalid token" })
    }

    const user = await User.findById(decoded.id).select(PRIVATE_FIELDS)
    if (!user) {
      return res.status(401).json({ message: "Invalid token" })
    }

    // Set headers for Nginx auth_request module
    res.setHeader('X-User-Id', user._id.toString());
    res.setHeader('X-User-Role', user.role || 'USER');

    res.json({ user })
  } catch (err) {
    console.error('Token verification error:', err)
    return res.status(401).json({ message: "Invalid or expired token" })
  }
}

// ============================================================================
// PROFILE FUNCTIONS
// ============================================================================

// Get user profile
exports.getProfile = async (req, res) => {
  try {
    // req.user should be set by the auth middleware
    const user = await User.findById(req.user.id).select(PRIVATE_FIELDS)

    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    res.json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    })
  } catch (error) {
    console.error('Get profile error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

// Update user profile (name and email)
exports.updateProfile = async (req, res) => {
  try {
    const { name, email } = req.body

    // Validation
    if (!name || !email) {
      return res.status(400).json({ message: 'Name and email are required' })
    }

    if (name.trim().length < 2) {
      return res.status(400).json({
        message: 'Name must be at least 2 characters long'
      })
    }

    // Email validation regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        message: 'Please provide a valid email address'
      })
    }

    // Normalize email
    const normalizedEmail = normalizeEmail(email)

    // Check if email is already taken by another user
    const existingUser = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: req.user.id } // Exclude current user
    })

    if (existingUser) {
      return res.status(400).json({
        message: 'Email address is already in use'
      })
    }

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      {
        name: name.trim(),
        email: normalizedEmail,
        updatedAt: new Date()
      },
      { new: true, select: '-password' }
    )

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' })
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        createdAt: updatedUser.createdAt,
        updatedAt: updatedUser.updatedAt
      }
    })
  } catch (error) {
    console.error('Update profile error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

// Change password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body

    // Validation
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        message: 'Current password and new password are required'
      })
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: 'New password must be at least 6 characters long'
      })
    }

    // Check that new password is different from current
    if (currentPassword === newPassword) {
      return res.status(400).json({
        message: 'New password must be different from current password'
      })
    }

    // Get user with password
    const user = await User.findById(req.user.id)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    // Check current password
    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password
    )

    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        message: 'Current password is incorrect'
      })
    }

    // Hash new password (bcrypt handles salt automatically)
    const hashedNewPassword = await bcrypt.hash(newPassword, 10)

    // Update password
    await User.findByIdAndUpdate(req.user.id, {
      password: hashedNewPassword,
      updatedAt: new Date()
    })

    res.json({
      success: true,
      message: 'Password changed successfully'
    })
  } catch (error) {
    console.error('Change password error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}

// Delete account
exports.deleteAccount = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    // Delete user
    await User.findByIdAndDelete(req.user.id)

    res.json({
      success: true,
      message: 'Account deleted successfully'
    })
  } catch (error) {
    console.error('Delete account error:', error)
    res.status(500).json({ message: 'Server error' })
  }
}