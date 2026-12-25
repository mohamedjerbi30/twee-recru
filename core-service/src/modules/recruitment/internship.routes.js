const express = require('express');
const { cacheResponse } = require('../../shared/middleware/cache');
const router = express.Router();
const crypto = require('crypto');
const authMiddleware = require('../../shared/middleware/auth');
const { isHR, isHRAdmin } = require('../../shared/middleware/rbac');
const Internship = require('./internship.model');
const InternshipApplication = require('./internship-application.model');
const { saveInternshipReport } = require('./internship-report.service');
const logger = require('../../shared/utils/logger');
const path = require('path');
const jwt = require('jsonwebtoken');

const upload = require('../../shared/utils/fileUpload');
const { uploadToCloudinary } = require('../../shared/utils/cloudinary');
const multer = require('multer');
const { aiAgentClient } = require('../../shared/utils/httpClient');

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

// ───── ASYNC CV ANALYSIS ────────────────────────────────────────────────
async function analyzeInternshipCVAsync(appId, internship) {
    try {
        const app = await InternshipApplication.findById(appId);
        if (!app) return;

        app.cvAnalysis = { status: 'IN_PROGRESS' };
        await app.save();

        const response = await aiAgentClient.post('/ai/analyze-cv', {
            cvUrl: app.cvUrl,
            jobDescription: internship.description || '',
            requiredSkills: internship.requiredSkills || [],
            type: 'STAGE',
            candidateName: `${app.firstName} ${app.lastName}`
        });

        const analysisResult = response.data;

        app.cvAnalysis = {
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
        app.totalScore = analysisResult.score * 0.2; // Initial score from CV
        if (app.status === 'NEW') {
            app.status = 'REVIEWING';
        }
        await app.save();
        logger.info(`[DEBUG] CV Analysis completed for Internship App: ${app._id}`);
    } catch (err) {
        logger.error(`CV analysis failed for Internship App ${appId}:`, err);
        try {
            await InternshipApplication.findByIdAndUpdate(appId, {
                'cvAnalysis.status': 'FAILED'
            });
        } catch (e) {
            logger.error('Failed to update stage cvAnalysis status to FAILED', e);
        }
    }
}

// ───── PUBLIC: list OPEN stage offers ─────────────────────────────────────
router.get('/public', async (req, res, next) => {
    try {
        const { department, search } = req.query;
        const query = { status: 'OPEN' };
        if (department) query.department = department;
        if (search) query.$or = [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } }
        ];
        const internships = await Internship.find(query).sort({ createdAt: -1 }).lean();
        res.json({ success: true, data: internships, count: internships.length });
    } catch (e) { next(e); }
});

// ───── PUBLIC: apply for a stage (with CV and optional motivation files) ────────────────────
router.post('/:id/apply', upload.fields([
    { name: 'cv', maxCount: 1 },
    { name: 'motivationFile', maxCount: 1 }
]), async (req, res, next) => {
    try {
        const internship = await Internship.findById(req.params.id);
        if (!internship) return res.status(404).json({ success: false, message: 'Offre non trouvée' });
        if (internship.status !== 'OPEN') return res.status(400).json({ success: false, message: 'Cette offre n\'est plus ouverte' });

        const { firstName, lastName, email, phone, motivation } = req.body;
        if (!firstName || !lastName || !email) {
            return res.status(400).json({ success: false, message: 'Prénom, nom et email sont requis' });
        }

        if (!req.files || !req.files['cv']) {
            return res.status(400).json({ success: false, message: 'Le fichier CV est requis' });
        }

        const cvFile = req.files['cv'][0];
        const motivationDoc = req.files['motivationFile'] ? req.files['motivationFile'][0] : null;

        const emailLower = email.toLowerCase().trim();
        logger.info(`[DEBUG] Internship application check: Email=${emailLower}, JobId=${req.params.id}`);
        const existing = await InternshipApplication.findOne({ email: emailLower, jobId: req.params.id });
        
        if (existing) {
            logger.warn(`[DEBUG] Duplicate Internship Found: MatchID=${existing._id}, MatchJobId=${existing.jobId}`);
            return res.status(409).json({ 
                success: false, 
                message: `Vous avez déjà postulé pour l'offre de stage: ${internship.title}`,
                details: { email: emailLower, jobId: req.params.id, existingJobId: existing.jobId }
            });
        }

        // Explicitly upload to Cloudinary
        let cvUrl = '';
        let motivationUrl = null;

        try {
            logger.info(`[DEBUG] Uploading CV: ${cvFile.originalname}`);
            const cvResult = await uploadToCloudinary(cvFile.buffer, 'cvs', cvFile.originalname);
            cvUrl = cvResult.secure_url;

            if (motivationDoc) {
                logger.info(`[DEBUG] Uploading Motivation: ${motivationDoc.originalname}`);
                const motivResult = await uploadToCloudinary(motivationDoc.buffer, 'cvs', motivationDoc.originalname);
                motivationUrl = motivResult.secure_url;
            }
        } catch (uploadErr) {
            logger.error('[DEBUG] Internship Cloudinary upload failed:', uploadErr);
            return res.status(500).json({ success: false, message: `Erreur Cloudinary: ${uploadErr.message}` });
        }

        try {
            const app = await InternshipApplication.create({
                jobId: req.params.id, 
                firstName, 
                lastName, 
                email: emailLower, 
                phone, 
                motivation, 
                cvUrl,
                motivationUrl
            });

            logger.info(`[DEBUG] Stage application saved: ${app._id}`);
            res.status(201).json({ success: true, message: 'Candidature soumise avec succès', data: app });

            // Trigger AI analysis asynchronously
            analyzeInternshipCVAsync(app._id, internship);
            
        } catch (dbErr) {
            logger.error('[DEBUG] Internship DB Save failed:', dbErr);
            res.status(500).json({ success: false, message: `Erreur BDD: ${dbErr.message}` });
        }
    } catch (e) { 
        logger.error('[DEBUG] Global Internship Apply Catch:', e);
        if (e instanceof multer.MulterError) {
            return res.status(400).json({ success: false, message: `Multer Error: ${e.message}` });
        }
        next(e); 
    }
});

// Receive internship interview report from AI Agent (internal webhook)
router.post('/applications/:id/interview-report', verifyInternalWebhookToken, async (req, res, next) => {
    try {
        const app = await saveInternshipReport(req.params.id, req.body);
        return res.json({ success: true, data: app });
    } catch (e) {
        if (e.statusCode === 404) {
            return res.status(404).json({ success: false, message: e.message });
        }
        return next(e);
    }
});

// ───── AUTH REQUIRED below ─────────────────────────────────────────────────
router.use(authMiddleware);

// List all stage offers (HR)
router.get('/', isHR, async (req, res, next) => {
    try {
        const { status, department, search } = req.query;
        const query = {};
        if (status) query.status = status;
        if (department) query.department = department;
        if (search) query.$or = [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } }
        ];
        const internships = await Internship.find(query).sort({ createdAt: -1 }).lean();
        res.json({ success: true, data: internships, count: internships.length });
    } catch (e) { next(e); }
});

// Create stage offer (HR)
router.post('/', isHR, async (req, res, next) => {
    try {
        const { title, department, description, requiredSkills, location } = req.body;
        if (!title || !department) return res.status(400).json({ success: false, message: 'Titre et département sont requis' });
        const internship = await Internship.create({
            title, department, description, location,
            requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : [],
            status: 'DRAFT',
            createdBy: req.user?.userId || null
        });
        logger.info(`Internship offer created: ${internship.title}`);
        res.status(201).json({ success: true, message: 'Offre de stage créée', data: internship });
    } catch (e) { next(e); }
});

// Change stage offer status
router.patch('/:id/status', isHR, async (req, res, next) => {
    try {
        const { status } = req.body;
        if (!['OPEN', 'CLOSED', 'DRAFT'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Statut invalide' });
        }
        const internship = await Internship.findOneAndUpdate(
            { _id: req.params.id },
            { status, ...(status === 'OPEN' ? { openedAt: new Date() } : {}), ...(status === 'CLOSED' ? { closedAt: new Date() } : {}) },
            { new: true }
        );
        if (!internship) return res.status(404).json({ success: false, message: 'Offre non trouvée' });
        res.json({ success: true, data: internship });
    } catch (e) { next(e); }
});

// Update stage offer (HR)
router.patch('/:id', isHR, async (req, res, next) => {
    try {
        const { title, department, description, requiredSkills, location } = req.body;
        const updateData = {};
        if (title) updateData.title = title;
        if (department) updateData.department = department;
        if (description) updateData.description = description;
        if (location) updateData.location = location;
        if (Array.isArray(requiredSkills)) updateData.requiredSkills = requiredSkills;

        const internship = await Internship.findByIdAndUpdate(
            req.params.id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!internship) return res.status(404).json({ success: false, message: 'Offre non trouvée' });
        
        logger.info(`Internship offer updated: ${internship.title}`);
        res.json({ success: true, message: 'Offre de stage mise à jour', data: internship });
    } catch (e) { next(e); }
});

// Delete stage offer (HR)
router.delete('/:id', isHR, async (req, res, next) => {
    try {
        const internship = await Internship.findByIdAndDelete(req.params.id);
        if (!internship) return res.status(404).json({ success: false, message: 'Offre non trouvée' });
        
        // Also delete associated applications (optional, but cleaner)
        await InternshipApplication.deleteMany({ jobId: req.params.id });

        logger.info(`Internship offer and applications deleted: ${internship.title}`);
        res.json({ success: true, message: 'Offre de stage et candidatures supprimées' });
    } catch (e) { next(e); }
});

// Get applications for a stage offer
router.get('/:id/applications', isHR, async (req, res, next) => {
    try {
        const apps = await InternshipApplication.find({ jobId: req.params.id })
            .sort({ appliedAt: -1 }).lean();
        res.json({ success: true, data: apps, count: apps.length });
    } catch (e) { next(e); }
});

// Get all applications (HR — across all offers)
router.get('/applications/all', isHR, async (req, res, next) => {
    try {
        const { status, search } = req.query;
        const query = {};
        if (status) query.status = status;
        if (search) query.$or = [
            { firstName: { $regex: search, $options: 'i' } },
            { lastName: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
        ];
        const apps = await InternshipApplication.find(query)
            .populate('jobId', 'title department')
            .sort({ appliedAt: -1 }).lean();
        res.json({ success: true, data: apps, count: apps.length });
    } catch (e) { next(e); }
});

// Schedule AI interview for an internship application
router.post('/applications/:id/schedule-interview', isHR, async (req, res, next) => {
    try {
        const app = await InternshipApplication.findById(req.params.id).populate('jobId').exec();
        if (!app) {
            return res.status(404).json({ success: false, message: 'Candidature non trouvée' });
        }

        if (!app.cvAnalysis || app.cvAnalysis.status !== 'COMPLETED') {
            return res.status(400).json({
                success: false,
                message: 'Le CV doit etre analyse avant de planifier un entretien IA'
            });
        }

        const internship = app.jobId;
        if (!internship || typeof internship !== 'object') {
            return res.status(404).json({ success: false, message: 'Offre de stage associee introuvable' });
        }

        const {
            scheduledAt,
            mode = 'VOICE',
            language = 'fr',
            cvFocus = 'SKILLS_FIRST',
            jobDescriptionOverride = '',
            interviewerBrief = ''
        } = req.body || {};

        if (!scheduledAt) {
            return res.status(400).json({ success: false, message: 'La date de planification est requise' });
        }

        const parsedScheduledAt = new Date(scheduledAt);
        if (Number.isNaN(parsedScheduledAt.getTime())) {
            return res.status(400).json({ success: false, message: 'Date de planification invalide' });
        }

        const interviewMode = mode === 'TEXT' ? 'TEXT' : 'VOICE';
        const interviewLanguage = language === 'en' ? 'en' : 'fr';
        const sanitizedCvFocus = ['SKILLS_FIRST', 'EXPERIENCE_FIRST', 'EDUCATION_FIRST'].includes(cvFocus)
            ? cvFocus
            : 'SKILLS_FIRST';
        const sanitizedJobDescription = String(jobDescriptionOverride || '').trim() || String(internship.description || '');
        const sanitizedInterviewerBrief = String(interviewerBrief || '').trim();

        const cvSummary = {
            matchingScore: app.cvAnalysis?.matchingScore,
            detectedSkills: app.cvAnalysis?.detectedSkills || [],
            missingSkills: app.cvAnalysis?.missingSkills || [],
            yearsOfExperience: app.cvAnalysis?.yearsOfExperience,
            education: app.cvAnalysis?.education,
            recommendation: app.cvAnalysis?.recommendation,
            aiReport: app.cvAnalysis?.aiReport || {}
        };

        const token = jwt.sign(
            {
                candidateId: String(app._id),
                email: app.email,
                candidateName: `${app.firstName} ${app.lastName}`,
                jobId: String(internship._id),
                jobTitle: internship.title,
                jobDepartment: internship.department,
                jobDescription: sanitizedJobDescription,
                jobType: 'STAGE',
                requiredSkills: internship.requiredSkills || [],
                preferredSkills: [],
                requiredExperience: 0,
                interviewMode,
                interviewLanguage,
                cvFocus: sanitizedCvFocus,
                interviewerBrief: sanitizedInterviewerBrief,
                cvSummary,
                applicationType: 'INTERNSHIP',
                type: 'interview'
            },
            process.env.JWT_SECRET,
            { expiresIn: '48h' }
        );

        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

        app.interviewToken = token;
        app.interviewTokenExpiry = expiresAt;
        app.interviewScheduledAt = parsedScheduledAt;
        app.interviewMode = interviewMode;
        app.interviewLanguage = interviewLanguage;
        app.status = 'INTERVIEW';

        await app.save();

        const interviewLink = `${process.env.FRONTEND_URL}/interview/${token}`;

        return res.json({
            success: true,
            data: {
                interviewLink,
                scheduledAt: parsedScheduledAt,
                expiresAt,
                mode: interviewMode,
                language: interviewLanguage
            }
        });
    } catch (e) {
        return next(e);
    }
});

// Change application status
router.patch('/applications/:id/status', isHR, async (req, res, next) => {
    try {
        const { status } = req.body;
        const app = await InternshipApplication.findByIdAndUpdate(
            req.params.id, { status }, { new: true }
        );
        if (!app) return res.status(404).json({ success: false, message: 'Candidature non trouvée' });
        res.json({ success: true, data: app });
    } catch (e) { next(e); }
});

// Update application basic info
router.patch('/applications/:id', isHR, async (req, res, next) => {
    try {
        const { firstName, lastName, email, phone, motivation, status, internshipDetails } = req.body;
        const updateData = {};
        if (firstName) updateData.firstName = firstName;
        if (lastName) updateData.lastName = lastName;
        if (email) updateData.email = email.toLowerCase().trim();
        if (phone) updateData.phone = phone;
        if (motivation) updateData.motivation = motivation;
        if (status) updateData.status = status;
        if (internshipDetails) updateData.internshipDetails = internshipDetails;

        const app = await InternshipApplication.findByIdAndUpdate(
            req.params.id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!app) return res.status(404).json({ success: false, message: 'Candidature non trouvée' });
        res.json({ success: true, message: 'Candidature mise à jour', data: app });
    } catch (e) { next(e); }
});

// Delete application
router.delete('/applications/:id', isHR, async (req, res, next) => {
    try {
        const app = await InternshipApplication.findByIdAndDelete(req.params.id);
        if (!app) return res.status(404).json({ success: false, message: 'Candidature non trouvée' });
        res.json({ success: true, message: 'Candidature supprimée' });
    } catch (e) { next(e); }
});

// Stats for dashboard
router.get('/stats/summary', isHR, cacheResponse(), async (req, res, next) => {
    try {
        const [totalOffers, openOffers, totalApps, retained, avgScoreRes] = await Promise.all([
            Internship.countDocuments(),
            Internship.countDocuments({ status: 'OPEN' }),
            InternshipApplication.countDocuments(),
            InternshipApplication.countDocuments({ status: 'RETAINED' }),
            InternshipApplication.aggregate([
                { 
                    $project: { 
                        score: { $ifNull: ["$totalScore", "$cvAnalysis.matchingScore"] } 
                    } 
                },
                { $match: { score: { $exists: true, $ne: null } } },
                { $group: { _id: null, avgScore: { $avg: '$score' } } }
            ])
        ]);
        const avgScore = Math.round(avgScoreRes[0]?.avgScore || 0);
        res.json({ success: true, data: { totalOffers, openOffers, totalApps, retained, avgScore } });
    } catch (e) { next(e); }
});

module.exports = router;
