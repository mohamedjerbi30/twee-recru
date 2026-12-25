const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const jobSchema = new Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    type: {
        type: String,
        enum: ['EMBAUCHE'],
        required: true,
        default: 'EMBAUCHE'
    },
    department: {
        type: String,
        required: true,
        enum: ['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations']
    },
    description: {
        type: String,
        trim: true
    },
    responsibilities: [{
        type: String,
        trim: true
    }],
    requiredSkills: [{
        type: String,
        trim: true
    }],
    preferredSkills: [{
        type: String,
        trim: true
    }],
    requiredExperience: {
        type: Number, // Years
        min: 0,
        default: 0
    },
    contractType: {
        type: String,
        enum: ['CDI', 'CDD', 'Stage']
    },
    location: {
        type: String,
        trim: true
    },
    salaryRange: {
        min: { type: Number, min: 0 },
        max: { type: Number, min: 0 },
        currency: {
            type: String,
            default: 'TND',
            uppercase: true
        }
    },
    status: {
        type: String,
        enum: ['DRAFT', 'OPEN', 'CLOSED'],
        default: 'DRAFT'
    },
    openedAt: Date,
    closedAt: Date,
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    },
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
jobSchema.index({ status: 1, type: 1 });
jobSchema.index({ department: 1 });
jobSchema.index({ createdAt: -1 });

// Virtual for number of candidates
jobSchema.virtual('candidatesCount', {
    ref: 'Candidate',
    localField: '_id',
    foreignField: 'jobId',
    count: true
});

// Enable virtuals in JSON
jobSchema.set('toJSON', { virtuals: true });
jobSchema.set('toObject', { virtuals: true });

const Job = mongoose.model('Job', jobSchema);

module.exports = Job;
