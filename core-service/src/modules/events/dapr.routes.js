const express = require('express');
const crypto = require('crypto');
const Joi = require('joi');
const logger = require('../../shared/utils/logger');
const { getRedisClient } = require('../../shared/config/redis');
const recruitmentService = require('../recruitment/recruitment.service');
const { saveInternshipReport } = require('../recruitment/internship-report.service');

/**
 * Dapr pub/sub subscribers.
 * Deliveries come from the local sidecar, which proves its identity with the
 * "dapr-api-token" header (APP_API_TOKEN). These routes are not exposed by the gateway.
 *
 * Answers understood by Dapr: SUCCESS (ack), DROP (dead-letter topic), HTTP 5xx (retry).
 */
const router = express.Router();

const PROCESSED_TTL_SECONDS = 24 * 3600;

const interviewCompletedSchema = Joi.object({
    candidateId: Joi.string().hex().length(24).required(),
    applicationType: Joi.string().uppercase().valid('RECRUITMENT', 'INTERNSHIP').default('RECRUITMENT'),
    score: Joi.number().min(0).max(100).required(),
    summary: Joi.string().allow('').required(),
    strengths: Joi.array().items(Joi.string().allow('')).default([]),
    weaknesses: Joi.array().items(Joi.string().allow('')).default([]),
    recommendation: Joi.string()
        .valid('STRONGLY_RECOMMENDED', 'RECOMMENDED', 'TO_REVIEW', 'NOT_RECOMMENDED', 'ABANDONED')
        .required(),
    detailedReport: Joi.object().default({}),
    history: Joi.array().default([])
}).unknown(true);

const verifyDaprToken = (req, res, next) => {
    const expected = Buffer.from(process.env.APP_API_TOKEN || '');
    const provided = Buffer.from(req.get('dapr-api-token') || '');

    if (!expected.length || expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Invalid Dapr token' });
    }
    return next();
};

// Delivery is "at least once": remember processed event ids so a redelivery is ignored.
const alreadyProcessed = async (key) => {
    try {
        const client = getRedisClient();
        return client ? Boolean(await client.get(key)) : false;
    } catch (err) {
        logger.warn(`Event deduplication unavailable: ${err.message}`);
        return false;
    }
};

const markProcessed = async (key) => {
    try {
        const client = getRedisClient();
        if (client) await client.set(key, '1', { EX: PROCESSED_TTL_SECONDS });
    } catch (err) {
        logger.warn(`Event deduplication unavailable: ${err.message}`);
    }
};

router.post(
    '/interview-completed',
    verifyDaprToken,
    express.json({ type: ['application/cloudevents+json', 'application/json'], limit: '10mb' }),
    async (req, res) => {
        const event = req.body || {};
        const { error, value } = interviewCompletedSchema.validate(event.data);

        if (error) {
            logger.error(`Event ${event.id} dropped, invalid payload: ${error.message}`);
            return res.json({ status: 'DROP' });
        }

        const key = `event:processed:${event.id}`;
        if (event.id && await alreadyProcessed(key)) {
            logger.info(`Event ${event.id} already processed, ignored`);
            return res.json({ status: 'SUCCESS' });
        }

        try {
            const { candidateId, applicationType, ...report } = value;
            if (applicationType === 'INTERNSHIP') {
                await saveInternshipReport(candidateId, report);
            } else {
                await recruitmentService.receiveInterviewReport(candidateId, report);
            }
            if (event.id) await markProcessed(key);
            return res.json({ status: 'SUCCESS' });
        } catch (err) {
            if (err.statusCode === 404) {
                logger.error(`Event ${event.id} dropped: ${err.message}`);
                return res.json({ status: 'DROP' });
            }
            logger.error(`Event ${event.id} failed, Dapr will retry: ${err.message}`);
            return res.status(500).json({ error: 'Event processing failed' });
        }
    }
);

module.exports = router;
