const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbFile = path.resolve(process.env.DATABASE_FILE || './storage/data/skillbridge.sqlite');
fs.mkdirSync(path.dirname(dbFile), { recursive: true });
const db = new Database(dbFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'student',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS profiles (
 user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 name TEXT, email TEXT, college TEXT, department TEXT, year TEXT,
 graduation TEXT, interest TEXT, goal TEXT, about TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS portfolio_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 category TEXT NOT NULL CHECK(category IN ('resume','certificates','projects')),
 original_name TEXT NOT NULL, stored_name TEXT NOT NULL UNIQUE,
 mime_type TEXT NOT NULL, size INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS skill_assessments (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 skill TEXT NOT NULL, score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS roadmap_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 position INTEGER NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
 completed INTEGER NOT NULL DEFAULT 0,
 UNIQUE(user_id, position)
);
CREATE TABLE IF NOT EXISTS opportunities (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 title TEXT NOT NULL, company TEXT NOT NULL, location TEXT NOT NULL,
 category TEXT NOT NULL, kind TEXT NOT NULL, description TEXT NOT NULL,
 is_active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS applications (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE SET NULL,
 role TEXT NOT NULL, company TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'submitted',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id, role, company)
);
`);

const seed = db.prepare(`INSERT INTO opportunities
(title,company,location,category,kind,description)
SELECT @title,@company,@location,@category,@kind,@description
WHERE NOT EXISTS (SELECT 1 FROM opportunities WHERE title=@title AND company=@company)`);
[
 ['Frontend Developer Intern','NovaTech Solutions','Remote / Hybrid','Web Development','internship','Build accessible responsive web interfaces.'],
 ['Software Engineering Intern','DataSpring Labs','On-site','Software Engineering','internship','Work with a product engineering team.'],
 ['Junior Web Developer','Arcline Digital','Hybrid','Frontend Development','entry','Support development of web applications.'],
 ['Backend Development Intern','CodeCraft Studio','Remote','Backend & APIs','internship','Learn API development and database integration.']
].forEach(([title,company,location,category,kind,description])=>seed.run({title,company,location,category,kind,description}));

module.exports = db;
