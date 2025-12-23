console.log("🚀 Preload Loaded!");

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  // الطلاب
  addStudent: (d) => ipcRenderer.invoke("students:add", d),
  listStudents: (t) => ipcRenderer.invoke("students:list", t),
  updateStudent: (d) => ipcRenderer.invoke("students:update", d),
  deleteStudent: (d) => ipcRenderer.invoke("students:delete", d),
  deleteGroup: (d) => ipcRenderer.invoke("groups:delete", d),

  // الدفع
  updatePayment: (d) => ipcRenderer.invoke("payments:update", d),

  // البحث الحر
  searchStudentsFree: (term) =>
    ipcRenderer.invoke("students:search-free", term),

  // المجموعات
  addGroup: (d) => ipcRenderer.invoke("groups:add", d),
  listGroups: () => ipcRenderer.invoke("groups:list"),

  // الطلاب داخل المجموعات
  addStudentToGroup: (d) => ipcRenderer.invoke("group:add-student", d),
  deleteStudentFromGroup: (d) => ipcRenderer.invoke("group:delete-student", d),

  // تحميل طلاب المجموعة
  getGroupStudents: (id) => ipcRenderer.invoke("group:students", id),

  // تسجيل الحضور
  updateAttendance: (d) => ipcRenderer.invoke("attendance:update", d),

  // تقرير PDF
  generateReport: (d) => ipcRenderer.invoke("report:student", d),
});
