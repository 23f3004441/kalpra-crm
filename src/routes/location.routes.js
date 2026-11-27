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

// POST /api/location/ping (Employee / Head sends live GPS ping)
router.post('/ping', authMiddleware, async (req, res) => {
  try {
    const { lat, lng, accuracy } = req.body;
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.status(400).json({ message: 'Valid latitude and longitude required.' });
    }

    const db = await getDb();
    const nowIso = new Date().toISOString();
    const today = nowIso.split('T')[0];

    await db.run(
      'UPDATE users SET last_lat = ?, last_lng = ?, last_accuracy = ?, last_location_at = ? WHERE id = ?',
      [lat, lng, accuracy || null, nowIso, req.user.id]
    );

    // Record breadcrumb point if moved > ~25 meters from last log today
    const lastLog = await db.get(
      'SELECT lat, lng FROM location_logs WHERE user_id = ? AND log_date = ? ORDER BY id DESC LIMIT 1',
      [req.user.id, today]
    );

    const movedEnough =
      !lastLog ||
      Math.abs(lastLog.lat - lat) > 0.00025 ||
      Math.abs(lastLog.lng - lng) > 0.00025;

    if (movedEnough) {
      await db.run(
        'INSERT INTO location_logs (user_id, lat, lng, accuracy, log_date) VALUES (?, ?, ?, ?, ?)',
        [req.user.id, lat, lng, accuracy || null, today]
      );
    }

    res.json({ ok: true, recorded_at: nowIso });
  } catch (err) {
    console.error('Location ping error:', err);
    res.status(500).json({ message: 'Failed to record location ping.' });
  }
});

// GET /api/location/live (CEO & Marketing Head fetch live pins + today's route trail)
router.get('/live', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'CEO' && req.user.role !== 'MARKETING_HEAD') {
      return res.status(403).json({ message: 'Access restricted to CEO and Marketing Head.' });
    }

    const db = await getDb();
    const today = new Date().toISOString().split('T')[0];

    const team = await db.all(
      `SELECT id, name, email, role, designation, avatar_url, is_active,
              last_lat, last_lng, last_accuracy, last_location_at
       FROM users
       WHERE role IN ('EMPLOYEE', 'MARKETING_HEAD') AND is_active = 1
       ORDER BY role DESC, name ASC`
    );

    const logs = await db.all(
      `SELECT user_id, lat, lng, recorded_at
       FROM location_logs
       WHERE log_date = ?
       ORDER BY id ASC`,
      [today]
    );

    const routesByUser = {};
    logs.forEach((pt) => {
      if (!routesByUser[pt.user_id]) routesByUser[pt.user_id] = [];
      routesByUser[pt.user_id].push([pt.lat, pt.lng, pt.recorded_at]);
    });

    res.json({ team, routesByUser });
  } catch (err) {
    console.error('Get live locations error:', err);
    res.status(500).json({ message: 'Failed to load live locations.' });
  }
});

module.exports = router;