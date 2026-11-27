window.renderEmployeeTasks = async function (container, token) {
  let statusFilter = '';
  let typeFilter = '';

  // Live Meeting Timer state
  let activeTimerTaskId = null;
  let timerSeconds = 0;
  let timerInterval = null;

  const typeMeta = {
    CLIENT_MEETING: { label: 'Client Meeting', cls: 'lead-badge-meeting' },
    FOLLOW_UP: { label: 'Follow-Up', cls: 'lead-badge-followup' },
    FIELD_VISIT: { label: 'Field Visit', cls: 'lead-badge-approached' },
    REPORT: { label: 'Report Submission', cls: 'lead-badge-new' },
  };

  function formatSeconds(sec) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function openNewTaskModal() {
    const existing = document.getElementById('newTaskModal');
    if (existing) existing.remove();

    const todayIso = new Date().toISOString().split('T')[0];

    const modal = document.createElement('div');
    modal.id = 'newTaskModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 520px;">
        <div class="modal-header">
          <h3>Schedule New Meeting / Task</h3>
          <button type="button" class="note-delete" id="closeNewTaskBtn">✕</button>
        </div>
        <div id="taskModalAlert" class="modal-alert"></div>
        <form id="createTaskForm">
          <div class="form-group">
            <label>Task / Meeting Title *</label>
            <input type="text" id="taskTitle" placeholder="e.g., Enterprise Demo Pitch" required />
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Activity Type</label>
              <select id="taskType">
                <option value="CLIENT_MEETING">Client Meeting</option>
                <option value="FOLLOW_UP">Follow-Up</option>
                <option value="FIELD_VISIT">Field Visit</option>
                <option value="REPORT">Report Submission</option>
              </select>
            </div>
            <div class="form-group">
              <label>Scheduled Date *</label>
              <input type="date" id="taskDate" value="${todayIso}" required />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Company Name</label>
              <input type="text" id="taskCompany" placeholder="e.g., Apex Retail Pvt Ltd" />
            </div>
            <div class="form-group">
              <label>Client / Person Name</label>
              <input type="text" id="taskPerson" placeholder="e.g., Arjun Mehta" />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Designation</label>
              <input type="text" id="taskDesignation" placeholder="e.g., Marketing Director" />
            </div>
            <div class="form-group">
              <label>
                <span>Contact Number</span>
                <span class="char-counter" id="taskContactCounter">0/10 digits</span>
              </label>
              <input
                type="tel"
                id="taskContact"
                placeholder="10-digit mobile number"
                maxlength="10"
                inputmode="numeric"
              />
            </div>
          </div>
          <button type="submit" class="btn-primary" id="saveTaskSubmitBtn">Save Schedule</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const contactInput = document.getElementById('taskContact');
    const counter = document.getElementById('taskContactCounter');
    const alertBox = document.getElementById('taskModalAlert');

    contactInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
      const len = e.target.value.length;
      if (len === 10) {
        counter.className = 'char-counter valid';
        counter.textContent = '10/10 ✓ Ready';
        contactInput.classList.remove('invalid-field');
        contactInput.classList.add('valid-field');
      } else if (len > 0) {
        counter.className = 'char-counter invalid';
        counter.textContent = `${len}/10 digits`;
        contactInput.classList.remove('valid-field');
        contactInput.classList.add('invalid-field');
      } else {
        counter.className = 'char-counter';
        counter.textContent = '0/10 digits';
        contactInput.classList.remove('valid-field', 'invalid-field');
      }
    });

    document.getElementById('closeNewTaskBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('createTaskForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.style.display = 'none';

      const cleanContact = contactInput.value.replace(/\D/g, '').trim();
      if (cleanContact && cleanContact.length > 10) {
        alertBox.textContent = 'Contact number cannot exceed 10 digits.';
        alertBox.className = 'modal-alert error';
        return;
      }

      const saveBtn = document.getElementById('saveTaskSubmitBtn');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: document.getElementById('taskTitle').value,
          type: document.getElementById('taskType').value,
          scheduled_date: document.getElementById('taskDate').value,
          company_name: document.getElementById('taskCompany').value,
          person_name: document.getElementById('taskPerson').value,
          person_designation: document.getElementById('taskDesignation').value,
          contact: cleanContact,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alertBox.textContent = err.message || 'Failed to save schedule.';
        alertBox.className = 'modal-alert error';
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Schedule';
        return;
      }

      modal.remove();
      await loadTasks();
    });
  }

  function openReportSubmitModal(task) {
    const existing = document.getElementById('reportModal');
    if (existing) existing.remove();

    // Include any currently ticking timer minutes if this task was active
    const extraMins = activeTimerTaskId === task.id ? Math.max(1, Math.round(timerSeconds / 60)) : 0;
    const suggestedDuration = (task.duration_minutes || 0) + extraMins;

    const modal = document.createElement('div');
    modal.id = 'reportModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 500px;">
        <div class="modal-header">
          <div>
            <h3>Submit Meeting Proof & Complete</h3>
            <div style="font-size:0.8rem; color:#64748b; margin-top:2px;">${task.title}${task.company_name ? ' • ' + task.company_name : ''}</div>
          </div>
          <button type="button" class="note-delete" id="closeReportModalBtn">✕</button>
        </div>

        <form id="submitReportForm">
          <div class="form-group">
            <label>Total Meeting Duration (Minutes)</label>
            <input type="number" id="repDuration" min="0" value="${suggestedDuration}" required />
          </div>

          <div class="form-group">
            <label>Meeting Photo Proof (Selfie / Office Visit Photo)</label>
            <input type="file" id="repPhoto" accept="image/*" class="file-input-box" />
          </div>

          <div class="form-group">
            <label>Upload Report File (PDF / Doc / Image - Optional)</label>
            <input type="file" id="repFile" accept=".pdf,.doc,.docx,.txt,image/*" class="file-input-box" />
          </div>

          <div class="form-group">
            <label>Meeting Outcome & Report Summary *</label>
            <textarea
              id="repSummary"
              rows="3"
              class="crm-textarea"
              placeholder="Summarize client discussion, key objections, and next steps..."
              required
            >${task.report_summary || ''}</textarea>
          </div>

          <div style="font-size:0.78rem; color:#64748b; background:#f8fafc; border:1px solid #e2e8f0; padding:9px 12px; border-radius:8px; margin-bottom:14px;">
            Note: Completing this task locks it permanently and publishes your report & photo to the Marketing Head and CEO dashboards.
          </div>

          <button type="submit" class="btn-primary">Complete & Lock Task</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('closeReportModalBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('submitReportForm').addEventListener('submit', async (e) => {
      e.preventDefault();

      if (activeTimerTaskId === task.id) {
        clearInterval(timerInterval);
        activeTimerTaskId = null;
        timerSeconds = 0;
      }

      const formData = new FormData();
      formData.append('duration_minutes', document.getElementById('repDuration').value);
      formData.append('report_summary', document.getElementById('repSummary').value);

      const photoInput = document.getElementById('repPhoto');
      if (photoInput.files[0]) {
        formData.append('photo', photoInput.files[0]);
      }

      const fileInput = document.getElementById('repFile');
      if (fileInput.files[0]) {
        formData.append('reportFile', fileInput.files[0]);
      }

      const res = await fetch(`/api/tasks/${task.id}/submit-report`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'Failed to complete task.');
        return;
      }

      modal.remove();
      await loadTasks();
    });
  }

  async function loadTasks() {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (typeFilter) params.set('type', typeFilter);

    const res = await fetch(`/api/tasks?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    const tasks = data.tasks || [];

    const cardsHtml = tasks.length
      ? tasks
        .map((t) => {
          const isDone = t.status === 'COMPLETED';
          const tm = typeMeta[t.type] || { label: t.type, cls: 'lead-badge-new' };
          const isHeadAssigned = t.assigned_by_role === 'MARKETING_HEAD';
          const isTicking = activeTimerTaskId === t.id;

          return `
              <div class="schedule-card ${isDone ? 'schedule-card-done' : ''}">
                <div class="schedule-card-top">
                  <div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                      <span class="lead-status-pill ${tm.cls}">${tm.label}</span>
                      ${isHeadAssigned ? '<span class="assigned-head-pill">Assigned by Head</span>' : ''}
                      <span style="font-size:0.78rem; color:#64748b; font-weight:600;">📅 ${t.scheduled_date}</span>
                    </div>
                    <h4 class="schedule-title">${t.title}</h4>
                    <div class="schedule-client-row">
                      ${t.company_name ? `<strong>${t.company_name}</strong>` : ''}
                      ${t.person_name ? ` • ${t.person_name}` : ''}
                      ${t.person_designation ? ` (${t.person_designation})` : ''}
                      ${t.contact ? ` • 📞 ${t.contact}` : ''}
                    </div>
                  </div>

                  <div style="text-align:right;">
                    <span class="status-pill ${isDone ? 'completed' : 'pending'}" style="cursor:default;">
                      ${isDone ? '✓ Completed & Locked' : 'Pending'}
                    </span>
                    <div style="font-size:0.78rem; color:#64748b; margin-top:6px; font-weight:600;">
                      ⏱ Logged: ${t.duration_minutes || 0} mins
                    </div>
                  </div>
                </div>

                ${isDone
              ? `
                  <div class="schedule-proof-box">
                    ${t.report_summary ? `<div style="font-size:0.85rem; color:#0f172a; margin-bottom:6px;"><strong>Report:</strong> ${t.report_summary}</div>` : ''}
                    <div style="display:flex; gap:12px; flex-wrap:wrap; font-size:0.8rem;">
                      ${t.photo_url ? `<a href="${t.photo_url}" target="_blank" class="proof-link">🖼 View Meeting Photo</a>` : ''}
                      ${t.report_url ? `<a href="${t.report_url}" target="_blank" class="proof-link">📄 View Attached Report</a>` : ''}
                    </div>
                  </div>
                `
              : `
                  <div class="schedule-actions-bar">
                    <div style="display:flex; align-items:center; gap:8px;">
                      ${isTicking
                ? `
                        <span class="live-timer-badge" id="liveTimerDisplay">● ${formatSeconds(timerSeconds)}</span>
                        <button type="button" class="btn-outline-pink" data-stop-timer="${t.id}">Stop & Log Time</button>
                      `
                : `
                        <button type="button" class="btn-outline-pink" data-start-timer="${t.id}">▶ Start Meeting Timer</button>
                      `
              }
                    </div>

                    <button type="button" class="btn-primary" style="width:auto; margin-top:0;" data-open-report="${t.id}">
                      Upload Proof & Mark Done
                    </button>
                  </div>
                `
            }
              </div>
            `;
        })
        .join('')
      : `
        <div style="text-align:center; padding:40px 16px; color:#64748b; border:1px dashed #cbd5e1; border-radius:12px;">
          No schedules or tasks match this filter. Click <strong>+ New Schedule</strong> to add one.
        </div>
      `;

    container.innerHTML = `
      <div class="leads-toolbar">
        <div class="leads-filters">
          <select id="taskStatusFilter" class="toolbar-select">
            <option value="" ${statusFilter === '' ? 'selected' : ''}>All Tasks</option>
            <option value="PENDING" ${statusFilter === 'PENDING' ? 'selected' : ''}>Pending</option>
            <option value="COMPLETED" ${statusFilter === 'COMPLETED' ? 'selected' : ''}>Completed</option>
          </select>
          <select id="taskTypeFilter" class="toolbar-select">
            <option value="" ${typeFilter === '' ? 'selected' : ''}>All Activity Types</option>
            <option value="CLIENT_MEETING" ${typeFilter === 'CLIENT_MEETING' ? 'selected' : ''}>Client Meetings</option>
            <option value="FOLLOW_UP" ${typeFilter === 'FOLLOW_UP' ? 'selected' : ''}>Follow-Ups</option>
            <option value="FIELD_VISIT" ${typeFilter === 'FIELD_VISIT' ? 'selected' : ''}>Field Visits</option>
            <option value="REPORT" ${typeFilter === 'REPORT' ? 'selected' : ''}>Report Submissions</option>
          </select>
        </div>
        <button type="button" class="btn-primary" style="width:auto; margin-top:0;" id="openNewTaskBtn">
          + New Schedule
        </button>
      </div>

      <div id="schedulesListContainer">${cardsHtml}</div>
    `;

    document.getElementById('taskStatusFilter').addEventListener('change', (e) => {
      statusFilter = e.target.value;
      loadTasks();
    });

    document.getElementById('taskTypeFilter').addEventListener('change', (e) => {
      typeFilter = e.target.value;
      loadTasks();
    });

    document.getElementById('openNewTaskBtn').addEventListener('click', openNewTaskModal);

    // Start Timer
    container.querySelectorAll('[data-start-timer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (timerInterval) clearInterval(timerInterval);
        activeTimerTaskId = Number(btn.dataset.startTimer);
        timerSeconds = 0;

        timerInterval = setInterval(() => {
          timerSeconds++;
          const display = document.getElementById('liveTimerDisplay');
          if (display) display.textContent = `● ${formatSeconds(timerSeconds)}`;
        }, 1000);

        loadTasks();
      });
    });

    // Stop Timer & Save Minutes
    container.querySelectorAll('[data-stop-timer]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const taskId = Number(btn.dataset.stopTimer);
        clearInterval(timerInterval);
        const minsLogged = Math.max(1, Math.round(timerSeconds / 60));
        activeTimerTaskId = null;
        timerSeconds = 0;

        await fetch(`/api/tasks/${taskId}/duration`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ minutes: minsLogged }),
        });

        loadTasks();
      });
    });

    // Open Proof & Report Submission Modal
    container.querySelectorAll('[data-open-report]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const taskId = Number(btn.dataset.openReport);
        const taskObj = tasks.find((item) => item.id === taskId);
        if (taskObj) openReportSubmitModal(taskObj);
      });
    });
  }

  await loadTasks();
};