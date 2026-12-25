const multer = require('multer');

/**
 * Multer Memory Storage - Files are stored in memory as Buffer.
 * Use CloudinaryStorage for direct uploads.
 */
const storage = multer.memoryStorage();

const upload = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB max
    }
});

module.exports = upload;

