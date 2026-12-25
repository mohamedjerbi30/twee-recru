const cloudinary = require('cloudinary').v2;
const streamifier = require('streamifier');
const logger = require('./logger');

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});


/**
 * Upload a completely buffered file to Cloudinary via streams
 * @param {Buffer} buffer - File buffer from multer memory storage
 * @param {string} folder - Folder name in Cloudinary (e.g. 'cvs', 'documents')
 * @param {string} originalName - Original filename (to hint format, etc.)
 * @returns {Promise<Object>} - The Cloudinary upload result object
 */
const uploadToCloudinary = (buffer, folder, originalName) => {
    return new Promise((resolve, reject) => {
        logger.info(`[DEBUG] Attempting upload: ${originalName}`);
        
        // Use very simple options first to rule out parameter issues
        const uploadOptions = {
            resource_type: 'auto',
            folder: `hr-platform/${folder}`,
            // Removing public_id and use_filename to see if special characters in names caused the 401
        };

        const uploadStream = cloudinary.uploader.upload_stream(
            uploadOptions,
            (error, result) => {
                if (error) {
                    logger.error(`[DEBUG] Cloudinary Raw Error:`, JSON.stringify(error, null, 2));
                    return reject(error);
                }
                logger.info(`[DEBUG] Upload Success: ${result.secure_url}`);
                resolve(result);
            }
        );

        streamifier.createReadStream(buffer).pipe(uploadStream);
    });
};

/**
 * Upload multiple files locally buffered
 * @param {Array<Express.Multer.File>} files - array of multer file objects
 * @param {string} folder
 */
const uploadMultipleToCloudinary = async (files, folder) => {
    const uploadPromises = files.map(file => uploadToCloudinary(file.buffer, folder, file.originalname));
    return Promise.all(uploadPromises);
};

module.exports = {
    cloudinary,
    uploadToCloudinary,
    uploadMultipleToCloudinary
};
