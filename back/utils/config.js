/**
 * Central security configuration for the Auth Service.
 * Fails fast instead of silently falling back to a hard-coded secret.
 */
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET
  if (!secret) {
    throw new Error("JWT_SECRET is not configured")
  }
  return secret
}

const ROLES = Object.freeze({
  ADMIN: "ADMIN",
  HR: "HR",
})

// Tokens issued for candidate interviews must never be accepted as user tokens.
const isInterviewToken = (decoded) =>
  Boolean(decoded && (decoded.type === "interview" || decoded.candidateId))

module.exports = { getJwtSecret, ROLES, isInterviewToken }
