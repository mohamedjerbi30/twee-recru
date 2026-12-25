const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const teamBuildingSchema = new Schema({
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    type: {
        type: String,
        enum: ['TEAMBUILDING', 'INTEGRATION'],
        default: 'TEAMBUILDING'
    },
    location: { type: String, trim: true },
    date: { type: Date },
    maxParticipants: { type: Number, min: 1, default: 50 },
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

teamBuildingSchema.index({ status: 1 });
teamBuildingSchema.index({ type: 1 });
teamBuildingSchema.index({ date: 1 });

// Virtual — number of enrolled participants
teamBuildingSchema.virtual('participantCount').get(function () {
    return this.participants ? this.participants.length : 0;
});
teamBuildingSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('TeamBuilding', teamBuildingSchema);
