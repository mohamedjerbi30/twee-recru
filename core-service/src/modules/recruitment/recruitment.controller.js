const recruitmentService = require('./recruitment.service');
const logger = require('../../shared/utils/logger');

/**
 * Recruitment Controller - HTTP request handlers
 */
class RecruitmentController {
    // ============= JOBS =============

    /**
     * Get all jobs
     * GET /api/v1/jobs?status=OPEN&type=EMBAUCHE&department=Engineering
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

    // ============= CANDIDATES =============

    /**
     * Apply for job (with CV upload)
     * POST /api/v1/recruitment/apply
     */
    async applyForJob(req, res, next) {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    error: 'Bad Request',
                    message: 'CV file is required',
                    timestamp: new Date().toISOString()
                });
            }

            const candidate = await recruitmentService.applyForJob(req.body, req.file);

            res.status(201).json({
                success: true,
                message: 'Application submitted successfully. CV analysis in progress.',
                data: {
                    candidateId: candidate._id,
                    status: candidate.status
                },
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get all candidates
     * GET /api/v1/recruitment/candidates?jobId=xxx&status=CV_SCORED&minScore=70
     */
    async getCandidates(req, res, next) {
        try {
            const result = await recruitmentService.getCandidates(req.query);

            res.status(200).json({
                success: true,
                ...result,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get candidate by ID
     * GET /api/v1/recruitment/candidates/:id
     */
    async getCandidateById(req, res, next) {
        try {
            const candidate = await recruitmentService.getCandidateById(req.params.id);

            res.status(200).json({
                success: true,
                data: candidate,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Change candidate status
     * PATCH /api/v1/recruitment/candidates/:id/status
     */
    async changeCandidateStatus(req, res, next) {
        try {
            const { status, note } = req.body;
            const candidate = await recruitmentService.changeCandidateStatus(
                req.params.id,
                status,
                req.user.userId,
                note
            );

            res.status(200).json({
                success: true,
                message: 'Candidate status updated successfully',
                data: candidate,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Schedule interview
     * POST /api/v1/recruitment/candidates/:id/schedule-interview
     */
    async scheduleInterview(req, res, next) {
        try {
            const { scheduledAt, mode, language, cvFocus, jobDescriptionOverride, interviewerBrief } = req.body;
            const result = await recruitmentService.scheduleInterview(req.params.id, scheduledAt, {
                mode,
                language,
                cvFocus,
                jobDescriptionOverride,
                interviewerBrief
            });

            res.status(200).json({
                success: true,
                message: 'Interview scheduled successfully',
                data: {
                    candidateId: result.candidate._id,
                    interviewLink: result.interviewLink,
                    scheduledAt: result.candidate.interviewScheduledAt,
                    expiresAt: result.expiresAt,
                    mode: result.candidate.interviewMode,
                    language: result.candidate.interviewLanguage
                },
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Receive interview report (webhook from AI Agent)
     * POST /api/v1/recruitment/candidates/:id/interview-report
     */
    async receiveInterviewReport(req, res, next) {
        try {
            const candidate = await recruitmentService.receiveInterviewReport(req.params.id, req.body);

            res.status(200).json({
                success: true,
                message: 'Interview report received',
                data: candidate,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Add note to candidate
     * POST /api/v1/recruitment/candidates/:id/notes
     */
    async addNote(req, res, next) {
        try {
            const { content } = req.body;
            const candidate = await recruitmentService.addNote(req.params.id, content, req.user.userId);

            res.status(200).json({
                success: true,
                message: 'Note added successfully',
                data: candidate,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get recruitment pipeline (Kanban view)
     * GET /api/v1/recruitment/pipeline?jobId=xxx
     */
    async getPipeline(req, res, next) {
        try {
            const { jobId } = req.query;
            const pipeline = await recruitmentService.getPipeline(jobId);

            res.status(200).json({
                success: true,
                data: pipeline,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get recruitment statistics
     * GET /api/v1/recruitment/stats?jobId=xxx&startDate=2026-01-01&endDate=2026-12-31
     */
    async getStatistics(req, res, next) {
        try {
            const stats = await recruitmentService.getStatistics(req.query);

            res.status(200).json({
                success: true,
                data: stats,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Update candidate basic info
     * PATCH /api/v1/recruitment/candidates/:id
     */
    async updateCandidate(req, res, next) {
        try {
            const candidate = await recruitmentService.updateCandidate(req.params.id, req.body);

            res.status(200).json({
                success: true,
                message: 'Candidate updated successfully',
                data: candidate,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Delete candidate
     * DELETE /api/v1/recruitment/candidates/:id
     */
    async deleteCandidate(req, res, next) {
        try {
            await recruitmentService.deleteCandidate(req.params.id);

            res.status(200).json({
                success: true,
                message: 'Candidate deleted successfully',
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new RecruitmentController();
