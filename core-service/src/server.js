const express = require('express');
const cors = require('cors'); require('dotenv').config();
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const logger = require('./shared/utils/logger');
const connectDB = require('./shared/config/database');
const connectRedis = require('./shared/config/redis');
const errorHandler = require('./shared/middleware/errorHandler');

// Prometheus Monitoring
const promClient = require('prom-client');
const collectDefaultMetrics = promClient.collectDefaultMetrics;
collectDefaultMetrics({ register: promClient.register });

const httpRequestDurationMicroseconds = new promClient.Histogram({
    name: 'http_request_duration_ms',
    help: 'Duration of HTTP requests in ms',
    labelNames: ['method', 'route', 'code'],
    buckets: [0.1, 5, 15, 50, 100, 500]
});

// Initialize app
const app = express();

// Connect to databases
connectDB();
connectRedis();

// Behind the Nginx gateway / ingress: use X-Forwarded-For for client IPs (rate limiting).
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));

// Dapr pub/sub subscribers (only when running with a Dapr sidecar)
if (process.env.APP_API_TOKEN) {
    app.use('/dapr/events', require('./modules/events/dapr.routes'));
}

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false
});
app.use('/api', limiter);

// Request logging and metrics
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        httpRequestDurationMicroseconds.labels(req.method, req.path, res.statusCode).observe(duration);
    });

    logger.info(`${req.method} ${req.path}`, {
        ip: req.ip,
        userAgent: req.get('user-agent')
    });
    next();
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
    res.set('Content-Type', promClient.register.contentType);
    res.end(await promClient.register.metrics());
});

// ============= Routes =============
// Register User stub FIRST so Mongoose can resolve `ref: 'User'` in Job/Candidate models
require('./modules/recruitment/user.model');

const employeeRoutes = require('./modules/employees/employee.routes');
const recruitmentRoutes = require('./modules/recruitment/recruitment.routes');
const jobRoutes = require('./modules/recruitment/job.routes');
const internshipRoutes = require('./modules/recruitment/internship.routes');
const trainingRoutes = require('./modules/training/training.routes');
const teambuildingRoutes = require('./modules/teambuilding/teambuilding.routes');
const documentRoutes = require('./modules/documents/document.routes');

// Health check
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        service: 'core-service',
        timestamp: new Date().toISOString()
    });
});

// API Routes
app.use('/api/v1/employees', employeeRoutes);
app.use('/api/v1/recruitment', recruitmentRoutes);
app.use('/api/v1/jobs', jobRoutes);
app.use('/api/v1/internships', internshipRoutes);
app.use('/api/v1/trainings', trainingRoutes);
app.use('/api/v1/teambuilding', teambuildingRoutes);
app.use('/api/v1/documents', documentRoutes);

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Not Found',
        message: `Route ${req.method} ${req.path} not found`,
        timestamp: new Date().toISOString()
    });
});

// Global error handler
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 3005;
app.listen(PORT, () => {
    logger.info(`Core Service running on port ${PORT}`);
    logger.info(`Environment: ${process.env.NODE_ENV}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully...');
    process.exit(0);
});

module.exports = app;
