const InternshipApplication = require('./internship-application.model');
const logger = require('../../shared/utils/logger');

/**
 * Save the AI interview report of an internship application.
 * Shared by the HTTP webhook and the Dapr "interview.completed" subscriber.
 */
const saveInternshipReport = async (applicationId, reportData = {}) => {
    const { score, summary, strengths, weaknesses, recommendation, detailedReport, history } = reportData;
    const app = await InternshipApplication.findById(applicationId);

    if (!app) {
        const error = new Error('Candidature non trouvée');
        error.statusCode = 404;
        throw error;
    }

    app.interviewReport = {
        score,
        summary,
        strengths: Array.isArray(strengths) ? strengths : [],
        weaknesses: Array.isArray(weaknesses) ? weaknesses : [],
        recommendation,
        history: history || [],
        detailedReport: detailedReport || {}
    };

    // Calculate total score: 10% CV + 90% Interview
    const cvScore = app.cvAnalysis?.matchingScore || 0;
    app.totalScore = Math.round((cvScore * 0.1) + ((score || 0) * 0.9));

    app.interviewCompletedAt = new Date();
    app.status = recommendation === 'ABANDONED' ? 'INTERVIEW_ABANDONED' : 'INTERVIEW_COMPLETED';

    await app.save();

    logger.info(`Interview report received for internship application ${app._id}: ${score}/100`);
    return app;
};

module.exports = { saveInternshipReport };
