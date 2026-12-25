const redis = require('redis');
const logger = require('../utils/logger');

let redisClient = null;

const getRedisConnectionConfig = () => {
    const redisUrl = process.env.REDIS_URL;

    if (redisUrl) {
        try {
            const parsed = new URL(redisUrl);
            return {
                host: parsed.hostname,
                port: parseInt(parsed.port || '6379', 10),
                password: parsed.password || undefined,
            };
        } catch (error) {
            logger.warn('Invalid REDIS_URL format, falling back to REDIS_HOST/REDIS_PORT');
        }
    }

    return {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT, 10) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
    };
};

const connectRedis = async () => {
    try {
        const redisConfig = getRedisConnectionConfig();

        redisClient = redis.createClient({
            socket: {
                host: redisConfig.host,
                port: redisConfig.port,
                reconnectStrategy: (retries) => {
                    if (retries >= 3) {
                        logger.warn('Redis unavailable after 3 retries — running without cache');
                        return false; // stop retrying
                    }
                    return Math.min(retries * 500, 2000);
                }
            },
            password: redisConfig.password
        });

        redisClient.on('error', (err) => {
            logger.error('Redis Client Error:', err);
        });

        redisClient.on('connect', () => {
            logger.info('Redis Client Connected');
        });

        redisClient.on('ready', () => {
            logger.info('Redis Client Ready');
        });

        redisClient.on('end', () => {
            logger.warn('Redis Client Disconnected');
        });

        await redisClient.connect();

    } catch (error) {
        logger.error('Redis connection failed:', error);
        logger.warn('Continuing without Redis cache');
    }
};

const getRedisClient = () => {
    if (!redisClient || !redisClient.isOpen) {
        logger.warn('Redis client not available');
        return null;
    }
    return redisClient;
};

module.exports = connectRedis;
module.exports.getRedisClient = getRedisClient;
