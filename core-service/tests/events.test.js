const express = require('express');
const request = require('supertest');

process.env.APP_API_TOKEN = 'test-dapr-token';

const store = new Map();
jest.mock('../src/shared/utils/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));
jest.mock('../src/shared/config/redis', () => ({ getRedisClient: jest.fn() }));
jest.mock('../src/modules/recruitment/recruitment.service', () => ({ receiveInterviewReport: jest.fn() }));
jest.mock('../src/modules/recruitment/internship-report.service', () => ({ saveInternshipReport: jest.fn() }));

const { getRedisClient } = require('../src/shared/config/redis');
const recruitment = require('../src/modules/recruitment/recruitment.service');
const internship = require('../src/modules/recruitment/internship-report.service');

const app = express().use('/dapr/events', require('../src/modules/events/dapr.routes'));

const data = { candidateId: '65f000000000000000000001', score: 80, summary: 'ok', recommendation: 'RECOMMENDED' };
const send = (event, token = 'test-dapr-token') => request(app)
    .post('/dapr/events/interview-completed')
    .set('content-type', 'application/cloudevents+json')
    .set('dapr-api-token', token)
    .send(JSON.stringify(event));

describe('interview.completed subscriber', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        store.clear();
        recruitment.receiveInterviewReport.mockResolvedValue({});
        getRedisClient.mockReturnValue({
            get: async (k) => store.get(k) || null,
            set: async (k, v) => store.set(k, v),
        });
    });

    test('rejects a caller without the Dapr token', async () => {
        expect((await send({ id: '1', data }, 'wrong')).status).toBe(401);
        expect(recruitment.receiveInterviewReport).not.toHaveBeenCalled();
    });

    test('saves a recruitment report', async () => {
        const res = await send({ id: '1', data });
        expect(res.body.status).toBe('SUCCESS');
        expect(recruitment.receiveInterviewReport).toHaveBeenCalledWith(data.candidateId, expect.objectContaining({ score: 80 }));
    });

    test('routes internship reports to the internship service', async () => {
        await send({ id: '1', data: { ...data, applicationType: 'INTERNSHIP' } });
        expect(internship.saveInternshipReport).toHaveBeenCalledTimes(1);
        expect(recruitment.receiveInterviewReport).not.toHaveBeenCalled();
    });

    test('accepts an abandoned interview', async () => {
        const res = await send({ id: '1', data: { ...data, score: 0, recommendation: 'ABANDONED' } });
        expect(res.body.status).toBe('SUCCESS');
    });

    test('processes a redelivered event only once', async () => {
        await send({ id: '1', data });
        await send({ id: '1', data });
        expect(recruitment.receiveInterviewReport).toHaveBeenCalledTimes(1);
    });

    test('drops an invalid payload', async () => {
        expect((await send({ id: '1', data: { score: 80 } })).body.status).toBe('DROP');
    });

    test('drops an unknown candidate', async () => {
        recruitment.receiveInterviewReport.mockRejectedValue(Object.assign(new Error('nf'), { statusCode: 404 }));
        expect((await send({ id: '1', data })).body.status).toBe('DROP');
    });

    test('asks for a retry when saving fails, then accepts the redelivery', async () => {
        recruitment.receiveInterviewReport.mockRejectedValueOnce(new Error('mongo down'));
        expect((await send({ id: '1', data })).status).toBe(500);
        expect((await send({ id: '1', data })).body.status).toBe('SUCCESS');
    });
});
