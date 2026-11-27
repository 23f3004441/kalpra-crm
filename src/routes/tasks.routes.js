const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { getDb } = require('../config/db');

const router = express.Router();

const uploadDir = process.env.UPLOAD_DIR || (process.env.VERCEL ? path.join('/tmp', 'uploads') : path.join(__dirname, '..', '..', 'public', 'uploads'));
try {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
} catch (e) {
  console.warn('Could not create uploadDir:', e.message);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
});

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  try {
    const token = authHeader.split(' ')[1];
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'kalpra_tech_super_secret_key_2026');
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// GET /api/tasks?status=PENDING|COMPLETED&type=&employeeId=
router.get('/', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const { status = '', type = '', employeeId = '' } = req.query;

    const conditions = [];
    const params = [];

    if (req.user.role === 'EMPLOYEE') {
      conditions.push('t.assigned_to_id = ?');
      params.push(req.user.id);
    } else if (employeeId) {
      conditions.push('t.assigned_to_id = ?');
      params.push(Number(employeeId));
    }

    if (status.trim()) {
      conditions.push('t.status = ?');
      params.push(status.trim());
    }

    if (type.trim()) {
      conditions.push('t.type = ?');
      params.push(type.trim());
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const tasks = await db.all(
      `SELECT 
         t.*,
         emp.name AS assigned_to_name,
         assigner.name AS assigned_by_name,
         assigner.role AS assigned_by_role,
         l.name AS lead_name,
         l.area AS lead_area
       FROM tasks t
       LEFT JOIN users emp ON emp.id = t.assigned_to_id
       LEFT JOIN users assigner ON assigner.id = t.assigned_by_id
       LEFT JOIN leads l ON l.id = t.lead_id
       ${whereClause}
       ORDER BY 
         CASE WHEN t.status = 'PENDING' THEN 0 ELSE 1 END,
         t.scheduled_date ASC,
         t.id DESC`,
      params
    );

    res.json({ tasks });
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ message: 'Failed to load tasks.' });
  }
});

// POST /api/tasks (Create new Client Meeting / Follow-Up / Field Visit)
router.post('/', authMiddleware, async (req, res) => {
  try {
    if (req.user.role === 'CEO') {
      return res.status(403).json({ message: 'CEO view is read-only.' });
    }

    const {
      title,
      type,
      company_name,
      person_name,
      person_designation,
      contact,
      scheduled_date,
      scheduled_time,
      assigned_to_id,
      lead_id,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Task Title is required.' });
    }
    if (!scheduled_date) {
      return res.status(400).json({ message: 'Scheduled Date is required.' });
    }

    // Strict Character Constraint: Mobile contact cannot exceed 10 numeric digits
    let cleanContact = '';
    if (contact && String(contact).trim()) {
      cleanContact = String(contact).replace(/\D/g, '').trim();
      if (cleanContact.length > 10) {
        return res.status(400).json({ message: 'Contact mobile number cannot exceed 10 digits.' });
      }
    }

    const db = await getDb();
    const targetEmployeeId =
      req.user.role === 'MARKETING_HEAD' && assigned_to_id
        ? Number(assigned_to_id)
        : req.user.id;

    // Data normalization: if lead_id not explicitly sent, attempt to link via matching contact
    let resolvedLeadId = lead_id ? Number(lead_id) : null;
    if (!resolvedLeadId && cleanContact && cleanContact.length === 10) {
      const matchedLead = await db.get('SELECT id FROM leads WHERE contact = ?', [cleanContact]);
      if (matchedLead) resolvedLeadId = matchedLead.id;
    }

    const result = await db.run(
      `INSERT INTO tasks (
        title, type, lead_id, company_name, person_name, person_designation, contact,
        scheduled_date, scheduled_time, status, assigned_to_id, assigned_by_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
      [
        title.trim(),
        type || 'CLIENT_MEETING',
        resolvedLeadId,
        (company_name || '').trim(),
        (person_name || '').trim(),
        (person_designation || '').trim(),
        cleanContact,
        scheduled_date,
        scheduled_time || '10:00',
        targetEmployeeId,
        req.user.id,
      ]
    );

    const created = await db.get('SELECT * FROM tasks WHERE id = ?', [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    console.error('Create task error:', err);
    if (err.message && err.message.includes('CHECK constraint failed')) {
      return res.status(400).json({ message: 'Task validation error: Ensure contact does not exceed 10 digits.' });
    }
    res.status(500).json({ message: 'Failed to create task.' });
  }
});

// PATCH /api/tasks/:id/duration (Save elapsed meeting timer minutes)
router.patch('/:id/duration', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const task = await db.get('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    if (req.user.role === 'EMPLOYEE' && task.assigned_to_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const addedMinutes = Math.max(1, Math.round(Number(req.body.minutes) || 0));
    const totalMinutes = (task.duration_minutes || 0) + addedMinutes;

    await db.run('UPDATE tasks SET duration_minutes = ? WHERE id = ?', [totalMinutes, task.id]);
    res.json({ id: task.id, duration_minutes: totalMinutes });
  } catch (err) {
    res.status(500).json({ message: 'Failed to log meeting duration.' });
  }
});

// POST /api/tasks/:id/submit-report (Upload meeting photo + report file + summary & permanently lock COMPLETED)
router.post(
  '/:id/submit-report',
  authMiddleware,
  upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'reportFile', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const db = await getDb();
      const task = await db.get('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
      if (!task) return res.status(404).json({ message: 'Task not found.' });

      if (req.user.role === 'EMPLOYEE' && task.assigned_to_id !== req.user.id) {
        return res.status(403).json({ message: 'Access denied.' });
      }

      if (task.status === 'COMPLETED') {
        return res.status(400).json({ message: 'This task is already completed and locked.' });
      }

      const photoFile = req.files?.photo?.[0];
      const reportDoc = req.files?.reportFile?.[0];

      const photoUrl = photoFile ? `/uploads/${photoFile.filename}` : task.photo_url;
      const reportUrl = reportDoc ? `/uploads/${reportDoc.filename}` : task.report_url;
      const reportSummary = (req.body.report_summary || '').trim();
      const finalDuration = req.body.duration_minutes
        ? Number(req.body.duration_minutes)
        : task.duration_minutes;

      await db.run(
        `UPDATE tasks
         SET status = 'COMPLETED',
             completed_at = CURRENT_TIMESTAMP,
             duration_minutes = ?,
             photo_url = ?,
             report_url = ?,
             report_summary = ?
         WHERE id = ?`,
        [finalDuration, photoUrl, reportUrl, reportSummary, task.id]
      );

      const updated = await db.get('SELECT * FROM tasks WHERE id = ?', [task.id]);
      res.json(updated);
    } catch (err) {
      console.error('Submit report error:', err);
      res.status(500).json({ message: 'Failed to submit meeting report.' });
    }
  }
);

module.exports = router;
