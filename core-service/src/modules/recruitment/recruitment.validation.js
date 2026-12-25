const Joi = require('joi');

/**
 * Validation schemas for Recruitment module
 */

// Create job validation
const createJobSchema = Joi.object({
    title: Joi.string().required().trim().min(3).max(200),
    type: Joi.string().required().valid('EMBAUCHE'),
    department: Joi.string().required().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'),
    description: Joi.string().optional().trim().max(2000),
    responsibilities: Joi.array().optional().items(Joi.string().trim()),
    requiredSkills: Joi.array().optional().items(Joi.string().trim()),
    preferredSkills: Joi.array().optional().items(Joi.string().trim()),
    requiredExperience: Joi.number().optional().min(0),
    contractType: Joi.string().optional().valid('CDI', 'CDD'),
    location: Joi.string().optional().trim(),
    salaryRange: Joi.object({
        min: Joi.number().min(0).optional(),
        max: Joi.number().min(0).optional(),
        currency: Joi.string().optional().default('TND')
    }).optional()
});

// Update job validation
const updateJobSchema = Joi.object({
    title: Joi.string().optional().trim().min(3).max(200),
    type: Joi.string().optional().valid('EMBAUCHE'),
    department: Joi.string().optional().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'),
    description: Joi.string().optional().trim().max(2000),
    responsibilities: Joi.array().optional().items(Joi.string().trim()),
    requiredSkills: Joi.array().optional().items(Joi.string().trim()),
    preferredSkills: Joi.array().optional().items(Joi.string().trim()),
    requiredExperience: Joi.number().optional().min(0),
    contractType: Joi.string().optional().valid('CDI', 'CDD'),
    location: Joi.string().optional().trim(),
    salaryRange: Joi.object({
        min: Joi.number().min(0).optional(),
        max: Joi.number().min(0).optional(),
        currency: Joi.string().optional()
    }).optional()
}).min(1);

// Change job status validation
const changeJobStatusSchema = Joi.object({
    status: Joi.string().required().valid('OPEN', 'CLOSED')
});

// Apply for job validation (multipart form data)
const applyForJobSchema = Joi.object({
    firstName: Joi.string().required().trim().min(2).max(50),
    lastName: Joi.string().required().trim().min(2).max(50),
    email: Joi.string().required().email().lowercase(),
    phone: Joi.string().optional().trim().allow(''),
    jobId: Joi.string().required().regex(/^[0-9a-fA-F]{24}$/)
});

// Change candidate status validation
const changeCandidateStatusSchema = Joi.object({
    status: Joi.string().required().valid(
        'NEW', 'CV_ANALYSIS', 'CV_SCORED', 'INTERVIEW_SCHEDULED',
        'INTERVIEW_IN_PROGRESS', 'INTERVIEW_COMPLETED', 'RETAINED', 'REJECTED'
    ),
    note: Joi.string().optional().trim().max(500)
});

// Update candidate basic info validation
const updateCandidateSchema = Joi.object({
    firstName: Joi.string().optional().trim().min(2).max(50),
    lastName: Joi.string().optional().trim().min(2).max(50),
    email: Joi.string().optional().email().lowercase(),
    phone: Joi.string().optional().trim().allow('')
}).min(1);

// Schedule interview validation
const scheduleInterviewSchema = Joi.object({
    scheduledAt: Joi.date().required().greater('now'),
    mode: Joi.string().optional().valid('TEXT', 'VOICE').default('VOICE'),
    language: Joi.string().optional().valid('fr', 'en').default('fr'),
    cvFocus: Joi.string().optional().valid('SKILLS_FIRST', 'EXPERIENCE_FIRST', 'EDUCATION_FIRST').default('SKILLS_FIRST'),
    jobDescriptionOverride: Joi.string().optional().trim().max(2000).allow(''),
    interviewerBrief: Joi.string().optional().trim().max(1200).allow('')
});

const internalWebhookHeaderSchema = Joi.object({
    'x-internal-token': Joi.string().required()
}).unknown(true);

// Interview report validation (webhook from AI Agent)
const interviewReportSchema = Joi.object({
    score: Joi.number().required().min(0).max(100),
    summary: Joi.string().required().trim(),
    strengths: Joi.array().required().items(Joi.string().trim()),
    weaknesses: Joi.array().required().items(Joi.string().trim()),
    recommendation: Joi.string().required().valid('STRONGLY_RECOMMENDED', 'RECOMMENDED', 'TO_REVIEW', 'NOT_RECOMMENDED', 'ABANDONED'),
    detailedReport: Joi.object().optional()
});

// Add note validation
const addNoteSchema = Joi.object({
    content: Joi.string().required().trim().min(1).max(1000)
});

// Query params validation
const listCandidatesQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    jobId: Joi.string().optional().regex(/^[0-9a-fA-F]{24}$/),
    status: Joi.string().optional().valid(
        'NEW', 'CV_ANALYSIS', 'CV_SCORED', 'INTERVIEW_SCHEDULED',
        'INTERVIEW_IN_PROGRESS', 'INTERVIEW_COMPLETED', 'RETAINED', 'REJECTED'
    ),
    minScore: Joi.number().optional().min(0).max(100)
});

const listJobsQuerySchema = Joi.object({
    status: Joi.string().optional().valid('DRAFT', 'OPEN', 'CLOSED'),
    type: Joi.string().optional().valid('EMBAUCHE'),
    department: Joi.string().optional().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations')
});

module.exports = {
    createJobSchema,
    updateJobSchema,
    changeJobStatusSchema,
    applyForJobSchema,
    changeCandidateStatusSchema,
    updateCandidateSchema,
    scheduleInterviewSchema,
    internalWebhookHeaderSchema,
    interviewReportSchema,
    addNoteSchema,
    listCandidatesQuerySchema,
    listJobsQuerySchema
};
