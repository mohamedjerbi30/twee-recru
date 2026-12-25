const Job = require('./job.model');
const Candidate = require('./candidate.model');
const logger = require('../../shared/utils/logger');
const { aiAgentClient } = require('../../shared/utils/httpClient');
const { uploadToCloudinary } = require('../../shared/utils/cloudinary');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

/**
 * Recruitment Service - Business logic
 */
class RecruitmentService {
    // ============= JOBS =============

    /**
     * Get all jobs with filters
     */
    async getJobs(queryParams) {
        const { status, type, department } = queryParams;

        const query = {};
        if (status) query.status = status;
        if (type) query.type = type;
        if (department) query.department = department;

        const jobs = await Job.find(query)
            .sort({ createdAt: -1 })
            .populate('createdBy', 'firstName lastName email')
            .lean();

        return jobs;
    }

    /**
     * Get job by ID
     */
    async getJobById(id) {
        const job = await Job.findById(id)
            .populate('createdBy', 'firstName lastName email')
            .lean();

        if (!job) {
            const error = new Error('Job not found');
            error.statusCode = 404;
            throw error;
        }

        // Get candidates count
        const candidatesCount = await Candidate.countDocuments({ jobId: id });
        job.candidatesCount = candidatesCount;

        return job;
    }

    /**
     * Create job
     */
    async createJob(jobData, userId) {
        const job = new Job({
            ...jobData,
            createdBy: userId
        });

        await job.save();
        logger.info(`Job created: ${job.title} (${job._id})`);

        return job.toObject();
    }

    /**
     * Update job
     */
    async updateJob(id, updateData) {
        const job = await Job.findByIdAndUpdate(
            id,
            { ...updateData, updatedAt: new Date() },
            { new: true, runValidators: true }
        );

        if (!job) {
            const error = new Error('Job not found');
            error.statusCode = 404;
            throw error;
        }

        logger.info(`Job updated: ${job._id}`);
        return job.toObject();
    }

    /**
     * Delete job
     */
    async deleteJob(id) {
        const job = await Job.findByIdAndDelete(id);
        if (!job) {
            const error = new Error('Job not found');
            error.statusCode = 404;
            throw error;
        }
        logger.info(`Job deleted: ${job._id}`);
        return { message: 'Job deleted successfully' };
    }

    /**
     * Change job status (OPEN/CLOSED)
     */
    async changeJobStatus(id, status) {
        const job = await Job.findById(id);

        if (!job) {
            const error = new Error('Job not found');
            error.statusCode = 404;
            throw error;
        }

        job.status = status;
        if (status === 'OPEN' && !job.openedAt) {
            job.openedAt = new Date();
        } else if (status === 'CLOSED' && !job.closedAt) {
            job.closedAt = new Date();
        }

        await job.save();
        logger.info(`Job status changed to ${status}: ${job._id}`);

        return job.toObject();
    }

    // ============= CANDIDATES =============

    /**
     * Apply for job (with CV upload)
     */
    async applyForJob(applicationData, cvFile) {
        const { firstName, lastName, email, phone, jobId } = applicationData;

        // Check if job exists and is open
        const job = await Job.findById(jobId);
        if (!job) {
            const error = new Error('Job not found');
            error.statusCode = 404;
            throw error;
        }

        if (job.status !== 'OPEN') {
            const error = new Error('This job is not accepting applications');
            error.statusCode = 400;
            throw error;
        }

        const emailLower = email.toLowerCase().trim();
        logger.info(`[DEBUG] Recruitment application check: Email=${emailLower}, JobId=${jobId}`);
        const existingApplication = await Candidate.findOne({ email: emailLower, jobId });
        
        if (existingApplication) {
            logger.warn(`[DEBUG] Duplicate Recruitment Found: MatchID=${existingApplication._id}, MatchJobId=${existingApplication.jobId}`);
            const error = new Error(`Vous avez déjà postulé pour l'offre: ${job.title}`);
            error.statusCode = 409;
            error.details = { email: emailLower, jobId: jobId, existingJobId: existingApplication.jobId };
            throw error;
        }

        // Upload CV to Cloudinary explicitly
        let cvUrl = '';
        if (cvFile && cvFile.buffer) {
            try {
                logger.info(`[DEBUG] Recruitment CV Upload starting: ${cvFile.originalname}`);
                const result = await uploadToCloudinary(cvFile.buffer, 'cvs', cvFile.originalname);
                cvUrl = result.secure_url;
                logger.info(`[DEBUG] Recruitment CV Upload success: ${cvUrl}`);
            } catch (uploadErr) {
                logger.error('[DEBUG] Cloudinary upload failed in recruitment service:', uploadErr);
                const error = new Error(`Cloudinary Error: ${uploadErr.message}`);
                error.statusCode = 500;
                throw error;
            }
        } else {
            logger.warn('[DEBUG] CV file buffer is missing');
            const error = new Error('Le fichier CV est manquant ou vide');
            error.statusCode = 400;
            throw error;
        }

        // Create candidate
        try {
            const candidate = new Candidate({
                firstName,
                lastName,
                email: email.toLowerCase().trim(),
                phone,
                jobId,
                cvUrl, // Cloudinary secure HTTPS URL
                cvFileName: cvFile.originalname,
                status: 'NEW'
            });

            candidate.statusHistory.push({
                status: 'NEW',
                changedBy: 'system',
                note: 'Candidature soumise via plateforme'
            });

            await candidate.save();
            logger.info(`[DEBUG] Candidate saved to DB: ${candidate._id}`);
            
            // Trigger CV analysis asynchronously
            this.analyzeCVAsync(candidate._id, job);

            return candidate.toObject();
        } catch (dbErr) {
            logger.error('[DEBUG] Candidate DB Save failed:', dbErr);
            const error = new Error(`DB Error: ${dbErr.message}`);
            error.statusCode = 500;
            throw error;
        }
    }

    /**
     * Analyze CV with AI Agent (async)
     */
    async analyzeCVAsync(candidateId, job) {
        try {
            const candidate = await Candidate.findById(candidateId);

            // Update status to IN_PROGRESS
            candidate.cvAnalysis.status = 'IN_PROGRESS';
            candidate.changeStatus('CV_ANALYSIS', 'system', 'AI analysis started');
            await candidate.save();

            // Call AI Agent Service
            const response = await aiAgentClient.post('/ai/analyze-cv', {
                cvUrl: candidate.cvUrl,
                jobDescription: job.description,
                requiredSkills: job.requiredSkills,
                type: job.type,
                candidateName: `${candidate.firstName} ${candidate.lastName}`
            });

            const analysisResult = response.data;

            // Update candidate with analysis results
            candidate.cvAnalysis = {
                status: 'COMPLETED',
                extractedText: analysisResult.extractedText,
                detectedSkills: analysisResult.detectedSkills,
                softSkills: analysisResult.softSkills || [],
                yearsOfExperience: analysisResult.yearsOfExperience,
                education: analysisResult.education || '',
                matchingScore: analysisResult.score,
                missingSkills: analysisResult.missingSkills,
                recommendation: analysisResult.recommendation,
                justification: analysisResult.justification,
                analyzedAt: new Date(),
                aiReport: analysisResult.aiReport || {}
            };

            // Before interview, total score is just the CV score (scaled or 0)
            candidate.totalScore = analysisResult.score * 0.2; // 20% of potential total if ITW is missing? No, let's keep it 0 or just CV score. 
            // User said: "on fait la totale 20% pour cv et 80% pour interview". 
            // Let's set it to analysisResult.score for now so they see something on dashboard.

            candidate.changeStatus('CV_SCORED', 'system', `CV scored: ${analysisResult.score}/100`);
            await candidate.save();

            logger.info(`CV analysis completed for candidate ${candidate._id}: ${analysisResult.score}/100`);

            // TODO: Send notification to HR if score > 70

        } catch (error) {
            logger.error(`CV analysis failed for candidate ${candidateId}:`, error);

            // Update candidate with failed status
            const candidate = await Candidate.findById(candidateId);
            if (candidate) {
                candidate.cvAnalysis.status = 'FAILED';
                candidate.changeStatus('NEW', 'system', 'CV analysis failed');
                await candidate.save();
            }
        }
    }

    /**
     * Get candidates with filters
     */
    async getCandidates(queryParams) {
        const {
            page = 1,
            limit = 20,
            jobId,
            status,
            minScore
        } = queryParams;

        const skip = (page - 1) * limit;

        const query = {};
        if (jobId) query.jobId = jobId;
        if (status) query.status = status;
        if (minScore) query['cvAnalysis.matchingScore'] = { $gte: parseInt(minScore) };

        const [candidates, total] = await Promise.all([
            Candidate.find(query)
                .populate('jobId', 'title type department')
                .skip(skip)
                .limit(limit)
                .sort({ appliedAt: -1 })
                .lean(),
            Candidate.countDocuments(query)
        ]);

        return {
            data: candidates,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        };
    }

    /**
     * Get candidate by ID
     */
    async getCandidateById(id) {
        const candidate = await Candidate.findById(id)
            .populate('jobId')
            .populate('notes.createdBy', 'firstName lastName')
            .lean();

        if (!candidate) {
            const error = new Error('Candidate not found');
            error.statusCode = 404;
            throw error;
        }

        return candidate;
    }

    /**
     * Change candidate status
     */
    async changeCandidateStatus(id, status, userId, note) {
        const candidate = await Candidate.findById(id);

        if (!candidate) {
            const error = new Error('Candidate not found');
            error.statusCode = 404;
            throw error;
        }

        candidate.changeStatus(status, userId, note);
        await candidate.save();

        logger.info(`Candidate ${id} status changed to ${status}`);
        return candidate.toObject();
    }

    /**
     * Schedule interview
     */
    async scheduleInterview(id, scheduledAt, options = {}) {
        const candidate = await Candidate.findById(id);

        if (!candidate) {
            const error = new Error('Candidate not found');
            error.statusCode = 404;
            throw error;
        }

        const job = await Job.findById(candidate.jobId).lean();
        if (!job) {
            const error = new Error('Associated job not found for candidate');
            error.statusCode = 404;
            throw error;
        }

        const interviewMode = options.mode || 'VOICE';
        const interviewLanguage = options.language || 'fr';
        const cvFocus = options.cvFocus || 'SKILLS_FIRST';
        const jobDescriptionOverride = (options.jobDescriptionOverride || '').trim();
        const interviewerBrief = (options.interviewerBrief || '').trim();
        const interviewJobDescription = jobDescriptionOverride || job.description || '';

        const cvSummary = {
            matchingScore: candidate.cvAnalysis?.matchingScore,
            detectedSkills: candidate.cvAnalysis?.detectedSkills || [],
            missingSkills: candidate.cvAnalysis?.missingSkills || [],
            yearsOfExperience: candidate.cvAnalysis?.yearsOfExperience,
            education: candidate.cvAnalysis?.education,
            recommendation: candidate.cvAnalysis?.recommendation,
            aiReport: candidate.cvAnalysis?.aiReport || {}
        };

        // Generate one-time token (valid for 48h)
        const token = jwt.sign(
            {
                candidateId: id,
                email: candidate.email,
                candidateName: `${candidate.firstName} ${candidate.lastName}`,
                jobId: String(job._id),
                jobTitle: job.title,
                jobDepartment: job.department,
                jobDescription: interviewJobDescription,
                jobType: job.type,
                requiredSkills: job.requiredSkills || [],
                preferredSkills: job.preferredSkills || [],
                requiredExperience: job.requiredExperience,
                interviewMode,
                interviewLanguage,
                cvFocus,
                interviewerBrief,
                cvSummary,
                type: 'interview'
            },
            process.env.JWT_SECRET,
            { expiresIn: '48h' }
        );

        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

        candidate.interviewToken = token;
        candidate.interviewTokenExpiry = expiresAt;
        candidate.interviewScheduledAt = scheduledAt;
        candidate.interviewMode = interviewMode;
        candidate.interviewLanguage = interviewLanguage;
        candidate.changeStatus('INTERVIEW_SCHEDULED', 'system', 'Interview scheduled');

        await candidate.save();

        const interviewLink = `${process.env.FRONTEND_URL}/interview/${token}`;

        logger.info(`Interview scheduled for candidate ${id}`);

        // TODO: Send email to candidate with interview link

        return {
            candidate: candidate.toObject(),
            token,
            expiresAt,
            interviewLink
        };
    }

    /**
     * Receive interview report from AI Agent (webhook)
     */
    async receiveInterviewReport(id, reportData) {
        const candidate = await Candidate.findById(id);

        if (!candidate) {
            const error = new Error('Candidate not found');
            error.statusCode = 404;
            throw error;
        }

        candidate.interviewReport = {
            score: reportData.score,
            summary: reportData.summary,
            strengths: reportData.strengths,
            weaknesses: reportData.weaknesses,
            recommendation: reportData.recommendation,
            justification: reportData.detailedReport?.detailed_analysis?.justification || reportData.justification || '',
            history: reportData.history || [],
            detailedReport: reportData.detailedReport || {}
        };

        // Final weighted score: 10% CV + 90% Interview
        const cvScore = candidate.cvAnalysis?.matchingScore || 0;
        const interviewScore = reportData.score || 0;
        candidate.totalScore = Math.round((cvScore * 0.1) + (interviewScore * 0.9));

        candidate.interviewCompletedAt = new Date();
        const finalStatus = reportData.recommendation === 'ABANDONED' ? 'INTERVIEW_ABANDONED' : 'INTERVIEW_COMPLETED';
        candidate.changeStatus(finalStatus, 'system', `Interview ${reportData.recommendation === 'ABANDONED' ? 'abandoned' : 'score'}: ${reportData.score}/100`);

        await candidate.save();

        logger.info(`Interview report received for candidate ${id}: ${reportData.score}/100`);

        // TODO: Send notification to HR

        return candidate.toObject();
    }

    /**
     * Add note to candidate
     */
    async addNote(id, content, userId) {
        const candidate = await Candidate.findById(id);

        if (!candidate) {
            const error = new Error('Candidate not found');
            error.statusCode = 404;
            throw error;
        }

        candidate.notes.push({
            content,
            createdBy: userId,
            createdAt: new Date()
        });

        await candidate.save();
        logger.info(`Note added to candidate ${id}`);

        return candidate.toObject();
    }

    /**
     * Get recruitment pipeline (Kanban view)
     */
    async getPipeline(jobId = null) {
        const query = jobId ? { jobId } : {};

        const candidates = await Candidate.find(query)
            .populate('jobId', 'title type')
            .lean();

        // Group by status
        const pipeline = {
            NEW: [],
            CV_SCORED: [],
            INTERVIEW_SCHEDULED: [],
            INTERVIEW_COMPLETED: [],
            RETAINED: [],
            REJECTED: []
        };

        candidates.forEach(candidate => {
            if (pipeline[candidate.status]) {
                pipeline[candidate.status].push(candidate);
            }
        });

        return pipeline;
    }

    /**
     * Get recruitment statistics
     */
    async getStatistics(queryParams) {
        const { jobId, startDate, endDate } = queryParams;

        const query = {};
        if (jobId) query.jobId = jobId;
        if (startDate || endDate) {
            query.appliedAt = {};
            if (startDate) query.appliedAt.$gte = new Date(startDate);
            if (endDate) query.appliedAt.$lte = new Date(endDate);
        }

        const [
            totalCandidates,
            byStatus,
            avgScore,
            topSkills,
            openJobs
        ] = await Promise.all([
            Candidate.countDocuments(query),

            Candidate.aggregate([
                { $match: query },
                { $group: { _id: '$status', count: { $sum: 1 } } }
            ]),

            Candidate.aggregate([
                { $match: query },
                { 
                    $project: { 
                        score: { $ifNull: ["$totalScore", "$cvAnalysis.matchingScore"] } 
                    } 
                },
                { $match: { score: { $exists: true, $ne: null } } },
                { $group: { _id: null, avgScore: { $avg: '$score' } } }
            ]),

            Candidate.aggregate([
                { $match: query },
                { $unwind: '$cvAnalysis.detectedSkills' },
                { $group: { _id: '$cvAnalysis.detectedSkills', frequency: { $sum: 1 } } },
                { $sort: { frequency: -1 } },
                { $limit: 10 }
            ]),
            Job.countDocuments({ status: 'OPEN' })
        ]);

        return {
            totalCandidates,
            openJobs,
            byStatus: byStatus.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            averageScore: avgScore[0]?.avgScore || 0,
            topSkills: topSkills.map(skill => ({
                skill: skill._id,
                frequency: skill.frequency
            }))
        };
    }

    /**
     * Update candidate basic info
     */
    async updateCandidate(id, updateData) {
        const candidate = await Candidate.findByIdAndUpdate(
            id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!candidate) {
            const error = new Error('Candidate not found');
            error.statusCode = 404;
            throw error;
        }

        logger.info(`Candidate ${id} updated: ${Object.keys(updateData).join(', ')}`);
        return candidate.toObject();
    }

    /**
     * Delete candidate
     */
    async deleteCandidate(id) {
        const candidate = await Candidate.findByIdAndDelete(id);

        if (!candidate) {
            const error = new Error('Candidate not found');
            error.statusCode = 404;
            throw error;
        }

        logger.info(`Candidate ${id} deleted`);
        return { id, success: true };
    }
}

module.exports = new RecruitmentService();
