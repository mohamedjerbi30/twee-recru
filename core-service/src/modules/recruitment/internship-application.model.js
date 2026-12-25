const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const internshipApplicationSchema = new Schema({
    jobId: { type: Schema.Types.ObjectId, ref: 'Internship', required: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    motivation: { type: String, trim: true, maxlength: 2000 },
    cvUrl: { type: String, required: true }, // Cloudinary secure HTTPS URL
    motivationUrl: { type: String }, // Optional Cloudinary HTTPS URL
    status: {
        type: String,
        enum: ['NEW', 'CV_ANALYSIS', 'REVIEWING', 'INTERVIEW', 'INTERVIEW_COMPLETED', 'INTERVIEW_ABANDONED', 'HR_INTERVIEW', 'RETAINED', 'REJECTED', 'ACCEPTED'],
        default: 'NEW'
    },
    internshipDetails: {
        startDate: Date,
        endDate: Date,
        subject: String,
        university: String,
        level: String,
        specialty: String
    },
    cvAnalysis: {
        status: {
            type: String,
            enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED'],
            default: 'PENDING'
        },
        extractedText: String,
        detectedSkills: [String],
        yearsOfExperience: Number,
        education: String,
        matchingScore: {
            type: Number,
            min: 0,
            max: 100
        },
        missingSkills: [String],
        recommendation: {
            type: String,
            enum: ['HIGHLY_QUALIFIED', 'QUALIFIED', 'TO_REVIEW', 'NOT_QUALIFIED']
        },
        softSkills: [String],
        justification: String,
        analyzedAt: Date,
        aiReport: Schema.Types.Mixed 
    },
    totalScore: { type: Number, default: 0 },
    interviewToken: String,
    interviewTokenExpiry: Date,
    interviewScheduledAt: Date,
    interviewCompletedAt: Date,
    interviewMode: {
        type: String,
        enum: ['TEXT', 'VOICE'],
        default: 'VOICE'
    },
    interviewLanguage: {
        type: String,
        enum: ['fr', 'en'],
        default: 'fr'
    },
    interviewReport: {
        score: Number,
        summary: String,
        strengths: [String],
        weaknesses: [String],
        recommendation: {
            type: String,
            enum: ['STRONGLY_RECOMMENDED', 'HIGHLY_RECOMMENDED', 'RECOMMENDED', 'TO_REVIEW', 'NOT_RECOMMENDED', 'ABANDONED']
        },
        justification: String,
        history: Schema.Types.Mixed,
        detailedReport: Schema.Types.Mixed
    },
    appliedAt: { type: Date, default: Date.now },
}, { timestamps: true });

internshipApplicationSchema.index({ email: 1, jobId: 1 });
internshipApplicationSchema.index({ status: 1 });
internshipApplicationSchema.index({ appliedAt: -1 });
internshipApplicationSchema.index({ interviewToken: 1 }, { sparse: true });

internshipApplicationSchema.virtual('fullName').get(function () {
    return `${this.firstName} ${this.lastName}`;
});
internshipApplicationSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('InternshipApplication', internshipApplicationSchema);
