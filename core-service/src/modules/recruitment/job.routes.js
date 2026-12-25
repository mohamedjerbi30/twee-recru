const express = require('express');
const router = express.Router();
const jobController = require('./job.controller');
const authMiddleware = require('../../shared/middleware/auth');
const { isHR, isHRAdmin } = require('../../shared/middleware/rbac');
const validate = require('../../shared/middleware/validator');
const {
    createJobSchema,
    updateJobSchema,
    changeJobStatusSchema,
    listJobsQuerySchema
} = require('./recruitment.validation');

/**
 * @route   GET /api/v1/jobs/public
 * @desc    Get all jobs (no auth required) - for displaying on frontend
 * @access  Public
 */
router.get('/public', validate(listJobsQuerySchema, 'query'), jobController.getJobs);

/**
 * All other job routes require authentication
 */
router.use(authMiddleware);

/**
 * @route   GET /api/v1/jobs
 * @desc    Get all jobs with filters
 * @access  HR
 */
router.get('/',
    isHR,
    validate(listJobsQuerySchema, 'query'),
    jobController.getJobs
);


/**
 * @route   GET /api/v1/jobs/:id
 * @desc    Get job by ID
 * @access  HR
 */
router.get('/:id', isHR, jobController.getJobById);

/**
 * @route   POST /api/v1/jobs
 * @desc    Create new job
 * @access  HR Admin
 */
router.post('/',
    isHRAdmin,
    validate(createJobSchema),
    jobController.createJob
);

/**
 * @route   PATCH /api/v1/jobs/:id
 * @desc    Update job
 * @access  HR Admin
 */
router.patch('/:id',
    isHRAdmin,
    validate(updateJobSchema),
    jobController.updateJob
);

/**
 * @route   PATCH /api/v1/jobs/:id/status
 * @desc    Change job status (OPEN/CLOSED)
 * @access  HR Admin
 */
router.patch('/:id/status',
    isHRAdmin,
    validate(changeJobStatusSchema),
    jobController.changeJobStatus
);

/**
 * @route   DELETE /api/v1/jobs/:id
 * @desc    Delete job
 * @access  HR Admin
 */
router.delete('/:id',
    isHRAdmin,
    jobController.deleteJob
);

module.exports = router;
