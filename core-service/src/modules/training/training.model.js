const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const trainingSchema = new Schema({
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    trainer: { type: String, trim: true },
    location: { type: String, trim: true },
    startDate: { type: Date },
    endDate: { type: Date },
    maxParticipants: { type: Number, min: 1, default: 30 },
    sessionsCount: { type: Number, min: 1, default: 1 },
    status: {
        type: String,
        enum: ['UPCOMING', 'OPEN', 'CLOSED', 'COMPLETED'],
        default: 'UPCOMING'
    },
    participants: [{
        employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
        enrolledAt: { type: Date, default: Date.now }
    }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

trainingSchema.index({ status: 1 });
trainingSchema.index({ startDate: 1 });

// Virtual — number of enrolled participants
trainingSchema.virtual('participantCount').get(function () {
    return this.participants ? this.participants.length : 0;
});
trainingSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Training', trainingSchema);
