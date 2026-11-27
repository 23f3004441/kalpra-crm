const express = require('express');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const { getDb } = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const homeRoutes = require('./routes/home.routes');
const leadsRoutes = require('./routes/leads.routes');
const tasksRoutes = require('./routes/tasks.routes');
const performanceRoutes = require('./routes/performance.routes');
const profileRoutes = require('./routes/profile.routes');
const headRoutes = require('./routes/head.routes');
const locationRoutes = require('./routes/location.routes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Serve static HTML/CSS/JS frontend & uploaded files from /public
app.use(express.static(path.join(__dirname, '..', 'public')));

// Serve uploaded files (including /tmp/uploads on Vercel serverless)
const uploadDir =
  process.env.UPLOAD_DIR ||
  (process.env.VERCEL ? path.join('/tmp', 'uploads') : path.join(__dirname, '..', 'public', 'uploads'));
app.use('/uploads', express.static(uploadDir));

// Ensure database is initialized before any API route executes (critical for serverless cold starts)
app.use('/api', async (req, res, next) => {
  try {
    await getDb();
    next();
  } catch (err) {
    next(err);
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/home', homeRoutes);
app.use('/api/leads', leadsRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/performance', performanceRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/head', headRoutes);
app.use('/api/location', locationRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'Kalpra Tech CRM', timestamp: new Date().toISOString() });
});

// Default route -> login.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'login.html'));
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ message: err.message || 'Internal server error' });
});

getDb()
  .then(() => {
    if (!process.env.VERCEL) {
      app.listen(PORT, () => {
        console.log(`Kalpra Tech CRM running at http://localhost:${PORT}`);
      });
    }
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
  });

module.exports = app;
