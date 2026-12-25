const mongoose = require('mongoose');
const logger = require('../utils/logger');

let gridFSBucket = null;

const initGridFS = () => {
    if (mongoose.connection.readyState === 1) {
        gridFSBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
            bucketName: process.env.GRIDFS_BUCKET_NAME || 'uploads'
        });
        logger.info('GridFS initialized successfully');
    } else {
        logger.error('Cannot initialize GridFS: MongoDB not connected');
    }
};

// Initialize GridFS when MongoDB is connected
mongoose.connection.once('open', () => {
    initGridFS();
});

const getGridFSBucket = () => {
    if (!gridFSBucket) {
        // Try to initialize if connection is ready
        if (mongoose.connection.readyState === 1) {
            initGridFS();
        } else {
            logger.warn('GridFSBucket not initialized yet');
        }
    }
    return gridFSBucket;
};

module.exports = {
    initGridFS,
    getGridFSBucket
};
