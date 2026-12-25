const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const candidateSchema = new Schema({
    // Personal Information
    firstName: {
        type: String,
        required: true,
        trim: true
    },
    lastName: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
    },
    phone: {
        type: String,
        trim: true
    },

    // Application
    jobId: {
        type: Schema.Types.ObjectId,
        ref: 'Job',
        required: true
    },
    appliedAt: {
        type: Date,
        default: Date.now
    },

    // CV Information
    cvUrl: {
        type: String,
        required: true // Cloudinary secure HTTPS URL
    },
    cvFileName: String,

    // CV Analysis by AI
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
        aiReport: Schema.Types.Mixed // Full JSON report from AI
    },
    
    // Weighted final score (20% CV / 80% Interview)
    totalScore: {
        type: Number,
        min: 0,
        max: 100,
        default: 0
    },

    // Recruitment Pipeline
    status: {
        type: String,
        enum: [
            'NEW',                    // CV received
            'CV_ANALYSIS',            // Analysis in progress
            'CV_SCORED',              // CV analyzed
            'INTERVIEW_SCHEDULED',    // Interview scheduled
            'INTERVIEW_IN_PROGRESS',  // Interview ongoing
            'INTERVIEW_COMPLETED',    // AI Interview finished
            'INTERVIEW_ABANDONED',    // AI Interview abandoned
            'HR_INTERVIEW',           // Face-to-face with HR
            'RETAINED',               // Candidate hired
            'REJECTED'                // Candidate rejected
        ],
        default: 'NEW'
    },
    statusHistory: [{
        status: String,
        changedAt: {
            type: Date,
            default: Date.now
        },
        changedBy: String, // 'system' or userId
        note: String
    }],

    // AI Interview
    interviewToken: String, // One-time token
    interviewTokenExpiry: Date,
    interviewScheduledAt: Date,
    interviewStartedAt: Date,
    interviewCompletedAt: Date,
    interviewMode: {
        type: String,
        enum: ['TEXT', 'VOICE'],
        default: 'VOICE'
    },
    interviewLanguage: {
        type: String,
        default: 'fr'
    },
    interviewReport: {
        score: {
            type: Number,
            min: 0,
            max: 100
        },
        summary: String,
        strengths: [String],
        weaknesses: [String],
        recommendation: {
            type: String,
            enum: ['STRONGLY_RECOMMENDED', 'RECOMMENDED', 'TO_REVIEW', 'NOT_RECOMMENDED', 'ABANDONED']
        },
        justification: String,
        history: Schema.Types.Mixed, // Chat transcript [{role, content}]
        detailedReport: Schema.Types.Mixed // Full JSON report
    },

    // HR Notes
    notes: [{
        content: String,
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'User'
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],

    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Indexes
candidateSchema.index({ email: 1 });
candidateSchema.index({ jobId: 1, status: 1 });
candidateSchema.index({ 'cvAnalysis.matchingScore': -1 });
candidateSchema.index({ appliedAt: -1 });
candidateSchema.index({ interviewToken: 1 }, { sparse: true });

// Virtual for full name
candidateSchema.virtual('fullName').get(function () {
    return `${this.firstName} ${this.lastName}`;
});

// Method to add status change
candidateSchema.methods.changeStatus = function (newStatus, changedBy, note) {
    this.status = newStatus;
    this.statusHistory.push({
        status: newStatus,
        changedAt: new Date(),
        changedBy: changedBy || 'system',
        note: note || ''
    });
};

// Enable virtuals in JSON
candidateSchema.set('toJSON', { virtuals: true });
candidateSchema.set('toObject', { virtuals: true });

const Candidate = mongoose.model('Candidate', candidateSchema);

module.exports = Candidate;
