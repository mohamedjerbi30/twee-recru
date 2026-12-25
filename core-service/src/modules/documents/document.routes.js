const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const authMiddleware = require('../../shared/middleware/auth');
const { isHR } = require('../../shared/middleware/rbac');
const Document = require('./document.model');
const logger = require('../../shared/utils/logger');

const upload = require('../../shared/utils/fileUpload');
const { uploadToCloudinary } = require('../../shared/utils/cloudinary');

// Detect MIME type → document type
function detectType(filename) {
    const ext = path.extname(filename || '').toLowerCase();
    if (ext === '.pdf') return 'PDF';
    if (['.xlsx', '.xls', '.csv'].includes(ext)) return 'EXCEL';
    if (['.docx', '.doc'].includes(ext)) return 'WORD';
    if (['.pptx', '.ppt'].includes(ext)) return 'PPT';
    if (['.png', '.jpg', '.jpeg', '.gif', '.webp'].includes(ext)) return 'IMAGE';
    return 'OTHER';
}

router.use(authMiddleware);

// ── GET: list with search + type filter ───────────────────────────────────
router.get('/', isHR, async (req, res, next) => {
    try {
        const { type, storageType, search } = req.query;
        const query = {};
        if (type) query.type = type;
        if (storageType) query.storageType = storageType;
        if (search) query.$text = { $search: search };
        const docs = await Document.find(query).sort({ createdAt: -1 }).lean();
        res.json({ success: true, data: docs, count: docs.length });
    } catch (e) { next(e); }
});

// ── POST: add document by link ─────────────────────────────────────────────
router.post('/link', isHR, async (req, res, next) => {
    try {
        const { name, url, type, description } = req.body;
        if (!name || !url) return res.status(400).json({ success: false, message: 'Nom et URL requis' });
        const doc = await Document.create({
            name, url, description,
            type: type || 'OTHER',
            storageType: 'LINK',
            uploadedBy: req.user?.userId || null
        });
        logger.info(`Document link added: ${name}`);
        res.status(201).json({ success: true, message: 'Document ajouté', data: doc });
    } catch (e) { next(e); }
});

// ── POST: upload file ──────────────────────────────────────────────────────
router.post('/upload', isHR, upload.single('file'), async (req, res, next) => {
    try {
        logger.info(`[DEBUG] Document Upload request received: ${req.file ? req.file.originalname : 'No file'}`);
        if (!req.file) return res.status(400).json({ success: false, message: 'Fichier requis' });
        
        let secureUrl = '';
        try {
            logger.info(`[DEBUG] Document Cloudinary Upload starting: ${req.file.originalname}`);
            const result = await uploadToCloudinary(req.file.buffer, 'documents', req.file.originalname);
            secureUrl = result.secure_url;
            logger.info(`[DEBUG] Document Cloudinary Upload success: ${secureUrl}`);
        } catch (uploadErr) {
            logger.error('[DEBUG] Document Cloudinary upload failed:', uploadErr);
            return res.status(500).json({ success: false, message: `Upload Error: ${uploadErr.message}` });
        }

        try {
            const { name, description } = req.body;
            const doc = await Document.create({
                name: name || req.file.originalname,
                filePath: secureUrl, // Secure Cloudinary URL
                fileSize: req.file.size,
                description,
                type: detectType(req.file.originalname),
                storageType: 'UPLOAD',
                uploadedBy: req.user?.userId || null
            });
            
            logger.info(`[DEBUG] Document saved to DB: ${doc._id}`);
            res.status(201).json({ success: true, message: 'Fichier uploadé avec succès', data: doc });
        } catch (dbErr) {
            logger.error('[DEBUG] Document DB Save failed:', dbErr);
            res.status(500).json({ success: false, message: `DB Error: ${dbErr.message}` });
        }
    } catch (e) { 
        logger.error('[DEBUG] Global Document Upload Catch:', e);
        next(e); 
    }
});

// ── GET: download file ─────────────────────────────────────────────────────
router.get('/:id/download', isHR, async (req, res, next) => {
    try {
        const doc = await Document.findById(req.params.id);
        if (!doc) return res.status(404).json({ success: false, message: 'Document non trouvé' });
        if (doc.storageType !== 'UPLOAD' || !doc.filePath) {
            return res.status(400).json({ success: false, message: 'Ce document est un lien, non un fichier' });
        }
        res.redirect(doc.filePath);
    } catch (e) { next(e); }
});

// ── PATCH: update document metadata ──────────────────────────────────────────
router.patch('/:id', isHR, async (req, res, next) => {
    try {
        const { name, description, type } = req.body;
        const doc = await Document.findByIdAndUpdate(
            req.params.id, 
            {
                ...(name && { name }),
                ...(description !== undefined && { description }),
                ...(type && { type })
            },
            { new: true }
        );
        if (!doc) return res.status(404).json({ success: false, message: 'Document non trouvé' });
        res.json({ success: true, message: 'Document mis à jour', data: doc });
    } catch (e) { next(e); }
});

// ── DELETE: remove document ────────────────────────────────────────────────
router.delete('/:id', isHR, async (req, res, next) => {
    try {
        const doc = await Document.findByIdAndDelete(req.params.id);
        if (!doc) return res.status(404).json({ success: false, message: 'Document non trouvé' });
        // Delete file from disk if uploaded
        // File is now in Cloudinary, so local file deletion is not needed.
        // We could delete from Cloudinary using cloudinary.uploader.destroy(public_id) 
        // if we parsed the public_id, but skipping for now or assume cleanup via Cloudinary web UI
        res.json({ success: true, message: 'Document supprimé' });
    } catch (e) { next(e); }
});

module.exports = router;
