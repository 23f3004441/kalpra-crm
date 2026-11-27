const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const bcrypt = require('bcryptjs');

const dbDir =
  process.env.DB_DIR ||
  (process.env.VERCEL ? path.join('/tmp', 'db') : path.join(__dirname, '..', '..', 'db'));
const dbPath = path.join(dbDir, 'kalpra_crm.sqlite');
let dbInstance = null;
let dbInitPromise = null;

async function initDb() {
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  dbInstance = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  });

  await dbInstance.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('CEO', 'MARKETING_HEAD', 'EMPLOYEE')),
      designation TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      accent_color TEXT DEFAULT '#be185d',
      is_active INTEGER DEFAULT 1,
      last_lat REAL,
      last_lng REAL,
      last_accuracy REAL,
      last_location_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS location_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      accuracy REAL,
      log_date TEXT NOT NULL,
      recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      company_name TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      area TEXT NOT NULL,
      contact TEXT NOT NULL,
      approach TEXT DEFAULT 'Call',
      status TEXT NOT NULL DEFAULT 'NEW'
        CHECK(status IN ('NEW', 'APPROACHED', 'FOLLOW_UP', 'MEETING_SCHEDULED', 'CONVERTED', 'LOST')),
      assigned_to_id INTEGER NOT NULL,
      assigned_by_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assigned_to_id) REFERENCES users(id),
      FOREIGN KEY (assigned_by_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS lead_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL,
      author_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
      FOREIGN KEY (author_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'FOLLOW_UP'
        CHECK(type IN ('CLIENT_MEETING', 'FOLLOW_UP', 'FIELD_VISIT', 'REPORT', 'REMINDER')),
      company_name TEXT DEFAULT '',
      person_name TEXT DEFAULT '',
      person_designation TEXT DEFAULT '',
      contact TEXT DEFAULT '',
      scheduled_date TEXT NOT NULL,
      scheduled_time TEXT DEFAULT '',
      color_tag TEXT DEFAULT 'pink',
      is_important INTEGER DEFAULT 0,
      alarm_enabled INTEGER DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK(status IN ('PENDING', 'COMPLETED')),
      assigned_to_id INTEGER NOT NULL,
      assigned_by_id INTEGER NOT NULL,
      started_at TEXT,
      ended_at TEXT,
      duration_minutes INTEGER DEFAULT 0,
      report_summary TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      report_url TEXT DEFAULT '',
      completed_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assigned_to_id) REFERENCES users(id),
      FOREIGN KEY (assigned_by_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS personal_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT DEFAULT '10:00',
      is_important INTEGER DEFAULT 0,
      color_tag TEXT DEFAULT 'pink',
      reminder_minutes INTEGER DEFAULT 15,
      alarm_enabled INTEGER DEFAULT 1,
      status TEXT DEFAULT 'PENDING',
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      client_name TEXT NOT NULL,
      company_name TEXT DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      stage TEXT NOT NULL DEFAULT 'WON'
        CHECK(stage IN ('PROPOSAL_SENT', 'IN_NEGOTIATION', 'WON', 'LOST')),
      owner_id INTEGER NOT NULL,
      closed_date TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );
  `);

  // Safe migration for existing SQLite databases if tables already existed
  const userCols = await dbInstance.all('PRAGMA table_info(users)');
  const colNames = userCols.map((c) => c.name);
  if (!colNames.includes('last_lat')) {
    await dbInstance.exec(`
      ALTER TABLE users ADD COLUMN last_lat REAL;
      ALTER TABLE users ADD COLUMN last_lng REAL;
      ALTER TABLE users ADD COLUMN last_accuracy REAL;
      ALTER TABLE users ADD COLUMN last_location_at TEXT;
    `);
  }

  const taskCols = await dbInstance.all('PRAGMA table_info(tasks)');
  if (!taskCols.some((c) => c.name === 'person_designation')) {
    await dbInstance.exec("ALTER TABLE tasks ADD COLUMN person_designation TEXT DEFAULT '';");
  }

  const dealCols = await dbInstance.all('PRAGMA table_info(deals)');
  if (!dealCols.some((c) => c.name === 'notes')) {
    await dbInstance.exec("ALTER TABLE deals ADD COLUMN notes TEXT DEFAULT '';");
  }

  // Seed default Kalpra Tech accounts on first run
  const existingUsers = await dbInstance.get('SELECT COUNT(*) as count FROM users');
  if (existingUsers.count === 0) {
    const defaultHash = await bcrypt.hash('Kalpra@123', 10);

    await dbInstance.run(
      `INSERT INTO users (name, email, password_hash, role, designation, bio)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        'CEO — Kalpra Tech',
        'ceo@kalpratech.com',
        defaultHash,
        'CEO',
        'Chief Executive Officer',
        'Leading strategic growth and innovation at Kalpra Tech.',
      ]
    );

    const headRes = await dbInstance.run(
      `INSERT INTO users (name, email, password_hash, role, designation, bio)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        'Marketing Head',
        'head@kalpratech.com',
        defaultHash,
        'MARKETING_HEAD',
        'Head of Marketing',
        'Driving enterprise client acquisition and team execution.',
      ]
    );

    const shivaniRes = await dbInstance.run(
      `INSERT INTO users (name, email, password_hash, role, designation, bio, last_lat, last_lng, last_location_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Shivani',
        'shivani@kalpratech.com',
        defaultHash,
        'EMPLOYEE',
        'Marketing Executive',
        'Field & enterprise marketing specialist at Kalpra Tech.',
        17.4435,
        78.3772,
        new Date().toISOString(),
      ]
    );

    const today = new Date().toISOString().split('T')[0];

    // Seed sample today's field route stops in Hyderabad for Shivani
    await dbInstance.run(
      `INSERT INTO location_logs (user_id, lat, lng, accuracy, log_date)
       VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)`,
      [
        shivaniRes.lastID, 17.4326, 78.4071, 18, today,
        shivaniRes.lastID, 17.4401, 78.3489, 15, today,
        shivaniRes.lastID, 17.4435, 78.3772, 12, today,
      ]
    );

    const lead1 = await dbInstance.run(
      `INSERT INTO leads (name, company_name, designation, area, contact, approach, status, assigned_to_id, assigned_by_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Rohan Mehta',
        'Apex Logistics',
        'Operations Head',
        'HITEC City',
        '9876543210',
        'In-Person Visit',
        'MEETING_SCHEDULED',
        shivaniRes.lastID,
        headRes.lastID,
      ]
    );

    await dbInstance.run(
      `INSERT INTO leads (name, company_name, designation, area, contact, approach, status, assigned_to_id, assigned_by_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Priya Nair',
        'Nova Retail',
        'Marketing Manager',
        'Gachibowli',
        '9123456780',
        'Call',
        'FOLLOW_UP',
        shivaniRes.lastID,
        shivaniRes.lastID,
      ]
    );

    await dbInstance.run(
      `INSERT INTO lead_notes (lead_id, author_id, author_name, content)
       VALUES (?, ?, ?, ?)`,
      [
        lead1.lastID,
        shivaniRes.lastID,
        'Shivani',
        'Initial discovery call went well; requested a custom demo for next week.',
      ]
    );

    await dbInstance.run(
      `INSERT INTO tasks (title, type, company_name, person_name, contact, scheduled_date, scheduled_time, color_tag, is_important, alarm_enabled, status, assigned_to_id, assigned_by_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Client Demo — Apex Logistics',
        'CLIENT_MEETING',
        'Apex Logistics',
        'Rohan Mehta',
        '9876543210',
        today,
        '11:30',
        'pink',
        1,
        1,
        'PENDING',
        shivaniRes.lastID,
        headRes.lastID,
      ]
    );

    await dbInstance.run(
      `INSERT INTO deals (title, client_name, company_name, amount, stage, owner_id, closed_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        'Enterprise CRM Rollout',
        'Karthik Verma',
        'Skyline Tech',
        300000,
        'WON',
        shivaniRes.lastID,
        today,
      ]
    );

    await dbInstance.run(
      `INSERT INTO calendar_events (user_id, title, event_date, event_time, is_important, color_tag, reminder_minutes, alarm_enabled, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        shivaniRes.lastID,
        'Apex Logistics Demo Prep',
        today,
        '11:00',
        1,
        'pink',
        15,
        1,
        'PENDING',
        'Review enterprise pricing deck before client call.',
      ]
    );

    await dbInstance.run(
      `INSERT INTO personal_notes (user_id, content) VALUES (?, ?)`,
      [shivaniRes.lastID, 'Follow up with Priya Nair from Nova Retail on proposal feedback.']
    );
  }

  return dbInstance;
}

async function getDb() {
  if (dbInstance) return dbInstance;
  if (!dbInitPromise) {
    dbInitPromise = initDb().catch((err) => {
      dbInitPromise = null;
      dbInstance = null;
      throw err;
    });
  }
  return dbInitPromise;
}

module.exports = { getDb };