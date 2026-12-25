const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const employeeSchema = new Schema({
    employeeId: {
        type: String,
        // Format: EMP-YYYY-XXXX (auto-generated in pre-save)
    },
    personalInfo: {
        firstName: { type: String, required: true, trim: true },
        lastName: { type: String, required: true, trim: true },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
        },
        phone: { type: String, trim: true },
        dateOfBirth: Date,
        address: { type: String, trim: true }
    },
    professionalInfo: {
        position: { type: String, required: true, trim: true },
        department: {
            type: String,
            enum: ['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'],
            required: true
        },
        startDate: { type: Date, required: true },
        contractType: {
            type: String,
            enum: ['CDI', 'CDD', 'Stage', 'Freelance'],
            default: 'CDI'
        },
        status: {
            type: String,
            enum: ['ACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED'],
            default: 'ACTIVE'
        },
        salary: { type: Number, min: 0 }, // Optional, sensitive data
        managerId: { type: Schema.Types.ObjectId, ref: 'Employee' } // Hierarchy
    },
    skills: {
        technical: [{
            name: { type: String, required: true, trim: true },
            level: { type: Number, min: 1, max: 5 }, // 1=Beginner, 5=Expert
            lastUpdated: { type: Date, default: Date.now }
        }],
        softSkills: [{
            name: { type: String, required: true, trim: true },
            level: { type: Number, min: 1, max: 5 },
            lastUpdated: { type: Date, default: Date.now }
        }],
        languages: [{
            language: { type: String, required: true, trim: true },
            level: {
                type: String,
                enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
            },
            lastUpdated: { type: Date, default: Date.now }
        }]
    },
    contractHistory: [{
        type: {
            type: String,
            enum: ['INITIAL', 'PROMOTION', 'TRANSFER', 'RENEWAL', 'MODIFICATION'],
            required: true
        },
        position: String,
        department: String,
        effectiveDate: { type: Date, required: true },
        description: String,
        documentUrl: String // Link to GridFS or MinIO
    }],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
}, {
    timestamps: true, // Automatically manage createdAt and updatedAt
});

// Indexes for fast queries
employeeSchema.index({ employeeId: 1 }, { unique: true, sparse: true });
employeeSchema.index({ 'professionalInfo.department': 1 });
employeeSchema.index({ 'professionalInfo.status': 1 });
employeeSchema.index({ 'personalInfo.firstName': 'text', 'personalInfo.lastName': 'text', 'personalInfo.email': 'text' });

// Pre-save middleware to auto-generate employeeId
employeeSchema.pre('save', async function (next) {
    if (!this.employeeId) {
        const year = new Date().getFullYear();
        const count = await mongoose.model('Employee').countDocuments();
        const sequence = String(count + 1).padStart(4, '0');
        this.employeeId = `EMP-${year}-${sequence}`;
    }
    next();
});

// Virtual for full name
employeeSchema.virtual('fullName').get(function () {
    return `${this.personalInfo.firstName} ${this.personalInfo.lastName}`;
});

// Enable virtuals in JSON output
employeeSchema.set('toJSON', { virtuals: true });
employeeSchema.set('toObject', { virtuals: true });

const Employee = mongoose.model('Employee', employeeSchema);

module.exports = Employee;
