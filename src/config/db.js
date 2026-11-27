const path = require('path');
const fs = require('fs');
const os = require('os');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const bcrypt = require('bcryptjs');

const dbDir = process.env.DB_DIR || (process.env.VERCEL ? path.join(os.tmpdir(), 'db') : path.join(__dirname, '..', '..', 'db'));
const dbPath = path.join(dbDir, 'kalpra_crm.sqlite');
let cachedDb = null;
let dbInitPromise = null;

async function getDb() {
  if (cachedDb) return cachedDb;
  if (dbInitPromise) return dbInitPromise;

  dbInitPromise = initDatabase().catch((err) => {
    dbInitPromise = null;
    throw err;
  });

  return dbInitPromise;
}

async function initDatabase() {
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const dbInstance = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  });

  // Enable WAL mode for high concurrency and performance, plus foreign key enforcement
  await dbInstance.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);

  // 1. Ensure all base tables exist
  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK(LENGTH(TRIM(name)) >= 2 AND LENGTH(name) <= 100),
      email TEXT COLLATE NOCASE UNIQUE NOT NULL CHECK(LENGTH(email) <= 120 AND email LIKE '%@%.%'),
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('CEO', 'MARKETING_HEAD', 'EMPLOYEE')),
      designation TEXT DEFAULT '' CHECK(LENGTH(designation) <= 100),
      avatar_url TEXT DEFAULT '',
      bio TEXT DEFAULT '' CHECK(LENGTH(bio) <= 500),
      accent_color TEXT DEFAULT '#a855f7',
      is_active INTEGER DEFAULT 1 CHECK(is_active IN (0, 1)),
      last_lat REAL CHECK(last_lat IS NULL OR (last_lat BETWEEN -90 AND 90)),
      last_lng REAL CHECK(last_lng IS NULL OR (last_lng BETWEEN -180 AND 180)),
      last_accuracy REAL CHECK(last_accuracy IS NULL OR last_accuracy >= 0),
      last_location_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS location_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90),
      lng REAL NOT NULL CHECK(lng BETWEEN -180 AND 180),
      accuracy REAL CHECK(accuracy IS NULL OR accuracy >= 0),
      log_date TEXT NOT NULL CHECK(LENGTH(log_date) = 10),
      recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK(LENGTH(TRIM(name)) >= 2 AND LENGTH(name) <= 120),
      company_name TEXT DEFAULT '' CHECK(LENGTH(company_name) <= 150),
      designation TEXT DEFAULT '' CHECK(LENGTH(designation) <= 100),
      area TEXT NOT NULL CHECK(LENGTH(TRIM(area)) >= 2 AND LENGTH(area) <= 120),
      contact TEXT NOT NULL UNIQUE CHECK(LENGTH(contact) <= 10 AND LENGTH(contact) >= 7 AND contact NOT GLOB '*[^0-9]*'),
      approach TEXT DEFAULT 'Call' CHECK(approach IN ('Call', 'In-Person Visit', 'WhatsApp', 'Email', 'LinkedIn')),
      status TEXT NOT NULL DEFAULT 'NEW'
        CHECK(status IN ('NEW', 'APPROACHED', 'FOLLOW_UP', 'MEETING_SCHEDULED', 'CONVERTED', 'LOST')),
      assigned_to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      assigned_by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS lead_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author_name TEXT DEFAULT '',
      content TEXT NOT NULL CHECK(LENGTH(TRIM(content)) > 0 AND LENGTH(content) <= 3000),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      title TEXT NOT NULL CHECK(LENGTH(TRIM(title)) >= 2 AND LENGTH(title) <= 200),
      type TEXT NOT NULL DEFAULT 'CLIENT_MEETING'
        CHECK(type IN ('CLIENT_MEETING', 'FOLLOW_UP', 'FIELD_VISIT', 'REPORT', 'REMINDER')),
      company_name TEXT DEFAULT '' CHECK(LENGTH(company_name) <= 150),
      person_name TEXT DEFAULT '' CHECK(LENGTH(person_name) <= 120),
      person_designation TEXT DEFAULT '' CHECK(LENGTH(person_designation) <= 100),
      contact TEXT DEFAULT '' CHECK(contact = '' OR (LENGTH(contact) <= 10 AND contact NOT GLOB '*[^0-9]*')),
      scheduled_date TEXT NOT NULL CHECK(scheduled_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
      scheduled_time TEXT DEFAULT '',
      color_tag TEXT DEFAULT 'indigo',
      is_important INTEGER DEFAULT 0 CHECK(is_important IN (0, 1)),
      alarm_enabled INTEGER DEFAULT 0 CHECK(alarm_enabled IN (0, 1)),
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK(status IN ('PENDING', 'COMPLETED', 'CANCELLED')),
      assigned_to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      assigned_by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      duration_minutes INTEGER DEFAULT 0 CHECK(duration_minutes >= 0),
      report_summary TEXT DEFAULT '' CHECK(LENGTH(report_summary) <= 3000),
      photo_url TEXT DEFAULT '',
      report_url TEXT DEFAULT '',
      started_at TEXT,
      ended_at TEXT,
      completed_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      title TEXT NOT NULL CHECK(LENGTH(TRIM(title)) >= 2 AND LENGTH(title) <= 200),
      client_name TEXT NOT NULL CHECK(LENGTH(TRIM(client_name)) >= 2 AND LENGTH(client_name) <= 120),
      company_name TEXT DEFAULT '' CHECK(LENGTH(company_name) <= 150),
      amount REAL NOT NULL DEFAULT 0 CHECK(amount >= 0),
      stage TEXT NOT NULL DEFAULT 'WON'
        CHECK(stage IN ('PROPOSAL_SENT', 'IN_NEGOTIATION', 'WON', 'LOST')),
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      closed_date TEXT NOT NULL CHECK(closed_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
      notes TEXT DEFAULT '' CHECK(LENGTH(notes) <= 2000),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL CHECK(LENGTH(TRIM(title)) >= 1 AND LENGTH(title) <= 200),
      event_date TEXT NOT NULL CHECK(event_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
      event_time TEXT DEFAULT '10:00',
      is_important INTEGER DEFAULT 0 CHECK(is_important IN (0, 1)),
      color_tag TEXT DEFAULT 'indigo',
      reminder_minutes INTEGER DEFAULT 15 CHECK(reminder_minutes >= 0),
      alarm_enabled INTEGER DEFAULT 0 CHECK(alarm_enabled IN (0, 1)),
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK(status IN ('PENDING', 'COMPLETED')),
      notes TEXT DEFAULT '' CHECK(LENGTH(notes) <= 1000),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS personal_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL CHECK(LENGTH(TRIM(content)) > 0 AND LENGTH(content) <= 3000),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 2. Safe migrations for existing databases to ensure columns exist
  const userCols = (await dbInstance.all('PRAGMA table_info(users)')).map((c) => c.name);
  if (!userCols.includes('last_lat')) {
    await dbInstance.exec(`
      ALTER TABLE users ADD COLUMN last_lat REAL;
      ALTER TABLE users ADD COLUMN last_lng REAL;
      ALTER TABLE users ADD COLUMN last_accuracy REAL;
      ALTER TABLE users ADD COLUMN last_location_at TEXT;
    `);
  }

  const taskCols = (await dbInstance.all('PRAGMA table_info(tasks)')).map((c) => c.name);
  if (!taskCols.includes('lead_id')) {
    await dbInstance.exec(`ALTER TABLE tasks ADD COLUMN lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL;`);
  }
  if (!taskCols.includes('person_designation')) {
    await dbInstance.exec(`ALTER TABLE tasks ADD COLUMN person_designation TEXT DEFAULT '';`);
  }

  const dealCols = (await dbInstance.all('PRAGMA table_info(deals)')).map((c) => c.name);
  if (!dealCols.includes('lead_id')) {
    await dbInstance.exec(`ALTER TABLE deals ADD COLUMN lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL;`);
  }
  if (!dealCols.includes('notes')) {
    await dbInstance.exec(`ALTER TABLE deals ADD COLUMN notes TEXT DEFAULT '';`);
  }

  // 3. Migrate leads table if old version lacked the strict 10-digit CHECK and UNIQUE constraint
  const leadTableSql = await dbInstance.get("SELECT sql FROM sqlite_master WHERE type='table' AND name='leads'");
  if (leadTableSql && !leadTableSql.sql.includes('LENGTH(contact) <= 10')) {
    await dbInstance.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE IF NOT EXISTS leads_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL CHECK(LENGTH(TRIM(name)) >= 2 AND LENGTH(name) <= 120),
        company_name TEXT DEFAULT '' CHECK(LENGTH(company_name) <= 150),
        designation TEXT DEFAULT '' CHECK(LENGTH(designation) <= 100),
        area TEXT NOT NULL CHECK(LENGTH(TRIM(area)) >= 2 AND LENGTH(area) <= 120),
        contact TEXT NOT NULL UNIQUE CHECK(LENGTH(contact) <= 10 AND LENGTH(contact) >= 7 AND contact NOT GLOB '*[^0-9]*'),
        approach TEXT DEFAULT 'Call' CHECK(approach IN ('Call', 'In-Person Visit', 'WhatsApp', 'Email', 'LinkedIn')),
        status TEXT NOT NULL DEFAULT 'NEW'
          CHECK(status IN ('NEW', 'APPROACHED', 'FOLLOW_UP', 'MEETING_SCHEDULED', 'CONVERTED', 'LOST')),
        assigned_to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        assigned_by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      INSERT OR IGNORE INTO leads_new (id, name, company_name, designation, area, contact, approach, status, assigned_to_id, assigned_by_id, created_at, updated_at)
      SELECT id, name, company_name, designation, area, SUBSTR(contact, 1, 10), approach, status, assigned_to_id, assigned_by_id, created_at, updated_at
      FROM leads;

      DROP TABLE leads;
      ALTER TABLE leads_new RENAME TO leads;
      PRAGMA foreign_keys = ON;
    `);
  }

  // 4. Create indexes now that all columns are guaranteed to exist
  await dbInstance.exec(`
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_leads_contact ON leads(contact);
    CREATE INDEX IF NOT EXISTS idx_leads_assigned_to ON leads(assigned_to_id);
    CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
    CREATE INDEX IF NOT EXISTS idx_tasks_assigned_date ON tasks(assigned_to_id, scheduled_date);
    CREATE INDEX IF NOT EXISTS idx_tasks_lead_id ON tasks(lead_id);
    CREATE INDEX IF NOT EXISTS idx_deals_owner ON deals(owner_id);
    CREATE INDEX IF NOT EXISTS idx_calendar_user_date ON calendar_events(user_id, event_date);
    CREATE INDEX IF NOT EXISTS idx_location_user_date ON location_logs(user_id, log_date);
    CREATE INDEX IF NOT EXISTS idx_personal_notes_user ON personal_notes(user_id);
  `);

  // 5. Seed default Kalpra Tech accounts on first run
  const existingUsers = await dbInstance.get('SELECT COUNT(*) as count FROM users');
  if (existingUsers.count === 0) {
    const defaultHash = await bcrypt.hash('Kalpra@123', 10);

    await dbInstance.run(
      `INSERT INTO users (name, email, password_hash, role, designation, bio, accent_color)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        'CEO — Kalpra Tech',
        'ceo@kalpratech.com',
        defaultHash,
        'CEO',
        'Chief Executive Officer',
        'Leading strategic growth and innovation at Kalpra Tech.',
        '#4f46e5',
      ]
    );

    const headRes = await dbInstance.run(
      `INSERT INTO users (name, email, password_hash, role, designation, bio, accent_color)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        'Marketing Head',
        'head@kalpratech.com',
        defaultHash,
        'MARKETING_HEAD',
        'Head of Marketing',
        'Driving enterprise client acquisition and team execution.',
        '#4f46e5',
      ]
    );

    const shivaniRes = await dbInstance.run(
      `INSERT INTO users (name, email, password_hash, role, designation, bio, accent_color, last_lat, last_lng, last_location_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Shivani',
        'shivani@kalpratech.com',
        defaultHash,
        'EMPLOYEE',
        'Marketing Executive',
        'Field & enterprise marketing specialist at Kalpra Tech.',
        '#4f46e5',
        17.4435,
        78.3772,
        new Date().toISOString(),
      ]
    );

    const today = new Date().toISOString().split('T')[0];

    // Seed sample Hyderabad GPS route trail for Shivani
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

    const lead2 = await dbInstance.run(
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
      `INSERT INTO tasks (title, type, lead_id, company_name, person_name, person_designation, contact, scheduled_date, scheduled_time, color_tag, is_important, alarm_enabled, status, assigned_to_id, assigned_by_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Client Demo — Apex Logistics',
        'CLIENT_MEETING',
        lead1.lastID,
        'Apex Logistics',
        'Rohan Mehta',
        'Operations Head',
        '9876543210',
        today,
        '11:30',
        'indigo',
        1,
        1,
        'PENDING',
        shivaniRes.lastID,
        headRes.lastID,
      ]
    );

    await dbInstance.run(
      `INSERT INTO deals (lead_id, title, client_name, company_name, amount, stage, owner_id, closed_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        lead1.lastID,
        'Enterprise CRM Rollout',
        'Karthik Verma',
        'Skyline Tech',
        300000,
        'WON',
        shivaniRes.lastID,
        today,
        'Annual license upfront payment received.',
      ]
    );

    await dbInstance.run(
      `INSERT INTO calendar_events (user_id, title, event_date, event_time, is_important, color_tag, reminder_minutes, alarm_enabled, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        shivaniRes.lastID,
        'Monthly Target Review & Demo',
        today,
        '15:00',
        1,
        'indigo',
        15,
        1,
        'PENDING',
        'Review H2 quarterly metrics with Marketing Head.',
      ]
    );

    await dbInstance.run(
      `INSERT INTO personal_notes (user_id, content)
       VALUES (?, ?)`,
      [
        shivaniRes.lastID,
        'Follow up with Apex Logistics on demo deck before Thursday 11 AM.',
      ]
    );
  }

  cachedDb = dbInstance;
  return dbInstance;
}

module.exports = { getDb };
