const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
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

function headOrCeoOnly(req, res, next) {
  if (req.user.role !== 'MARKETING_HEAD' && req.user.role !== 'CEO') {
    return res.status(403).json({ message: 'Access restricted to Marketing Head and CEO.' });
  }
  next();
}

// GET /api/head/overview (Executive Home, Deals, Team & Schedule/Performance data)
router.get('/overview', authMiddleware, headOrCeoOnly, async (req, res) => {
  try {
    const db = await getDb();

    const heads = await db.all(
      "SELECT id, name, email, role, designation, avatar_url, bio, is_active, created_at FROM users WHERE role = 'MARKETING_HEAD' ORDER BY id ASC"
    );

    const employees = await db.all(
      "SELECT id, name, email, role, designation, avatar_url, bio, is_active, created_at FROM users WHERE role = 'EMPLOYEE' ORDER BY id ASC"
    );

    const leads = await db.all(
      `SELECT l.*, u.name AS assigned_to_name, a.role AS assigned_by_role
       FROM leads l
       LEFT JOIN users u ON u.id = l.assigned_to_id
       LEFT JOIN users a ON a.id = l.assigned_by_id
       ORDER BY l.updated_at DESC, l.id DESC`
    );

    const tasks = await db.all(
      `SELECT t.*, u.name AS assigned_to_name, a.role AS assigned_by_role
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assigned_to_id
       LEFT JOIN users a ON a.id = t.assigned_by_id
       ORDER BY t.scheduled_date DESC, t.id DESC`
    );

    const deals = await db.all(
      `SELECT d.*, u.name AS owner_name
       FROM deals d
       LEFT JOIN users u ON u.id = d.owner_id
       ORDER BY d.closed_date DESC, d.id DESC`
    );

    const wonDeals = deals.filter((d) => d.stage === 'WON');
    const totalRevenue = wonDeals.reduce((sum, d) => sum + Number(d.amount || 0), 0);
    const pipelineValue = deals
      .filter((d) => d.stage === 'IN_NEGOTIATION' || d.stage === 'PROPOSAL_SENT')
      .reduce((sum, d) => sum + Number(d.amount || 0), 0);

    const convertedLeads = leads.filter((l) => l.status === 'CONVERTED').length;
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;

    const employeeMetrics = employees.map((emp) => {
      const empLeads = leads.filter((l) => l.assigned_to_id === emp.id);
      const empConverted = empLeads.filter((l) => l.status === 'CONVERTED').length;
      const empTasks = tasks.filter((t) => t.assigned_to_id === emp.id);
      const empCompleted = empTasks.filter((t) => t.status === 'COMPLETED').length;
      const empMinutes = empTasks.reduce((sum, t) => sum + (t.duration_minutes || 0), 0);
      const empRevenue = wonDeals
        .filter((d) => d.owner_id === emp.id)
        .reduce((sum, d) => sum + Number(d.amount || 0), 0);

      const leadRate = empLeads.length ? Math.round((empConverted / empLeads.length) * 100) : 0;
      const taskRate = empTasks.length ? Math.round((empCompleted / empTasks.length) * 100) : 0;
      const successScore =
        empLeads.length === 0 && empTasks.length === 0
          ? 0
          : empLeads.length === 0
          ? taskRate
          : empTasks.length === 0
          ? leadRate
          : Math.round((leadRate + taskRate) / 2);

      return {
        ...emp,
        leadsTotal: empLeads.length,
        leadsConverted: empConverted,
        tasksTotal: empTasks.length,
        tasksCompleted: empCompleted,
        meetingMinutes: empMinutes,
        revenue: empRevenue,
        successScore,
      };
    });

    res.json({
      summary: {
        totalRevenue,
        pipelineValue,
        totalLeads: leads.length,
        convertedLeads,
        totalTasks: tasks.length,
        completedTasks,
        activeEmployees: employees.filter((e) => e.is_active).length,
      },
      marketingHeads: heads,
      employeeMetrics,
      recentLeads: leads.slice(0, 8),
      allLeads: leads,
      recentTasks: tasks.slice(0, 8),
      allTasks: tasks,
      allDeals: deals,
    });
  } catch (err) {
    console.error('Head overview error:', err);
    res.status(500).json({ message: 'Failed to load executive overview.' });
  }
});

// PATCH /api/head/deals/:id/stage (Marketing Head updates deal stage)
router.patch('/deals/:id/stage', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'MARKETING_HEAD') {
      return res.status(403).json({ message: 'Only Marketing Head can update deal stages.' });
    }
    const { stage } = req.body;
    const validStages = ['PROPOSAL_SENT', 'IN_NEGOTIATION', 'WON', 'LOST'];
    if (!validStages.includes(stage)) {
      return res.status(400).json({ message: 'Invalid deal stage.' });
    }
    const db = await getDb();
    await db.run('UPDATE deals SET stage = ? WHERE id = ?', [stage, req.params.id]);
    res.json({ id: Number(req.params.id), stage });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update deal stage.' });
  }
});

// POST /api/head/users (CEO ONLY: Add a new Marketing Head or Marketing Employee)
router.post('/users', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'CEO') {
      return res.status(403).json({ message: 'Only the CEO can create Marketing Head or Employee accounts.' });
    }

    const { name, email, role, designation, password } = req.body;
    if (!name || !email || !role) {
      return res.status(400).json({ message: 'Name, Email, and Role are required.' });
    }

    if (role !== 'EMPLOYEE' && role !== 'MARKETING_HEAD') {
      return res.status(400).json({ message: 'Role must be MARKETING_HEAD or EMPLOYEE.' });
    }

    const db = await getDb();
    const existing = await db.get('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()]);
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    const defaultDesignation = role === 'MARKETING_HEAD' ? 'Head of Marketing' : 'Marketing Executive';
    const hash = await bcrypt.hash(password || 'Kalpra@123', 10);

    const result = await db.run(
      `INSERT INTO users (name, email, password_hash, role, designation)
       VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), email.trim().toLowerCase(), hash, role, (designation || defaultDesignation).trim()]
    );

    const created = await db.get(
      'SELECT id, name, email, role, designation, is_active FROM users WHERE id = ?',
      [result.lastID]
    );
    res.status(201).json(created);
  } catch (err) {
    console.error('CEO create user error:', err);
    res.status(500).json({ message: 'Failed to create user account.' });
  }
});

// PATCH /api/head/users/:id/toggle (CEO ONLY: Activate / Deactivate Marketing Head or Employee)
router.patch('/users/:id/toggle', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'CEO') {
      return res.status(403).json({ message: 'Only the CEO can activate or deactivate accounts.' });
    }

    const db = await getDb();
    const targetUser = await db.get(
      "SELECT * FROM users WHERE id = ? AND role IN ('EMPLOYEE', 'MARKETING_HEAD')",
      [req.params.id]
    );
    if (!targetUser) return res.status(404).json({ message: 'User not found.' });

    const nextState = targetUser.is_active ? 0 : 1;
    await db.run('UPDATE users SET is_active = ? WHERE id = ?', [nextState, targetUser.id]);
    res.json({ id: targetUser.id, is_active: nextState });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update account status.' });
  }
});

module.exports = router;