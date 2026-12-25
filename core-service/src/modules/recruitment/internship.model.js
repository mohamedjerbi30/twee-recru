const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const internshipSchema = new Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    department: {
        type: String,
        required: true,
        enum: ['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations']
    },
    internshipType: {
        type: String,
        required: true,
        enum: ['stage pfe', "stage d'ete", 'stage ouvrier', 'stage ingenieur'],
        default: 'stage pfe'
    },
    description: {
        type: String,
        trim : true
    },
    requiredSkills: [{
        type: String,
        trim: true
    }],
    location: {
        type: String,
        trim: true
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
internshipSchema.index({ status: 1 });
internshipSchema.index({ department: 1 });
internshipSchema.index({ createdAt: -1 });

// Virtual for number of applications
internshipSchema.virtual('applicationsCount', {
    ref: 'InternshipApplication',
    localField: '_id',
    foreignField: 'jobId',
    count: true
});

// Enable virtuals in JSON
internshipSchema.set('toJSON', { virtuals: true });
internshipSchema.set('toObject', { virtuals: true });

const Internship = mongoose.model('Internship', internshipSchema);

module.exports = Internship;
