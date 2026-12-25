const express = require('express');
const { cacheResponse } = require('../../shared/middleware/cache');
const router = express.Router();
const crypto = require('crypto');
const recruitmentController = require('./recruitment.controller');
const authMiddleware = require('../../shared/middleware/auth');
const { isHR, isHRAdmin } = require('../../shared/middleware/rbac');
const validate = require('../../shared/middleware/validator');
const upload = require('../../shared/utils/fileUpload');
const {
    applyForJobSchema,
    changeCandidateStatusSchema,
    updateCandidateSchema,
    scheduleInterviewSchema,
    internalWebhookHeaderSchema,
    interviewReportSchema,
    addNoteSchema,
    listCandidatesQuerySchema
} = require('./recruitment.validation');

const verifyInternalWebhookToken = (req, res, next) => {
    const expectedToken = process.env.INTERNAL_WEBHOOK_TOKEN;
    const providedToken = req.get('x-internal-token') || '';

    if (!expectedToken) {
        return res.status(500).json({
            success: false,
            error: 'Configuration Error',
            message: 'INTERNAL_WEBHOOK_TOKEN is not configured',
            timestamp: new Date().toISOString()
        });
    }

    const expectedBuffer = Buffer.from(expectedToken);
    const providedBuffer = Buffer.from(providedToken);
    const isValid = expectedBuffer.length === providedBuffer.length
        && crypto.timingSafeEqual(expectedBuffer, providedBuffer);

    if (!isValid) {
        return res.status(403).json({
            success: false,
            error: 'Forbidden',
            message: 'Invalid internal webhook token',
            timestamp: new Date().toISOString()
        });
    }

    return next();
};

/**
 * @route   POST /api/v1/recruitment/apply
 * @desc    Apply for job (public endpoint - no auth required)
 * @access  Public
 */
router.post('/apply',
    upload.single('cv'),  // Upload CV file
    validate(applyForJobSchema),
    recruitmentController.applyForJob
);

/**
 * @route   POST /api/v1/recruitment/candidates/:id/interview-report
 * @desc    Receive interview report from AI Agent (webhook)
 * @access  Internal token protected
 */
router.post('/candidates/:id/interview-report',
    validate(internalWebhookHeaderSchema, 'headers', { strict: true }),
    verifyInternalWebhookToken,
    validate(interviewReportSchema, 'body', { strict: true }),
    recruitmentController.receiveInterviewReport
);

/**
 * All other recruitment routes require authentication
 */
router.use(authMiddleware);

/**
 * @route   GET /api/v1/recruitment/pipeline
 * @desc    Get recruitment pipeline (Kanban view)
 * @access  HR
 */
router.get('/pipeline', isHR, recruitmentController.getPipeline);

/**
 * @route   GET /api/v1/recruitment/stats
 * @desc    Get recruitment statistics
 * @access  HR
 */
router.get('/stats', isHR, cacheResponse(), recruitmentController.getStatistics);

/**
 * @route   GET /api/v1/recruitment/candidates
 * @desc    Get all candidates with filters
 * @access  HR
 */
router.get('/candidates',
    isHR,
    validate(listCandidatesQuerySchema, 'query'),
    recruitmentController.getCandidates
);

/**
 * @route   GET /api/v1/recruitment/candidates/:id
 * @desc    Get candidate by ID
 * @access  HR
 */
router.get('/candidates/:id', isHR, recruitmentController.getCandidateById);

/**
 * @route   PATCH /api/v1/recruitment/candidates/:id/status
 * @desc    Change candidate status
 * @access  HR
 */
router.patch('/candidates/:id/status',
    isHR,
    validate(changeCandidateStatusSchema),
    recruitmentController.changeCandidateStatus
);

/**
 * @route   POST /api/v1/recruitment/candidates/:id/schedule-interview
 * @desc    Schedule AI interview
 * @access  HR
 */
router.post('/candidates/:id/schedule-interview',
    isHR,
    validate(scheduleInterviewSchema, 'body', { strict: true }),
    recruitmentController.scheduleInterview
);

/**
 * @route   PATCH /api/v1/recruitment/candidates/:id
 * @desc    Update candidate basic info
 * @access  HR
 */
router.patch('/candidates/:id',
    isHR,
    validate(updateCandidateSchema),
    recruitmentController.updateCandidate
);

/**
 * @route   POST /api/v1/recruitment/candidates/:id/notes
 * @desc    Add note to candidate
 * @access  HR
 */
router.post('/candidates/:id/notes',
    isHR,
    validate(addNoteSchema),
    recruitmentController.addNote
);

/**
 * @route   DELETE /api/v1/recruitment/candidates/:id
 * @desc    Delete candidate
 * @access  HR
 */
router.delete('/candidates/:id',
    isHR,
    recruitmentController.deleteCandidate
);

module.exports = router;
