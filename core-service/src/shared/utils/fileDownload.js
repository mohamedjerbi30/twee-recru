const mongoose = require('mongoose');
const { getGridFSBucket } = require('../config/gridfs');
const logger = require('./logger');
const crypto = require('crypto');

/**
 * Generate pre-signed URL for file download from GridFS
 * @param {string} fileId - GridFS file ID
 * @param {number} expiresIn - Expiration time in seconds (default: 1 hour)
 * @returns {Object} - { downloadUrl, expiresAt }
 */
const generateDownloadUrl = (fileId, expiresIn = 3600) => {
    // Generate a temporary token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + expiresIn * 1000);

    // In a real implementation, store this token in Redis with expiration
    // For now, we'll use a simple URL structure
    const downloadUrl = `${process.env.APP_URL || 'http://localhost:3005'}/api/v1/files/download/${fileId}?token=${token}`;

    return {
        downloadUrl,
        expiresAt,
        token
    };
};

/**
 * Get file from GridFS by ID
 * @param {string} fileId - GridFS file ID
 * @returns {Stream} - Readable stream
 */
const getFileStream = async (fileId) => {
    try {
        const gridFSBucket = getGridFSBucket();

        if (!gridFSBucket) {
            throw new Error('GridFS not initialized');
        }

        const objectId = new mongoose.Types.ObjectId(fileId);

        // Check if file exists
        const files = await gridFSBucket.find({ _id: objectId }).toArray();
        if (files.length === 0) {
            const error = new Error('File not found');
            error.statusCode = 404;
            throw error;
        }

        const file = files[0];
        const downloadStream = gridFSBucket.openDownloadStream(objectId);

        return {
            stream: downloadStream,
            metadata: file
        };
    } catch (error) {
        logger.error('Error retrieving file from GridFS:', error);
        throw error;
    }
};

/**
 * Delete file from GridFS
 * @param {string} fileId - GridFS file ID
 */
const deleteFile = async (fileId) => {
    try {
        const gridFSBucket = getGridFSBucket();

        if (!gridFSBucket) {
            throw new Error('GridFS not initialized');
        }

        const objectId = new mongoose.Types.ObjectId(fileId);
        await gridFSBucket.delete(objectId);

        logger.info(`File deleted from GridFS: ${fileId}`);
    } catch (error) {
        logger.error('Error deleting file from GridFS:', error);
        throw error;
    }
};

/**
 * Get file metadata
 * @param {string} fileId - GridFS file ID
 * @returns {Object} - File metadata
 */
const getFileMetadata = async (fileId) => {
    try {
        const gridFSBucket = getGridFSBucket();

        if (!gridFSBucket) {
            throw new Error('GridFS not initialized');
        }

        const objectId = new mongoose.Types.ObjectId(fileId);
        const files = await gridFSBucket.find({ _id: objectId }).toArray();

        if (files.length === 0) {
            const error = new Error('File not found');
            error.statusCode = 404;
            throw error;
        }

        return files[0];
    } catch (error) {
        logger.error('Error retrieving file metadata:', error);
        throw error;
    }
};

module.exports = {
    generateDownloadUrl,
    getFileStream,
    deleteFile,
    getFileMetadata
};
