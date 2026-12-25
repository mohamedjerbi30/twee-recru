const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const documentSchema = new Schema({
    name: { type: String, required: true, trim: true },
    type: {
        type: String,
        enum: ['PDF', 'EXCEL', 'WORD', 'PPT', 'IMAGE', 'OTHER'],
        default: 'PDF'
    },
    storageType: {
        type: String,
        enum: ['LINK', 'UPLOAD'],
        required: true
    },
    url: { type: String, trim: true },       // for LINK type
    filePath: { type: String, trim: true },  // for UPLOAD type
    fileSize: { type: Number },              // bytes, for UPLOAD type
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    description: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true });

documentSchema.index({ type: 1 });
documentSchema.index({ storageType: 1 });
documentSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Document', documentSchema);
