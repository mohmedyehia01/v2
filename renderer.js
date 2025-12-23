document.addEventListener("DOMContentLoaded", () => {
  /* ---------------------------------------------------------
      🌗 الوضع الليلي / النهاري
  --------------------------------------------------------- */
  function setThemeByTime() {
    const hour = new Date().getHours();
    const themeText = document.getElementById("theme-text");

    if (hour >= 8 && hour < 18) {
      document.body.classList.add("light");
      document.body.classList.remove("dark");
      themeText.textContent = "نهاري ☀️";
    } else {
      document.body.classList.add("dark");
      document.body.classList.remove("light");
      themeText.textContent = "ليلي 🌙";
    }
  }
  setThemeByTime();

  /* ---------------------------------------------------------
      🛎 Toast
  --------------------------------------------------------- */
  function showToast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2500);
  }

  /* ---------------------------------------------------------
      🧭 Tabs Navigation
  --------------------------------------------------------- */
  const tabStudents = document.getElementById("tab-students");
  const tabGroups = document.getElementById("tab-groups");
  const studentsTab = document.getElementById("students-tab");
  const groupsTab = document.getElementById("groups-tab");

  function switchTab(tab) {
    tabStudents.classList.remove("active");
    tabGroups.classList.remove("active");
    studentsTab.classList.remove("active");
    groupsTab.classList.remove("active");

    if (tab === "students") {
      tabStudents.classList.add("active");
      studentsTab.classList.add("active");
    } else {
      tabGroups.classList.add("active");
      groupsTab.classList.add("active");
      loadGroups();
    }
  }

  tabStudents.onclick = () => switchTab("students");
  tabGroups.onclick = () => switchTab("groups");

  /* ---------------------------------------------------------
      👨‍🎓 إضافة طالب جديد
  --------------------------------------------------------- */
  document.getElementById("form-add-student").onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    const res = await window.api.addStudent(data);

    if (res.ok) {
      showToast("✔ تم إضافة الطالب");
      e.target.reset();
      loadStudents();
    }
  };

  /* ---------------------------------------------------------
      📋 عرض الطلاب
  --------------------------------------------------------- */
  async function loadStudents() {
    const term = document.getElementById("search-students").value;
    const students = await window.api.listStudents(term);
    const tbody = document.querySelector("#students-table tbody");
    tbody.innerHTML = "";

    students.forEach((s) => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${s.id}</td>
        <td contenteditable="true" data-field="name">${s.name}</td>
        <td contenteditable="true" data-field="phone">${s.phone}</td>
        <td>${s.stage}</td>
        <td>${s.subject}</td>
        <td contenteditable="true" data-field="teacher">${s.teacher}</td>
        <td><input type="checkbox" class="chk-pay" ${
          s.paid ? "checked" : ""
        }></td>
        <td><button class="btn-delete danger">🗑</button></td>
      `;

      // حذف الطالب
      tr.querySelector(".btn-delete").onclick = async () => {
        if (confirm("هل تريد حذف الطالب؟")) {
          await window.api.deleteStudent({ id: s.id });
          loadStudents();
        }
      };

      // تعديل بيانات
      tr.querySelectorAll("[contenteditable]").forEach((cell) => {
        cell.onblur = async () => {
          const field = cell.dataset.field;
          await window.api.updateStudent({
            id: s.id,
            [field]: cell.textContent,
          });
        };
      });

      // دفع
      tr.querySelector(".chk-pay").onchange = async (e) => {
        await window.api.updatePayment({
          student_id: s.id,
          group_id: null,
          paid: e.target.checked ? 1 : 0,
        });
      };

      tbody.appendChild(tr);
    });
  }

  document.getElementById("search-students").onkeyup = loadStudents;
  loadStudents();

  /* ---------------------------------------------------------
      🔍 البحث أثناء إنشاء مجموعة
  --------------------------------------------------------- */
  const inputSearchGroup = document.getElementById("search-students-in-group");
  const resultsBox = document.getElementById("search-results-group");
  const selectedList = document.getElementById("selected-students-list");

  inputSearchGroup.onkeyup = async () => {
    const term = inputSearchGroup.value.trim();
    if (!term) return (resultsBox.innerHTML = "");

    const results = await window.api.searchStudentsFree(term);

    if (!results.length)
      return (resultsBox.innerHTML =
        "<p style='text-align:center;color:#777;'>لا يوجد نتائج</p>");

    resultsBox.innerHTML = results
      .map(
        (s) => `
        <div class="search-item">
          <span>${s.name} — ${s.phone}</span>
          <button class="btn-add-student" data-id="${s.id}" data-name="${s.name}">➕</button>
        </div>`
      )
      .join("");

    document.querySelectorAll(".btn-add-student").forEach((btn) => {
      btn.onclick = () => {
        const li = document.createElement("li");
        li.dataset.id = btn.dataset.id;
        li.textContent = btn.dataset.name;
        selectedList.appendChild(li);

        resultsBox.innerHTML = "";
        inputSearchGroup.value = "";
      };
    });
  };

  /* ---------------------------------------------------------
      📚 إنشاء مجموعة جديدة
  --------------------------------------------------------- */
  document.getElementById("form-add-group").onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());

    const res = await window.api.addGroup(data);
    if (!res.ok) return showToast("❌ خطأ أثناء إنشاء المجموعة");

    const groups = await window.api.listGroups();
    const group_id = groups[0].id;

    for (let li of selectedList.querySelectorAll("li")) {
      await window.api.addStudentToGroup({
        group_id,
        student_id: li.dataset.id,
      });
    }

    showToast("✔ تم إنشاء المجموعة مع الطلاب");
    selectedList.innerHTML = "";
    resultsBox.innerHTML = "";
    e.target.reset();
    loadGroups();
  };

  /* ---------------------------------------------------------
      📋 تحميل قائمة المجموعات
  --------------------------------------------------------- */
  async function loadGroups() {
    const groups = await window.api.listGroups();
    const container = document.getElementById("groups-list");
    container.innerHTML = "";

    groups.forEach((g) => {
      const div = document.createElement("div");
      div.className = "card";

      div.innerHTML = `
        <div class="group-item">
          <span class="group-title">${g.title} — ${g.stage} — ${g.subject}</span>

          <div class="group-actions">
            <button class="btn-add-student-to-group" data-id="${g.id}">➕ إضافة طالب</button>
            <button class="btn-manage" data-id="${g.id}">⚙ إدارة</button>
            <button class="btn-delete-group danger" data-id="${g.id}">🗑 حذف</button>
          </div>
        </div>
      `;

      container.appendChild(div);
    });

    document.querySelectorAll(".btn-manage").forEach((btn) => {
      btn.onclick = () => {
        const group = groups.find((g) => g.id == btn.dataset.id);
        manageGroup(group);
      };
    });

    document.querySelectorAll(".btn-delete-group").forEach((btn) => {
      btn.onclick = async () => {
        if (confirm("⚠ هل تريد حذف المجموعة؟")) {
          await window.api.deleteGroup({ id: btn.dataset.id });
          loadGroups();
          showToast("🗑 تم حذف المجموعة");
        }
      };
    });

    setupAddStudentButtons();
  }

  /* ---------------------------------------------------------
      👥 إدارة مجموعة
  --------------------------------------------------------- */
  async function manageGroup(group) {
    document.getElementById("group-manage-title").textContent = group.title;
    document.getElementById("group-manage").style.display = "block";

    const students = await window.api.getGroupStudents(group.id);
    const tbody = document.querySelector("#group-students-table tbody");
    tbody.innerHTML = "";

    students.forEach((s) => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${s.name}</td>
        <td>${s.phone}</td>
        <td><input type="checkbox" class="chk-present" ${
          s.present ? "checked" : ""
        }></td>
        <td>${s.total_sessions}</td>
        <td>${s.absences}</td>
        <td><button class="btn-report">📄</button></td>
        <td><input type="checkbox" class="chk-pay" ${
          s.paid ? "checked" : ""
        }></td>
        <td><button class="btn-del danger">🗑</button></td>
      `;

      // حضور
      tr.querySelector(".chk-present").onchange = async (e) => {
        const res = await window.api.updateAttendance({
          student_id: s.id,
          group_id: group.id,
          present: e.target.checked ? 1 : 0,
        });

        if (res.reset) showToast("🎉 تم التصفير — بدأ شهر جديد");
        else showToast(`✔ تم تسجيل الحضور — ${res.total}`);

        manageGroup(group);
      };

      // تقرير PDF
      tr.querySelector(".btn-report").onclick = async () => {
        await window.api.generateReport({
          student_id: s.id,
          group_id: group.id,
        });
        showToast("📄 تم إنشاء التقرير");
      };

      // دفع
      tr.querySelector(".chk-pay").onchange = async (e) => {
        await window.api.updatePayment({
          student_id: s.id,
          group_id: group.id,
          paid: e.target.checked ? 1 : 0,
        });
      };

      // حذف من المجموعة
      tr.querySelector(".btn-del").onclick = async () => {
        await window.api.deleteStudentFromGroup({ id: s.gs_id });
        manageGroup(group);
      };

      tbody.appendChild(tr);
    });
  }

  /* ---------------------------------------------------------
      ➕ إضافة طالب مباشر — Popup
  --------------------------------------------------------- */
  const popup = document.getElementById("popup-add-student");
  const popupSearch = document.getElementById("popup-search");
  const popupResults = document.getElementById("popup-results");
  const popupClose = document.getElementById("popup-close");

  let activeGroupID = null;

  popupClose.onclick = () => {
    popup.style.display = "none";
    popupSearch.value = "";
    popupResults.innerHTML = "";
  };

  function setupAddStudentButtons() {
    document.querySelectorAll(".btn-add-student-to-group").forEach((btn) => {
      btn.onclick = () => {
        activeGroupID = btn.dataset.id;
        popup.style.display = "flex";
        popupSearch.value = "";
        popupResults.innerHTML = "";
      };
    });
  }

  popupSearch.onkeyup = async () => {
    const term = popupSearch.value.trim();
    if (!term) return (popupResults.innerHTML = "");

    const results = await window.api.searchStudentsFree(term);

    if (!results.length)
      return (popupResults.innerHTML =
        "<p style='text-align:center;color:#777;'>لا يوجد نتائج</p>");

    popupResults.innerHTML = results
      .map(
        (s) => `
      <div class="popup-result-item">
        <span>${s.name} — ${s.phone}</span>
        <button class="btn-add-popup" data-id="${s.id}">➕</button>
      </div>
    `
      )
      .join("");

    document.querySelectorAll(".btn-add-popup").forEach((btn) => {
      btn.onclick = async () => {
        await window.api.addStudentToGroup({
          group_id: activeGroupID,
          student_id: btn.dataset.id,
        });

        showToast("✔ تمت إضافة الطالب");
        popup.style.display = "none";
        loadGroups();
      };
    });
  };
});
