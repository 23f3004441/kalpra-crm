# Kalpra Tech CRM 🚀

> Internal Sales & Marketing Team CRM for **Kalpra Tech**.  
> Built with Node.js, Express, SQLite, and vanilla HTML/CSS/JavaScript with responsive dashboards for CEO, Marketing Head, and Employees.

---

## 🌟 Key Features

- **Multi-Role Access Control**:
  - **CEO**: High-level revenue oversight, deal pipelines, conversion metrics, team-wide activity overview.
  - **Marketing Head**: Lead distribution, assigning schedules, team performance tracking, pipeline health.
  - **Employee / Executive**: Personal dashboard, assigned leads, daily scheduled tasks, calendar events, sticky notes, and performance stats.
- **Lead Management**: Filter, update status, track approaches (Call, LinkedIn, In-Person), and threaded activity notes.
- **Task & Schedule Tracker**: Track meetings, calls, demos, upload visit photos, and log meeting minutes.
- **Calendar & Alarms**: Important dates, reminder alerts, and monthly target reviews.
- **Profile Customization**: Accent colors, personal bio, avatar uploads, and password security.
- **Zero-Setup Database**: Automatic SQLite schema generation and sample data seeding on startup.

---

## 🔑 Default Login Credentials

All seeded accounts use the default password: **`Kalpra@123`**

| Role | Email | Password |
|---|---|---|
| **CEO** | `ceo@kalpratech.com` | `Kalpra@123` |
| **Marketing Head** | `head@kalpratech.com` | `Kalpra@123` |
| **Employee (Shivani)** | `shivani@kalpratech.com` | `Kalpra@123` |

---

## 💻 Local Setup & Development

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v16 or higher)
- npm or pnpm

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/sravani216/CRM-Kalpra.git
cd CRM-Kalpra

# Install dependencies
npm install

# Start development server
npm start
```

Open your browser and navigate to:
```
http://localhost:5000
```

---

## 🚀 Deployment Options

### Option A: Render (Recommended for SQLite persistence)
1. Go to [Render Dashboard](https://dashboard.render.com/).
2. Click **New +** > **Web Service**.
3. Connect your GitHub repository: `sravani216/CRM-Kalpra`.
4. Set the following settings:
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Click **Deploy Web Service**.

*(Alternatively, use `render.yaml` for 1-click Blueprint deployment).*

### Option B: Vercel
1. Import `sravani216/CRM-Kalpra` in [Vercel Dashboard](https://vercel.com/new).
2. The included `vercel.json` will automatically configure the serverless entrypoint.
3. Deploy!

### Option C: Railway
1. Go to [Railway](https://railway.app/).
2. Click **New Project** > **Deploy from GitHub repo**.
3. Select `sravani216/CRM-Kalpra`.
4. Railway will automatically detect Node.js and run `npm start`.

---

## 🛠️ Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: SQLite3 (`sqlite`, `sqlite3`)
- **Authentication**: JWT (`jsonwebtoken`), `bcryptjs`
- **File Uploads**: `multer`
- **Frontend**: HTML5, CSS3, Vanilla JS, Lucide icons

---

## 📄 License
ISC © Kalpra Tech
