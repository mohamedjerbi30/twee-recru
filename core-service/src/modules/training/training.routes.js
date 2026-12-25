const express = require('express');
const { cacheResponse } = require('../../shared/middleware/cache');
const router = express.Router();
const authMiddleware = require('../../shared/middleware/auth');
const { isHR } = require('../../shared/middleware/rbac');
const Training = require('./training.model');
const Employee = require('../employees/employee.model');
const logger = require('../../shared/utils/logger');

router.use(authMiddleware);

// List all trainings with optional filter
router.get('/', isHR, async (req, res, next) => {
    try {
        const { status, search } = req.query;
        const query = {};
        if (status) query.status = status;
        if (search) query.$or = [
            { title: { $regex: search, $options: 'i' } },
            { trainer: { $regex: search, $options: 'i' } },
        ];
        const trainings = await Training.find(query)
            .populate('participants.employeeId', 'employeeId personalInfo.firstName personalInfo.lastName')
            .sort({ startDate: 1 })
            .lean();
        res.json({ success: true, data: trainings, count: trainings.length });
    } catch (e) { next(e); }
});

// Get training stats for dashboard
router.get('/stats', isHR, cacheResponse(), async (req, res, next) => {
    try {
        const [total, open, upcoming, completed] = await Promise.all([
            Training.countDocuments(),
            Training.countDocuments({ status: 'OPEN' }),
            Training.countDocuments({ status: 'UPCOMING' }),
            Training.countDocuments({ status: 'COMPLETED' }),
        ]);
        // total enrolled across all trainings
        const enrollmentAgg = await Training.aggregate([
            { $project: { count: { $size: { $ifNull: ['$participants', []] } } } },
            { $group: { _id: null, total: { $sum: '$count' } } }
        ]);
        res.json({ success: true, data: { total, open, upcoming, completed, totalEnrolled: enrollmentAgg[0]?.total || 0 } });
    } catch (e) { next(e); }
});

// Get one training
router.get('/:id', isHR, async (req, res, next) => {
    try {
        const t = await Training.findById(req.params.id)
            .populate('participants.employeeId', 'employeeId personalInfo')
            .lean();
        if (!t) return res.status(404).json({ success: false, message: 'Formation non trouvée' });
        res.json({ success: true, data: t });
    } catch (e) { next(e); }
});

// Create training
router.post('/', isHR, async (req, res, next) => {
    try {
        const { title, description, trainer, location, startDate, endDate, maxParticipants, sessionsCount } = req.body;
        if (!title) return res.status(400).json({ success: false, message: 'Le titre est requis' });
        const t = await Training.create({
            title, description, trainer, location, startDate, endDate,
            maxParticipants: maxParticipants || 30,
            sessionsCount: sessionsCount || 1,
            createdBy: req.user?.userId || null
        });
        logger.info(`Training created: ${t.title}`);
        res.status(201).json({ success: true, message: 'Formation créée', data: t });
    } catch (e) { next(e); }
});

// Update training
router.patch('/:id', isHR, async (req, res, next) => {
    try {
        const { title, description, trainer, location, startDate, endDate, maxParticipants, sessionsCount } = req.body;
        const t = await Training.findByIdAndUpdate(
            req.params.id, 
            { 
                ...(title && { title }), 
                ...(description !== undefined && { description }), 
                ...(trainer !== undefined && { trainer }), 
                ...(location !== undefined && { location }), 
                ...(startDate && { startDate }), 
                ...(endDate && { endDate }), 
                ...(maxParticipants && { maxParticipants }), 
                ...(sessionsCount && { sessionsCount })
            }, 
            { new: true }
        );
        if (!t) return res.status(404).json({ success: false, message: 'Formation non trouvée' });
        logger.info(`Training updated: ${t.title}`);
        res.json({ success: true, message: 'Formation mise à jour', data: t });
    } catch (e) { next(e); }
});

// Open training for enrollment
router.patch('/:id/open', isHR, async (req, res, next) => {
    try {
        const t = await Training.findByIdAndUpdate(
            req.params.id, { status: 'OPEN' }, { new: true }
        );
        if (!t) return res.status(404).json({ success: false, message: 'Formation non trouvée' });
        res.json({ success: true, message: 'Inscription ouverte', data: t });
    } catch (e) { next(e); }
});

// Close training
router.patch('/:id/close', isHR, async (req, res, next) => {
    try {
        const t = await Training.findByIdAndUpdate(
            req.params.id, { status: 'CLOSED' }, { new: true }
        );
        if (!t) return res.status(404).json({ success: false, message: 'Formation non trouvée' });
        res.json({ success: true, message: 'Inscription fermée', data: t });
    } catch (e) { next(e); }
});

// Enroll employee
router.post('/:id/enroll', isHR, async (req, res, next) => {
    try {
        const { employeeId } = req.body;
        if (!employeeId) return res.status(400).json({ success: false, message: 'employeeId requis' });

        const t = await Training.findById(req.params.id);
        if (!t) return res.status(404).json({ success: false, message: 'Formation non trouvée' });
        if (t.status !== 'OPEN') return res.status(400).json({ success: false, message: 'Inscriptions non ouvertes' });
        if (t.participants.length >= t.maxParticipants) {
            return res.status(400).json({ success: false, message: 'Nombre maximum de participants atteint' });
        }

        const alreadyEnrolled = t.participants.some(p => p.employeeId.toString() === employeeId);
        if (alreadyEnrolled) return res.status(409).json({ success: false, message: 'Employé déjà inscrit' });

        t.participants.push({ employeeId, enrolledAt: new Date() });
        await t.save();

        res.json({ success: true, message: 'Employé inscrit', data: t });
    } catch (e) { next(e); }
});

// Remove employee from training
router.delete('/:id/enroll/:employeeId', isHR, async (req, res, next) => {
    try {
        const t = await Training.findById(req.params.id);
        if (!t) return res.status(404).json({ success: false, message: 'Formation non trouvée' });
        t.participants = t.participants.filter(p => p.employeeId.toString() !== req.params.employeeId);
        await t.save();
        res.json({ success: true, message: 'Employé retiré', data: t });
    } catch (e) { next(e); }
});

// Get participants list
router.get('/:id/participants', isHR, async (req, res, next) => {
    try {
        const t = await Training.findById(req.params.id)
            .populate('participants.employeeId', 'employeeId personalInfo professionalInfo.position professionalInfo.department')
            .lean();
        if (!t) return res.status(404).json({ success: false, message: 'Formation non trouvée' });
        res.json({ success: true, data: t.participants, count: t.participants.length });
    } catch (e) { next(e); }
});

// Delete training
router.delete('/:id', isHR, async (req, res, next) => {
    try {
        await Training.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Formation supprimée' });
    } catch (e) { next(e); }
});

module.exports = router;
