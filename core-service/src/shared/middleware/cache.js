const { getRedisClient } = require('../config/redis');
const logger = require('../utils/logger');

/**
 * Cache successful GET JSON responses in Redis for a short time.
 * Used on dashboard statistics endpoints, which run aggregation queries on every page load.
 * If Redis is unavailable the request is served normally (no cache).
 *
 * @param {number} ttlSeconds - time to live of a cached response
 */
const cacheResponse = (ttlSeconds = parseInt(process.env.STATS_CACHE_TTL_SECONDS, 10) || 30) =>
    async (req, res, next) => {
        const client = getRedisClient();
        if (req.method !== 'GET' || !client) return next();

        const key = `cache:${req.originalUrl}`;

        try {
            const cached = await client.get(key);
            if (cached) {
                res.set('X-Cache', 'HIT');
                return res.json(JSON.parse(cached));
            }
        } catch (err) {
            logger.warn(`Cache read failed for ${key}: ${err.message}`);
            return next();
        }

        const originalJson = res.json.bind(res);
        res.json = (body) => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
                client.set(key, JSON.stringify(body), { EX: ttlSeconds })
                    .catch((err) => logger.warn(`Cache write failed for ${key}: ${err.message}`));
            }
            res.set('X-Cache', 'MISS');
            return originalJson(body);
        };

        return next();
    };

module.exports = { cacheResponse };
