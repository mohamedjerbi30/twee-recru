const express = require("express")
const cors = require("cors")
const userRoutes = require("./routes/user")
const jwt = require("jsonwebtoken")
const dotenv = require("dotenv")
const connectDB = require("./utils/db")


// Load environment variables
dotenv.config()

// Prometheus Metrics
const promClient = require("prom-client");
const collectDefaultMetrics = promClient.collectDefaultMetrics;
collectDefaultMetrics({ register: promClient.register });

const httpRequestDurationMicroseconds = new promClient.Histogram({
  name: 'http_request_duration_ms',
  help: 'Duration of HTTP requests in ms',
  labelNames: ['method', 'route', 'code'],
  buckets: [0.1, 5, 15, 50, 100, 500]
});

// Fail fast on missing secrets instead of running with an insecure default.
const { getJwtSecret } = require("./utils/config")
try {
  getJwtSecret()
} catch (err) {
  console.error(`FATAL: ${err.message}`)
  process.exit(1)
}

// Check SMTP configuration at startup (no debug logging: it would print credentials).
const nodemailer = require("nodemailer")
if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  nodemailer
    .createTransport({
      service: "gmail",
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    })
    .verify((error) => {
      if (error) console.error("SMTP configuration check failed:", error.message)
      else console.log("SMTP configuration OK")
    })
}

// Initialize app
const app = express()

// Behind the Nginx gateway / ingress: use X-Forwarded-For for client IPs (rate limiting).
app.set("trust proxy", 1)

// Brute-force protection on credential and reset endpoints.
const rateLimit = require("express-rate-limit")
const authLimiter = rateLimit({
  windowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts, please try again later." },
})
const sensitivePaths = [
  "login",
  "register",
  "forgot-password",
  "verify-reset-code",
  "reset-password",
].flatMap((route) => [`/api/${route}`, `/api/users/${route}`])
app.use(sensitivePaths, authLimiter)

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)

// Connect to DB
connectDB()

// Middlewares
app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server and health calls without Origin header.
      if (!origin) return callback(null, true)
      if (allowedOrigins.includes(origin)) return callback(null, true)
      return callback(new Error("Not allowed by CORS"))
    },
    credentials: true, // if using cookies or auth headers
  }),
)
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Middleware to record metrics
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    httpRequestDurationMicroseconds.labels(req.method, req.path, res.statusCode).observe(duration);
  });
  next();
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});

app.get("/health", (req, res) => {
  res.status(200).json({ status: "OK", service: "auth-service" })
})

// Add direct routes for frontend compatibility
app.post("/api/register", require("./controllers/user").createUser)
app.post("/api/login", require("./controllers/user").loginUser)
app.post("/api/forgot-password", require("./controllers/user").forgotPassword)
app.post("/api/verify-reset-code", require("./controllers/user").verifyResetCode)
app.post("/api/reset-password", require("./controllers/user").resetPassword)
app.get("/api/verify-token", require("./controllers/user").verifyToken)

// Routes
app.use("/api/users", userRoutes)

//app.use('/api/profile', require('./routes/profile')) 
// Profile routes are now handled in /api/users/profile/*

// Start server
const PORT = process.env.PORT || 5000
app.listen(PORT, () => console.log(`Server running on port ${PORT}`))