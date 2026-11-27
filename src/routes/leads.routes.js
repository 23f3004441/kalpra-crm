const express = require('express');
const jwt = require('jsonwebtoken');
const { getDb } = require('../config/db');

const router = express.Router();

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

// GET /api/leads?search=&area=&status=&employeeId=
router.get('/', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const { search = '', area = '', status = '', employeeId = '' } = req.query;

    const conditions = [];
    const params = [];

    if (req.user.role === 'EMPLOYEE') {
      conditions.push('l.assigned_to_id = ?');
      params.push(req.user.id);
    } else if (employeeId) {
      conditions.push('l.assigned_to_id = ?');
      params.push(Number(employeeId));
    }

    if (search.trim()) {
      conditions.push('(l.name LIKE ? OR l.company_name LIKE ? OR l.contact LIKE ? OR l.designation LIKE ?)');
      const q = `%${search.trim()}%`;
      params.push(q, q, q, q);
    }

    if (area.trim()) {
      conditions.push('l.area = ?');
      params.push(area.trim());
    }

    if (status.trim()) {
      conditions.push('l.status = ?');
      params.push(status.trim());
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const leads = await db.all(
      `SELECT 
         l.*,
         emp.name AS assigned_to_name,
         assigner.name AS assigned_by_name,
         assigner.role AS assigned_by_role,
         (SELECT COUNT(*) FROM lead_notes ln WHERE ln.lead_id = l.id) AS notes_count
       FROM leads l
       LEFT JOIN users emp ON emp.id = l.assigned_to_id
       LEFT JOIN users assigner ON assigner.id = l.assigned_by_id
       ${whereClause}
       ORDER BY l.updated_at DESC, l.id DESC`,
      params
    );

    const areaWhere = req.user.role === 'EMPLOYEE' ? 'WHERE assigned_to_id = ?' : '';
    const areaParams = req.user.role === 'EMPLOYEE' ? [req.user.id] : [];
    const areaRows = await db.all(
      `SELECT DISTINCT area FROM leads ${areaWhere} ORDER BY area ASC`,
      areaParams
    );

    res.json({
      leads,
      areas: areaRows.map((r) => r.area).filter(Boolean),
    });
  } catch (err) {
    console.error('Get leads error:', err);
    res.status(500).json({ message: 'Failed to load leads.' });
  }
});

// POST /api/leads (Add Lead with strict character constraints & duplicate prevention)
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { name, company_name, designation, area, contact, approach, status, assigned_to_id, initial_note } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Client / Lead Name is required (minimum 2 characters).' });
    }
    if (name.trim().length < 2) {
      return res.status(400).json({ message: 'Lead Name must be at least 2 characters.' });
    }
    if (!area || !area.trim()) {
      return res.status(400).json({ message: 'Area / Locality is required.' });
    }
    if (!contact || !String(contact).trim()) {
      return res.status(400).json({ message: 'Contact Mobile Number is required.' });
    }

    // Strict Character Constraint: Mobile number must be up to 10 digits and strictly numeric
    const cleanContact = String(contact).replace(/\D/g, '').trim();
    if (cleanContact.length !== 10) {
      return res.status(400).json({
        message: `Mobile number must be exactly 10 digits without symbols. Received ${cleanContact.length} digits.`,
      });
    }

    const db = await getDb();

    // Data Integrity & Redundancy Prevention: Check for duplicate contact numbers
    const existingLead = await db.get(
      `SELECT l.id, l.name, l.company_name, u.name AS assigned_to_name 
       FROM leads l
       LEFT JOIN users u ON u.id = l.assigned_to_id
       WHERE l.contact = ?`,
      [cleanContact]
    );

    if (existingLead) {
      return res.status(409).json({
        message: `Data Integrity Alert: A lead with mobile number "${cleanContact}" already exists for "${existingLead.name}" (${existingLead.company_name || 'Individual'}), assigned to ${existingLead.assigned_to_name || 'team member'}. Duplicate records are prohibited to prevent data redundancy.`,
        duplicateId: existingLead.id,
      });
    }

    const targetEmployeeId =
      (req.user.role === 'MARKETING_HEAD' || req.user.role === 'CEO') && assigned_to_id
        ? Number(assigned_to_id)
        : req.user.id;

    const result = await db.run(
      `INSERT INTO leads (name, company_name, designation, area, contact, approach, status, assigned_to_id, assigned_by_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        (company_name || '').trim(),
        (designation || '').trim(),
        area.trim(),
        cleanContact,
        approach || 'Call',
        status || 'NEW',
        targetEmployeeId,
        req.user.id,
      ]
    );

    if (initial_note && initial_note.trim()) {
      await db.run(
        'INSERT INTO lead_notes (lead_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
        [result.lastID, req.user.id, req.user.name, initial_note.trim()]
      );
    }

    const created = await db.get('SELECT * FROM leads WHERE id = ?', [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    console.error('Create lead error:', err);
    if (err.message && err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ message: 'A lead with this mobile number already exists in the system.' });
    }
    if (err.message && err.message.includes('CHECK constraint failed')) {
      return res.status(400).json({ message: 'Input validation failed: Mobile number cannot exceed 10 digits and must be numeric.' });
    }
    res.status(500).json({ message: 'Failed to create lead.' });
  }
});

// GET /api/leads/:id
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const lead = await db.get(
      `SELECT 
         l.*,
         emp.name AS assigned_to_name,
         assigner.name AS assigned_by_name,
         assigner.role AS assigned_by_role
       FROM leads l
       LEFT JOIN users emp ON emp.id = l.assigned_to_id
       LEFT JOIN users assigner ON assigner.id = l.assigned_by_id
       WHERE l.id = ?`,
      [req.params.id]
    );

    if (!lead) return res.status(404).json({ message: 'Lead not found.' });

    if (req.user.role === 'EMPLOYEE' && lead.assigned_to_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    // Normalized query: fetch author_name directly from users table to prevent stale redundant data
    const notes = await db.all(
      `SELECT ln.*, COALESCE(u.name, ln.author_name) AS author_name, u.avatar_url AS author_avatar
       FROM lead_notes ln
       LEFT JOIN users u ON u.id = ln.author_id
       WHERE ln.lead_id = ?
       ORDER BY ln.id DESC`,
      [lead.id]
    );

    res.json({ lead, notes });
  } catch (err) {
    console.error('Lead detail error:', err);
    res.status(500).json({ message: 'Failed to load lead details.' });
  }
});

// PATCH /api/leads/:id (Update lead status, approach, or details with integrity checks)
router.patch('/:id', authMiddleware, async (req, res) => {
  try {
    if (req.user.role === 'CEO') {
      return res.status(403).json({ message: 'CEO view is read-only for lead edits.' });
    }

    const db = await getDb();
    const lead = await db.get('SELECT * FROM leads WHERE id = ?', [req.params.id]);
    if (!lead) return res.status(404).json({ message: 'Lead not found.' });

    if (req.user.role === 'EMPLOYEE' && lead.assigned_to_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const newStatus = req.body.status || lead.status;
    const newApproach = req.body.approach || lead.approach;
    let newContact = lead.contact;

    if (req.body.contact) {
      const cleaned = String(req.body.contact).replace(/\D/g, '').trim();
      if (cleaned.length !== 10) {
        return res.status(400).json({ message: 'Mobile number must be exactly 10 numeric digits.' });
      }
      // Check for uniqueness conflict with other leads
      const duplicate = await db.get('SELECT id, name FROM leads WHERE contact = ? AND id != ?', [cleaned, lead.id]);
      if (duplicate) {
        return res.status(409).json({ message: `Contact "${cleaned}" is already assigned to another lead (${duplicate.name}).` });
      }
      newContact = cleaned;
    }

    await db.run(
      'UPDATE leads SET status = ?, approach = ?, contact = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newStatus, newApproach, newContact, lead.id]
    );

    const updated = await db.get('SELECT * FROM leads WHERE id = ?', [lead.id]);
    res.json(updated);
  } catch (err) {
    console.error('Update lead error:', err);
    res.status(500).json({ message: 'Failed to update lead.' });
  }
});

// POST /api/leads/:id/notes
router.post('/:id/notes', authMiddleware, async (req, res) => {
  try {
    if (req.user.role === 'CEO') {
      return res.status(403).json({ message: 'CEO view is read-only for lead notes.' });
    }

    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Note cannot be empty.' });
    }

    const db = await getDb();
    const lead = await db.get('SELECT * FROM leads WHERE id = ?', [req.params.id]);
    if (!lead) return res.status(404).json({ message: 'Lead not found.' });

    if (req.user.role === 'EMPLOYEE' && lead.assigned_to_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const result = await db.run(
      'INSERT INTO lead_notes (lead_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
      [lead.id, req.user.id, req.user.name, content.trim()]
    );

    await db.run('UPDATE leads SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [lead.id]);

    const created = await db.get('SELECT * FROM lead_notes WHERE id = ?', [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    console.error('Add note error:', err);
    res.status(500).json({ message: 'Failed to add note.' });
  }
});

module.exports = router;
