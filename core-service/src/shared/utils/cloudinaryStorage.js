const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const { cloudinary } = require('./cloudinary');

/**
 * Configure Cloudinary Storage for Multer
 * This handles direct uploads to Cloudinary without local buffering.
 * req.file.path will contain the secure HTTPS URL.
 */
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'hr-platform/uploads',
        resource_type: 'auto', // Important for PDF, Word, Excel, Images
        allowed_formats: ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'png', 'jpg', 'jpeg', 'webp'],
        public_id: (req, file) => {
            // Use timestamp + original name (without extension) for public_id
            const name = file.originalname.split('.').slice(0, -1).join('.');
            return `${Date.now()}-${name}`;
        }
    },
});

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'doc', 'xlsx', 'xls', 'png', 'jpg', 'jpeg', 'webp']);
const ALLOWED_MIME_PREFIXES = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument',
    'application/vnd.ms-excel',
    'image/png',
    'image/jpeg',
    'image/webp',
];

const fileFilter = (req, file, cb) => {
    const ext = (file.originalname.split('.').pop() || '').toLowerCase();
    const mimeOk = ALLOWED_MIME_PREFIXES.some((prefix) => (file.mimetype || '').startsWith(prefix));
    if (ALLOWED_EXTENSIONS.has(ext) && mimeOk) {
        return cb(null, true);
    }
    const err = new Error('Unsupported file type');
    err.status = 400;
    return cb(err);
};

const upload = multer({
    storage: storage,
    fileFilter,
    limits: {
        fileSize: parseInt(process.env.MAX_UPLOAD_BYTES) || 10 * 1024 * 1024, // 10 MB
        files: 5,
    },
});

module.exports = upload;
