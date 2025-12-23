const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const db = require("./db");

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1350,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
    },
  });
  win.loadFile("index.html");
}

app.whenReady().then(() => {
  createWindow();
  createBackup();
  scheduleDailyBackup();
});

// ------------------------------
// النسخ الاحتياطي
// ------------------------------
const backupDir = path.join(process.cwd(), "backups");
if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

function createBackup() {
  try {
    const dbPath = path.join(process.cwd(), "data", "tebarak.db");
    if (!fs.existsSync(dbPath)) return;
    const timestamp = new Date()
      .toISOString()
      .replace(/[:T]/g, "-")
      .split(".")[0];
    const backupFile = path.join(backupDir, `tebarak_backup_${timestamp}.db`);
    fs.copyFileSync(dbPath, backupFile);
  } catch (err) {
    console.error("❌ Backup Error:", err);
  }
}

function scheduleDailyBackup() {
  setInterval(() => createBackup(), 24 * 60 * 60 * 1000);
}

// ------------------------------
// الطلاب
// ------------------------------
ipcMain.handle("students:add", (e, data) => {
  db.prepare(
    `
    INSERT INTO students(name, phone, stage, subject, teacher)
    VALUES (?,?,?,?,?)
  `
  ).run(data.name, data.phone, data.stage, data.subject, data.teacher);
  return { ok: true };
});

ipcMain.handle("students:list", (e, term = "") => {
  return db
    .prepare(
      `
    SELECT s.*, COALESCE(p.paid, 0) AS paid
    FROM students s
    LEFT JOIN group_payments p ON s.id = p.student_id
    WHERE s.name LIKE ? OR s.phone LIKE ?
    ORDER BY s.id DESC
  `
    )
    .all(`%${term}%`, `%${term}%`);
});

ipcMain.handle("students:update", (e, data) => {
  db.prepare(
    `
    UPDATE students SET name=?, phone=?, teacher=? WHERE id=?
  `
  ).run(data.name, data.phone, data.teacher, data.id);
  return { ok: true };
});

ipcMain.handle("students:delete", (e, data) => {
  db.prepare(`DELETE FROM students WHERE id=?`).run(data.id);
  db.prepare(`DELETE FROM group_students WHERE student_id=?`).run(data.id);
  db.prepare(`DELETE FROM attendance WHERE student_id=?`).run(data.id);
  db.prepare(`DELETE FROM group_payments WHERE student_id=?`).run(data.id);
  return { ok: true };
});

// ------------------------------
// الدفع
// ------------------------------
ipcMain.handle("payments:update", (e, data) => {
  db.prepare(
    `
    INSERT INTO group_payments(group_id, student_id, paid)
    VALUES(?,?,?)
    ON CONFLICT(group_id, student_id)
    DO UPDATE SET paid=excluded.paid, updated_at=datetime('now')
  `
  ).run(data.group_id, data.student_id, data.paid);
  return { ok: true };
});

// ------------------------------
// المجموعات
// ------------------------------
ipcMain.handle("groups:add", (e, data) => {
  db.prepare(
    `
    INSERT INTO groups(title, stage, subject, teacher, days, time)
    VALUES(?,?,?,?,?,?)
  `
  ).run(
    data.title,
    data.stage,
    data.subject,
    data.teacher,
    data.days,
    data.time
  );
  return { ok: true };
});

ipcMain.handle("groups:list", () => {
  return db.prepare(`SELECT * FROM groups ORDER BY id DESC`).all();
});

// ------------------------------
// 🔍 بحث الطلاب لإنشاء مجموعة
// ------------------------------
ipcMain.handle("students:search-free", (e, term) => {
  return db
    .prepare(
      `
    SELECT id, name, phone 
    FROM students
    WHERE name LIKE ?
    ORDER BY name ASC
    LIMIT 20
  `
    )
    .all(`%${term}%`);
});

// ------------------------------
// إضافة طالب للمجموعة
// ------------------------------
ipcMain.handle("group:add-student", (e, data) => {
  db.prepare(
    `
    INSERT INTO group_students(group_id, student_id)
    VALUES (?,?)
    ON CONFLICT DO NOTHING
  `
  ).run(data.group_id, data.student_id);
  return { ok: true };
});

// ------------------------------
// حذف مجموعة كاملة
// ------------------------------
ipcMain.handle("groups:delete", (e, data) => {
  const id = data.id;

  db.prepare(`DELETE FROM group_students WHERE group_id=?`).run(id);
  db.prepare(`DELETE FROM attendance WHERE group_id=?`).run(id);
  db.prepare(`DELETE FROM group_payments WHERE group_id=?`).run(id);
  db.prepare(`DELETE FROM groups WHERE id=?`).run(id);

  return { ok: true };
});

// ------------------------------
// حذف طالب من المجموعة
// ------------------------------
ipcMain.handle("group:delete-student", (e, data) => {
  db.prepare(`DELETE FROM group_students WHERE id=?`).run(data.id);
  return { ok: true };
});

// ---------------------------------------------------------
// تحميل طلاب المجموعة
// ---------------------------------------------------------
ipcMain.handle("group:students", (e, group_id) => {
  return db
    .prepare(
      `
    SELECT 
      gs.id AS gs_id,
      s.*,
      COALESCE(p.paid, 0) AS paid,
      (
        SELECT COUNT(*) FROM attendance 
        WHERE student_id = s.id AND group_id = gs.group_id
      ) AS total_sessions,
      (
        SELECT COUNT(*) FROM attendance 
        WHERE student_id = s.id AND group_id = gs.group_id AND present = 0
      ) AS absences,
      (
        SELECT present FROM attendance
        WHERE student_id = s.id AND group_id = gs.group_id
        ORDER BY date DESC
        LIMIT 1
      ) AS present
    FROM group_students gs
    JOIN students s ON s.id = gs.student_id
    LEFT JOIN group_payments p 
      ON p.student_id = s.id AND p.group_id = gs.group_id
    WHERE gs.group_id = ?
    ORDER BY s.name ASC
  `
    )
    .all(group_id);
});

// ---------------------------------------------------------
// تسجيل حضور
// ---------------------------------------------------------
ipcMain.handle("attendance:update", (e, data) => {
  const { student_id, group_id, present } = data;

  db.prepare(
    `
    INSERT INTO attendance(group_id, student_id, date, present)
    VALUES(?,?,DATE('now'),?)
    ON CONFLICT(group_id, student_id, date)
    DO UPDATE SET present=excluded.present
  `
  ).run(group_id, student_id, present);

  const total = db
    .prepare(
      `
    SELECT COUNT(*) AS c FROM attendance 
    WHERE group_id=? AND student_id=?
  `
    )
    .get(group_id, student_id).c;

  const absences = db
    .prepare(
      `
    SELECT COUNT(*) AS c FROM attendance 
    WHERE group_id=? AND student_id=? AND present=0
  `
    )
    .get(group_id, student_id).c;

  if (total >= 8) {
    db.prepare(
      `
      UPDATE group_payments
      SET paid=0
      WHERE student_id=? AND group_id=?
    `
    ).run(student_id, group_id);

    return { ok: true, reset: true, total, absences };
  }

  return { ok: true, reset: false, total, absences };
});
