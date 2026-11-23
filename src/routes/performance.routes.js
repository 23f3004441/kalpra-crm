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

// GET /api/performance?employeeId=
// Role-aware: Employee gets her own metrics; Head & CEO can inspect team-wide or per-employee metrics
router.get('/', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const targetUserId =
      req.user.role === 'EMPLOYEE'
        ? req.user.id
        : req.query.employeeId
        ? Number(req.query.employeeId)
        : null;

    const userFilterLeads = targetUserId ? 'WHERE assigned_to_id = ?' : '';
    const userFilterTasks = targetUserId ? 'WHERE assigned_to_id = ?' : '';
    const userFilterDeals = targetUserId ? 'WHERE d.owner_id = ?' : '';
    const params = targetUserId ? [targetUserId] : [];

    // 1. Lead stats
    const leads = await db.all(`SELECT status FROM leads ${userFilterLeads}`, params);
    const totalLeads = leads.length;
    const convertedLeads = leads.filter((l) => l.status === 'CONVERTED').length;
    const leadConversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

    // 2. Task stats
    const tasks = await db.all(`SELECT status, duration_minutes FROM tasks ${userFilterTasks}`, params);
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
    const totalMeetingMinutes = tasks.reduce((sum, t) => sum + (t.duration_minutes || 0), 0);
    const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Overall weighted Success Rate (50% Lead Conversion + 50% Task Execution)
    const successRate =
      totalLeads === 0 && totalTasks === 0
        ? 0
        : totalLeads === 0
        ? taskCompletionRate
        : totalTasks === 0
        ? leadConversionRate
        : Math.round((leadConversionRate + taskCompletionRate) / 2);

    // 3. Deals & Revenue stats
    const deals = await db.all(
      `SELECT d.*, u.name AS owner_name
       FROM deals d
       LEFT JOIN users u ON u.id = d.owner_id
       ${userFilterDeals}
       ORDER BY d.closed_date DESC, d.id DESC`,
      params
    );

    const wonDeals = deals.filter((d) => d.stage === 'WON');
    const pipelineDeals = deals.filter((d) => d.stage === 'IN_NEGOTIATION' || d.stage === 'PROPOSAL_SENT');

    const totalRevenue = wonDeals.reduce((sum, d) => sum + Number(d.amount || 0), 0);
    const pipelineValue = pipelineDeals.reduce((sum, d) => sum + Number(d.amount || 0), 0);

    // 4. Last 6 Months Revenue Trend
    const now = new Date();
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      const monthRev = wonDeals
        .filter((deal) => (deal.closed_date || '').startsWith(ym))
        .reduce((sum, deal) => sum + Number(deal.amount || 0), 0);
      monthlyTrend.push({ month: label, ym, revenue: monthRev });
    }

    // 5. Lead Funnel Breakdown
    const funnel = {
      NEW: leads.filter((l) => l.status === 'NEW').length,
      APPROACHED: leads.filter((l) => l.status === 'APPROACHED').length,
      FOLLOW_UP: leads.filter((l) => l.status === 'FOLLOW_UP').length,
      MEETING_SCHEDULED: leads.filter((l) => l.status === 'MEETING_SCHEDULED').length,
      CONVERTED: convertedLeads,
      LOST: leads.filter((l) => l.status === 'LOST').length,
    };

    res.json({
      kpis: {
        successRate,
        leadConversionRate,
        taskCompletionRate,
        totalRevenue,
        pipelineValue,
        wonCount: wonDeals.length,
        totalLeads,
        convertedLeads,
        completedTasks,
        totalTasks,
        totalMeetingMinutes,
      },
      monthlyTrend,
      funnel,
      deals,
    });
  } catch (err) {
    console.error('Performance error:', err);
    res.status(500).json({ message: 'Failed to load performance analytics.' });
  }
});

// POST /api/performance/deals (Log a new deal or closed revenue)
router.post('/deals', authMiddleware, async (req, res) => {
  try {
    if (req.user.role === 'CEO') {
      return res.status(403).json({ message: 'CEO view is read-only.' });
    }

    const { title, client_name, company_name, amount, stage, closed_date, notes } = req.body;
    if (!title || !client_name || !amount || !closed_date) {
      return res.status(400).json({ message: 'Deal Title, Client Name, Amount, and Date are required.' });
    }

    const db = await getDb();
    const result = await db.run(
      `INSERT INTO deals (title, client_name, company_name, amount, stage, closed_date, owner_id, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        client_name.trim(),
        (company_name || '').trim(),
        Number(amount),
        stage || 'WON',
        closed_date,
        req.user.id,
        (notes || '').trim(),
      ]
    );

    const created = await db.get('SELECT * FROM deals WHERE id = ?', [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    console.error('Create deal error:', err);
    res.status(500).json({ message: 'Failed to save deal.' });
  }
});

module.exports = router;