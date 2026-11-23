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

// GET /api/home?date=YYYY-MM-DD&month=YYYY-MM
router.get('/', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const selectedDate = req.query.date || new Date().toISOString().split('T')[0];
    const monthPrefix = req.query.month || selectedDate.slice(0, 7);

    const tasksForDay = await db.all(
      'SELECT * FROM tasks WHERE assigned_to_id = ? AND scheduled_date = ? ORDER BY id DESC',
      [req.user.id, selectedDate]
    );

    const monthTasks = await db.all(
      'SELECT id, title, type, scheduled_date, status FROM tasks WHERE assigned_to_id = ? AND scheduled_date LIKE ? ORDER BY id ASC',
      [req.user.id, `${monthPrefix}%`]
    );

    const monthEvents = await db.all(
      'SELECT * FROM calendar_events WHERE user_id = ? AND event_date LIKE ? ORDER BY event_time ASC',
      [req.user.id, `${monthPrefix}%`]
    );

    const eventsForDay = await db.all(
      'SELECT * FROM calendar_events WHERE user_id = ? AND event_date = ? ORDER BY event_time ASC',
      [req.user.id, selectedDate]
    );

    const todayIso = new Date().toISOString().split('T')[0];
    const todayAlarms = await db.all(
      "SELECT * FROM calendar_events WHERE user_id = ? AND event_date = ? AND alarm_enabled = 1 AND status != 'COMPLETED'",
      [req.user.id, todayIso]
    );

    const notes = await db.all(
      'SELECT * FROM personal_notes WHERE user_id = ? ORDER BY id DESC',
      [req.user.id]
    );

    res.json({
      selectedDate,
      tasksForDay,
      monthTasks,
      monthEvents,
      eventsForDay,
      todayAlarms,
      notes,
    });
  } catch (err) {
    console.error('Home data error:', err);
    res.status(500).json({ message: 'Failed to load home data.' });
  }
});

// PATCH /api/home/tasks/:id/complete (One-way permanent lock — Done remains Done)
router.patch('/tasks/:id/complete', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const task = await db.get('SELECT * FROM tasks WHERE id = ? AND assigned_to_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    if (task.status === 'COMPLETED') {
      return res.status(400).json({ message: 'Task is already completed and locked.' });
    }

    await db.run("UPDATE tasks SET status = 'COMPLETED' WHERE id = ?", [task.id]);
    res.json({ id: task.id, status: 'COMPLETED' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to complete task.' });
  }
});

// POST /api/home/events (Mark Important Date / Add Calendar Event + Alarm)
router.post('/events', authMiddleware, async (req, res) => {
  try {
    const { title, event_date, event_time, is_important, color_tag, reminder_minutes, alarm_enabled, notes } = req.body;
    if (!title || !event_date) {
      return res.status(400).json({ message: 'Title and date are required.' });
    }

    const db = await getDb();
    const result = await db.run(
      `INSERT INTO calendar_events (user_id, title, event_date, event_time, is_important, color_tag, reminder_minutes, alarm_enabled, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
      [
        req.user.id,
        title.trim(),
        event_date,
        event_time || '10:00',
        is_important ? 1 : 0,
        color_tag || 'pink',
        Number(reminder_minutes ?? 15),
        alarm_enabled ? 1 : 0,
        notes || '',
      ]
    );

    const created = await db.get('SELECT * FROM calendar_events WHERE id = ?', [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    console.error('Create event error:', err);
    res.status(500).json({ message: 'Failed to save calendar event.' });
  }
});

// PATCH /api/home/events/:id/complete (One-way permanent lock for calendar events)
router.patch('/events/:id/complete', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    const ev = await db.get('SELECT * FROM calendar_events WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    if (ev.status === 'COMPLETED') {
      return res.status(400).json({ message: 'Event is already completed and locked.' });
    }

    await db.run("UPDATE calendar_events SET status = 'COMPLETED' WHERE id = ?", [ev.id]);
    res.json({ id: ev.id, status: 'COMPLETED' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to complete event.' });
  }
});

// DELETE /api/home/events/:id
router.delete('/events/:id', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    await db.run('DELETE FROM calendar_events WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete event.' });
  }
});

// POST /api/home/notes
router.post('/notes', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Note cannot be empty.' });
    }
    const db = await getDb();
    const result = await db.run(
      'INSERT INTO personal_notes (user_id, content) VALUES (?, ?)',
      [req.user.id, content.trim()]
    );
    const created = await db.get('SELECT * FROM personal_notes WHERE id = ?', [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ message: 'Failed to save note.' });
  }
});

// DELETE /api/home/notes/:id
router.delete('/notes/:id', authMiddleware, async (req, res) => {
  try {
    const db = await getDb();
    await db.run('DELETE FROM personal_notes WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete note.' });
  }
});

module.exports = router;