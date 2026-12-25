const recruitmentService = require('./recruitment.service');

/**
 * Job Controller - HTTP request handlers
 */
class JobController {
    /**
     * Get all jobs
     * GET /api/v1/jobs
     */
    async getJobs(req, res, next) {
        try {
            const jobs = await recruitmentService.getJobs(req.query);

            res.status(200).json({
                success: true,
                data: jobs,
                count: jobs.length,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get job by ID
     * GET /api/v1/jobs/:id
     */
    async getJobById(req, res, next) {
        try {
            const job = await recruitmentService.getJobById(req.params.id);

            res.status(200).json({
                success: true,
                data: job,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Create job
     * POST /api/v1/jobs
     */
    async createJob(req, res, next) {
        try {
            const job = await recruitmentService.createJob(req.body, req.user.userId);

            res.status(201).json({
                success: true,
                message: 'Job created successfully',
                data: job,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Update job
     * PATCH /api/v1/jobs/:id
     */
    async updateJob(req, res, next) {
        try {
            const job = await recruitmentService.updateJob(req.params.id, req.body);

            res.status(200).json({
                success: true,
                message: 'Job updated successfully',
                data: job,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Delete job
     * DELETE /api/v1/jobs/:id
     */
    async deleteJob(req, res, next) {
        try {
            await recruitmentService.deleteJob(req.params.id);
            res.status(200).json({
                success: true,
                message: 'Job deleted successfully',
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Change job status
     * PATCH /api/v1/jobs/:id/status
     */
    async changeJobStatus(req, res, next) {
        try {
            const { status } = req.body;
            const job = await recruitmentService.changeJobStatus(req.params.id, status);

            res.status(200).json({
                success: true,
                message: `Job ${status.toLowerCase()} successfully`,
                data: job,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new JobController();
