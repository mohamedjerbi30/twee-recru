const express = require('express');
const { cacheResponse } = require('../../shared/middleware/cache');
const router = express.Router();
const authMiddleware = require('../../shared/middleware/auth');
const { isHR } = require('../../shared/middleware/rbac');
const TeamBuilding = require('./teambuilding.model');
const Employee = require('../employees/employee.model');
const logger = require('../../shared/utils/logger');

router.use(authMiddleware);

// List events with filters
router.get('/', isHR, async (req, res, next) => {
    try {
        const { status, type, search } = req.query;
        const query = {};
        if (status) query.status = status;
        if (type) query.type = type;
        if (search) query.$or = [
            { title: { $regex: search, $options: 'i' } },
            { location: { $regex: search, $options: 'i' } },
        ];
        const events = await TeamBuilding.find(query)
            .populate('participants.employeeId', 'employeeId personalInfo.firstName personalInfo.lastName professionalInfo.department')
            .sort({ date: 1 })
            .lean();
        res.json({ success: true, data: events, count: events.length });
    } catch (e) { next(e); }
});

// Stats for dashboard
router.get('/stats', isHR, cacheResponse(), async (req, res, next) => {
    try {
        const [total, teambuilding, integration, open] = await Promise.all([
            TeamBuilding.countDocuments(),
            TeamBuilding.countDocuments({ type: 'TEAMBUILDING' }),
            TeamBuilding.countDocuments({ type: 'INTEGRATION' }),
            TeamBuilding.countDocuments({ status: 'OPEN' }),
        ]);
        const enrollmentAgg = await TeamBuilding.aggregate([
            { $project: { count: { $size: { $ifNull: ['$participants', []] } } } },
            { $group: { _id: null, total: { $sum: '$count' } } }
        ]);
        res.json({ success: true, data: { total, teambuilding, integration, open, totalEnrolled: enrollmentAgg[0]?.total || 0 } });
    } catch (e) { next(e); }
});

// Create event
router.post('/', isHR, async (req, res, next) => {
    try {
        const { title, description, type, location, date, maxParticipants } = req.body;
        if (!title) return res.status(400).json({ success: false, message: 'Le titre est requis' });
        const event = await TeamBuilding.create({
            title, description, type: type || 'TEAMBUILDING', location, date,
            maxParticipants: maxParticipants || 50,
            createdBy: req.user?.userId || null
        });
        logger.info(`TeamBuilding event created: ${event.title}`);
        res.status(201).json({ success: true, message: 'Événement créé', data: event });
    } catch (e) { next(e); }
});

// Update event
router.patch('/:id', isHR, async (req, res, next) => {
    try {
        const { title, description, type, location, date, maxParticipants, status } = req.body;
        const event = await TeamBuilding.findByIdAndUpdate(
            req.params.id, 
            { 
                ...(title && { title }), 
                ...(description !== undefined && { description }), 
                ...(type && { type }), 
                ...(location !== undefined && { location }), 
                ...(date && { date }), 
                ...(maxParticipants && { maxParticipants }),
                ...(status && { status })
            }, 
            { new: true }
        );
        if (!event) return res.status(404).json({ success: false, message: 'Événement non trouvé' });
        res.json({ success: true, message: 'Événement mis à jour', data: event });
    } catch (e) { next(e); }
});

// Open inscriptions
router.patch('/:id/open', isHR, async (req, res, next) => {
    try {
        const event = await TeamBuilding.findByIdAndUpdate(req.params.id, { status: 'OPEN' }, { new: true });
        res.json({ success: true, message: 'Inscriptions ouvertes', data: event });
    } catch (e) { next(e); }
});

// Close inscriptions
router.patch('/:id/close', isHR, async (req, res, next) => {
    try {
        const event = await TeamBuilding.findByIdAndUpdate(req.params.id, { status: 'CLOSED' }, { new: true });
        res.json({ success: true, message: 'Inscriptions fermées', data: event });
    } catch (e) { next(e); }
});

// Enroll employee
router.post('/:id/enroll', isHR, async (req, res, next) => {
    try {
        const { employeeId } = req.body;
        const event = await TeamBuilding.findById(req.params.id);
        if (!event) return res.status(404).json({ success: false, message: 'Événement non trouvé' });
        if (event.status !== 'OPEN') return res.status(400).json({ success: false, message: 'Inscriptions fermées' });
        if (event.participants.length >= event.maxParticipants) return res.status(400).json({ success: false, message: 'Capacité max atteinte' });

        const exists = event.participants.some(p => p.employeeId.toString() === employeeId);
        if (exists) return res.status(409).json({ success: false, message: 'Employé déjà inscrit' });

        event.participants.push({ employeeId, enrolledAt: new Date() });
        await event.save();
        res.json({ success: true, message: 'Inscription validée', data: event });
    } catch (e) { next(e); }
});

// Delete event
router.delete('/:id', isHR, async (req, res, next) => {
    try {
        await TeamBuilding.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Événement supprimé' });
    } catch (e) { next(e); }
});

module.exports = router;
