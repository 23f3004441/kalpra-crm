const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const bcrypt = require('bcryptjs');

let dbInstance = null;

async function getDb() {
  if (dbInstance) return dbInstance;

  const dbDir = process.env.DB_DIR || (process.env.VERCEL ? path.join('/tmp', 'db') : path.join(__dirname, '..', '..', 'db'));
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  dbInstance = await open({
    filename: path.join(dbDir, 'kalpra.db'),
    driver: sqlite3.Database,
  });

  await dbInstance.exec('PRAGMA foreign_keys = ON;');

  // 1. Users Table
  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('CEO', 'MARKETING_HEAD', 'EMPLOYEE')),
      designation TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      accent_color TEXT DEFAULT '#be185d',
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 2. Tasks / Schedules Table
  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      type TEXT DEFAULT 'CLIENT_MEETING',
      company_name TEXT DEFAULT '',
      person_name TEXT DEFAULT '',
      person_designation TEXT DEFAULT '',
      contact TEXT DEFAULT '',
      scheduled_date TEXT NOT NULL,
      status TEXT DEFAULT 'PENDING',
      duration_minutes INTEGER DEFAULT 0,
      photo_url TEXT DEFAULT '',
      report_url TEXT DEFAULT '',
      report_summary TEXT DEFAULT '',
      assigned_to_id INTEGER NOT NULL,
      assigned_by_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assigned_to_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // 3. Personal Sticky Notes Table
  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS personal_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // 4. Google Calendar Events, Important Dates & Alarms Table
  await dbInstance.exec(`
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
  `);

  try {
    await dbInstance.exec("ALTER TABLE calendar_events ADD COLUMN status TEXT DEFAULT 'PENDING'");
  } catch (e) {}

  // 5. Leads Table
  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      company_name TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      area TEXT NOT NULL,
      contact TEXT NOT NULL,
      approach TEXT DEFAULT 'Call',
      status TEXT DEFAULT 'NEW',
      assigned_to_id INTEGER NOT NULL,
      assigned_by_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assigned_to_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_by_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  // 6. Per-Lead Private Notes Thread
  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS lead_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL,
      author_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
    );
  `);

  // 7. Deals & Revenue Table (Shared with Marketing Head & CEO)
  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      client_name TEXT NOT NULL,
      company_name TEXT DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      stage TEXT NOT NULL DEFAULT 'WON' CHECK (stage IN ('PROPOSAL_SENT', 'IN_NEGOTIATION', 'WON', 'LOST')),
      closed_date TEXT NOT NULL,
      owner_id INTEGER NOT NULL,
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Seed default 3 accounts if empty
  const existing = await dbInstance.get('SELECT COUNT(*) as count FROM users');
  if (existing.count === 0) {
    const defaultPassword = await bcrypt.hash('Kalpra@123', 10);
    await dbInstance.run(
      `INSERT INTO users (name, email, password_hash, role, designation) VALUES 
       (?, ?, ?, ?, ?),
       (?, ?, ?, ?, ?),
       (?, ?, ?, ?, ?)`,
      [
        'Executive CEO', 'ceo@kalpratech.com', defaultPassword, 'CEO', 'Chief Executive Officer',
        'Marketing Head', 'head@kalpratech.com', defaultPassword, 'MARKETING_HEAD', 'Head of Marketing',
        'Shivani', 'shivani@kalpratech.com', defaultPassword, 'EMPLOYEE', 'Marketing Executive'
      ]
    );
  }

  // Seed sample data for Shivani
  const shivani = await dbInstance.get("SELECT id FROM users WHERE email = 'shivani@kalpratech.com'");
  const head = await dbInstance.get("SELECT id FROM users WHERE email = 'head@kalpratech.com'");

  if (shivani) {
    const now = new Date();
    const today = now.toISOString().split('T')[0];

    const taskCount = await dbInstance.get('SELECT COUNT(*) as count FROM tasks WHERE assigned_to_id = ?', [shivani.id]);
    if (taskCount.count === 0) {
      await dbInstance.run(
        `INSERT INTO tasks (title, type, company_name, person_name, person_designation, contact, scheduled_date, status, assigned_to_id) VALUES
         (?, 'CLIENT_MEETING', 'Apex Retail Pvt Ltd', 'Arjun Mehta', 'Marketing Director', '9876543210', ?, 'PENDING', ?),
         (?, 'FOLLOW_UP', 'Nova Wellness', 'Priya Nair', 'Founder', '9123456780', ?, 'PENDING', ?)`,
        ['Product Demo & Pitch', today, shivani.id, 'Proposal Follow-up Call', today, shivani.id]
      );
    }

    const noteCount = await dbInstance.get('SELECT COUNT(*) as count FROM personal_notes WHERE user_id = ?', [shivani.id]);
    if (noteCount.count === 0) {
      await dbInstance.run(
        'INSERT INTO personal_notes (user_id, content) VALUES (?, ?), (?, ?)',
        [
          shivani.id, 'Send updated brochure to Apex Retail before 4 PM.',
          shivani.id, 'Check Secunderabad & Madhapur tech park leads tomorrow.'
        ]
      );
    }

    const eventCount = await dbInstance.get('SELECT COUNT(*) as count FROM calendar_events WHERE user_id = ?', [shivani.id]);
    if (eventCount.count === 0) {
      await dbInstance.run(
        `INSERT INTO calendar_events (user_id, title, event_date, event_time, is_important, color_tag, reminder_minutes, alarm_enabled, status, notes)
         VALUES (?, ?, ?, '11:30', 1, 'pink', 15, 1, 'PENDING', ?)`,
        [shivani.id, 'Monthly Target Review with Head', today, 'Prepare lead conversion numbers']
      );
    }

    const leadCount = await dbInstance.get('SELECT COUNT(*) as count FROM leads');
    if (leadCount.count === 0) {
      const l1 = await dbInstance.run(
        `INSERT INTO leads (name, company_name, designation, area, contact, approach, status, assigned_to_id, assigned_by_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Arjun Mehta', 'Apex Retail Pvt Ltd', 'Marketing Director', 'Madhapur', '9876543210', 'In-Person Visit', 'MEETING_SCHEDULED', shivani.id, shivani.id]
      );
      await dbInstance.run(
        'INSERT INTO lead_notes (lead_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
        [l1.lastID, shivani.id, 'Shivani', 'Visited Madhapur office; interested in enterprise package.']
      );

      const l2 = await dbInstance.run(
        `INSERT INTO leads (name, company_name, designation, area, contact, approach, status, assigned_to_id, assigned_by_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Priya Nair', 'Nova Wellness', 'Founder', 'Secunderabad', '9123456780', 'Call', 'FOLLOW_UP', shivani.id, head ? head.id : shivani.id]
      );
      await dbInstance.run(
        'INSERT INTO lead_notes (lead_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
        [l2.lastID, head ? head.id : shivani.id, 'Marketing Head', 'High-priority inbound inquiry from Secunderabad. Please follow up today.']
      );

      const l3 = await dbInstance.run(
        `INSERT INTO leads (name, company_name, designation, area, contact, approach, status, assigned_to_id, assigned_by_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ['Rohan Deshmukh', 'CloudBridge Labs', 'VP Operations', 'Gachibowli', '9988776655', 'LinkedIn', 'CONVERTED', shivani.id, shivani.id]
      );
      await dbInstance.run(
        'INSERT INTO lead_notes (lead_id, author_id, author_name, content) VALUES (?, ?, ?, ?)',
        [l3.lastID, shivani.id, 'Shivani', 'Signed annual CRM onboarding contract.']
      );
    }

    const dealCount = await dbInstance.get('SELECT COUNT(*) as count FROM deals');
    if (dealCount.count === 0) {
      const m1 = new Date(now.getFullYear(), now.getMonth() - 2, 15).toISOString().split('T')[0];
      const m2 = new Date(now.getFullYear(), now.getMonth() - 1, 18).toISOString().split('T')[0];
      await dbInstance.run(
        `INSERT INTO deals (title, client_name, company_name, amount, stage, closed_date, owner_id, notes) VALUES
         (?, 'Rohan Deshmukh', 'CloudBridge Labs', 85000, 'WON', ?, ?, 'Annual subscription closed'),
         (?, 'Karthik Varma', 'Verve Logistics', 120000, 'WON', ?, ?, 'Multi-branch marketing rollout'),
         (?, 'Arjun Mehta', 'Apex Retail Pvt Ltd', 95000, 'IN_NEGOTIATION', ?, ?, 'Final pricing review scheduled')`,
        ['Enterprise CRM License', m1, shivani.id, 'Growth Suite Package', m2, shivani.id, 'Retail Automation Suite', today, shivani.id]
      );
    }
  }

  return dbInstance;
}

module.exports = { getDb };