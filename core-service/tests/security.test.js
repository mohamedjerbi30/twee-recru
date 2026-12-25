const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret';

jest.mock('../src/shared/utils/logger', () => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
}));

const authMiddleware = require('../src/shared/middleware/auth');
const { isHR, isAdmin } = require('../src/shared/middleware/rbac');

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

const run = (middleware, req) => {
    const res = mockRes();
    const next = jest.fn();
    middleware(req, res, next);
    return { res, next };
};

const bearer = (payload) => `Bearer ${jwt.sign(payload, process.env.JWT_SECRET)}`;

describe('authMiddleware', () => {
    test('rejects a forged X-User-Id header without a token', () => {
        const { res, next } = run(authMiddleware, { headers: { 'x-user-id': 'attacker', 'x-user-role': 'ADMIN' } });
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(401);
    });

    test('rejects a candidate interview token', () => {
        const req = { headers: { authorization: bearer({ candidateId: 'c1', type: 'interview' }) } };
        const { res, next } = run(authMiddleware, req);
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(401);
    });

    test('rejects a token signed with another secret', () => {
        const token = jwt.sign({ id: 'u1', role: 'ADMIN' }, 'wrong-secret');
        const { res, next } = run(authMiddleware, { headers: { authorization: `Bearer ${token}` } });
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(401);
    });

    test('accepts a valid user token and sets req.user', () => {
        const req = { headers: { authorization: bearer({ id: 'u1', role: 'ADMIN' }) } };
        const { next } = run(authMiddleware, req);
        expect(next).toHaveBeenCalled();
        expect(req.user).toMatchObject({ userId: 'u1', role: 'ADMIN' });
    });
});

describe('rbac', () => {
    test('HR can access HR routes', () => {
        const { next } = run(isHR, { user: { userId: 'u1', role: 'HR' } });
        expect(next).toHaveBeenCalled();
    });

    test('HR cannot access admin routes', () => {
        const { res, next } = run(isAdmin, { user: { userId: 'u1', role: 'HR' }, method: 'DELETE', originalUrl: '/x' });
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('legacy USER role is rejected', () => {
        const { res, next } = run(isHR, { user: { userId: 'u1', role: 'USER' }, method: 'GET', originalUrl: '/x' });
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(403);
    });

    test('unauthenticated request is rejected', () => {
        const { res } = run(isHR, {});
        expect(res.status).toHaveBeenCalledWith(401);
    });
});
