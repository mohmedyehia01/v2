const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

// ===============================
// 🗂️ إنشاء مجلد قاعدة البيانات
// ===============================
const dataDir = path.join(process.cwd(), "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

// ===============================
// 💾 إنشاء / فتح قاعدة البيانات
// ===============================
const dbPath = path.join(dataDir, "tebarak.db");
const db = new Database(dbPath);

// ===============================
// 👨‍🎓 جدول الطلاب
// ===============================
db.prepare(
  `
  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    stage TEXT,
    subject TEXT,
    teacher TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )
`
).run();

// ===============================
// 👥 جدول المجموعات
// ===============================
db.prepare(
  `
  CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    stage TEXT,
    subject TEXT,
    teacher TEXT,
    days TEXT,
    time TEXT
  )
`
).run();

// ===============================
// 🔗 جدول ربط الطلاب بالمجموعات
// ===============================
db.prepare(
  `
  CREATE TABLE IF NOT EXISTS group_students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    joined_at TEXT DEFAULT (datetime('now')),
    UNIQUE(group_id, student_id)
  )
`
).run();

// ===============================
// 🗓️ جدول الحضور
// ===============================
db.prepare(
  `
  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    present INTEGER DEFAULT 0,
    UNIQUE(group_id, student_id, date)
  )
`
).run();

// ===============================
// 💰 جدول الدفع
// ===============================
db.prepare(
  `
  CREATE TABLE IF NOT EXISTS group_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER,
    student_id INTEGER NOT NULL,
    paid INTEGER DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now')),
    UNIQUE(group_id, student_id)
  )
`
).run();

// ===============================
// 🗓️ جدول دورات الشهر لكل طالب
// ===============================
db.prepare(
  `
  CREATE TABLE IF NOT EXISTS student_cycles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    group_id INTEGER NOT NULL,
    cycle_start TEXT NOT NULL,
    cycle_end TEXT,
    UNIQUE(student_id, group_id)
  )
`
).run();

// ===============================
// 📊 الفهارس لتحسين السرعة
// ===============================
db.prepare(
  `CREATE INDEX IF NOT EXISTS idx_students_name ON students(name)`
).run();
db.prepare(
  `CREATE INDEX IF NOT EXISTS idx_students_phone ON students(phone)`
).run();
db.prepare(
  `CREATE INDEX IF NOT EXISTS idx_group_students_gid ON group_students(group_id)`
).run();
db.prepare(
  `CREATE INDEX IF NOT EXISTS idx_attendance_gid ON attendance(group_id)`
).run();

console.log("✅ قاعدة البيانات جاهزة وتم تحميل جميع الجداول.");

module.exports = db;
