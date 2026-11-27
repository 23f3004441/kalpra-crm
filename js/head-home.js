window.renderHeadHome = async function (container, token) {
  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

  function openAssignLeadModal(employees) {
    const existing = document.getElementById('headAssignLeadModal');
    if (existing) existing.remove();

    const empOptions = employees
      .filter((e) => e.is_active)
      .map((e) => `<option value="${e.id}">${e.name} (${e.designation || 'Executive'})</option>`)
      .join('');

    const modal = document.createElement('div');
    modal.id = 'headAssignLeadModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 500px;">
        <div class="modal-header">
          <h3>Assign New Lead to Team Member</h3>
          <button type="button" class="note-delete" id="closeHeadLeadBtn">✕</button>
        </div>
        <div id="headLeadModalAlert" class="modal-alert"></div>
        <form id="headAssignLeadForm">
          <div class="form-group">
            <label>Assign To Employee *</label>
            <select id="hlEmployee" required>${empOptions}</select>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Client / Lead Name *</label>
              <input type="text" id="hlName" placeholder="e.g., Sneha Reddy" required />
            </div>
            <div class="form-group">
              <label>Company Name</label>
              <input type="text" id="hlCompany" placeholder="e.g., Meridian Health" />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Designation</label>
              <input type="text" id="hlDesignation" placeholder="e.g., Director" />
            </div>
            <div class="form-group">
              <label>Area / Locality *</label>
              <input type="text" id="hlArea" placeholder="e.g., Banjara Hills" required />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>
                <span>Mobile Contact *</span>
                <span class="char-counter" id="hlContactCounter">0/10 digits</span>
              </label>
              <input
                type="tel"
                id="hlContact"
                placeholder="10-digit mobile"
                maxlength="10"
                inputmode="numeric"
                required
              />
            </div>
            <div class="form-group">
              <label>Suggested Approach</label>
              <select id="hlApproach">
                <option value="Call">Call</option>
                <option value="In-Person Visit">In-Person Visit</option>
                <option value="Email">Email</option>
                <option value="LinkedIn">LinkedIn</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Instructions / Priority Note</label>
            <input type="text" id="hlNote" placeholder="e.g., Inbound warm lead — follow up before 5 PM" />
          </div>
          <button type="submit" class="btn-primary" id="hlSubmitBtn">Assign Lead</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const contactInput = document.getElementById('hlContact');
    const counter = document.getElementById('hlContactCounter');
    const alertBox = document.getElementById('headLeadModalAlert');

    contactInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
      const len = e.target.value.length;
      if (len === 10) {
        counter.className = 'char-counter valid';
        counter.textContent = '10/10 ✓ Ready';
        contactInput.classList.remove('invalid-field');
        contactInput.classList.add('valid-field');
      } else {
        counter.className = 'char-counter ' + (len > 0 ? 'invalid' : '');
        counter.textContent = `${len}/10 digits`;
        contactInput.classList.remove('valid-field');
        if (len > 0) contactInput.classList.add('invalid-field');
        else contactInput.classList.remove('invalid-field');
      }
    });

    document.getElementById('closeHeadLeadBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('headAssignLeadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.style.display = 'none';

      const cleanContact = contactInput.value.replace(/\D/g, '').trim();
      if (cleanContact.length !== 10) {
        alertBox.textContent = 'Mobile number must be exactly 10 numeric digits.';
        alertBox.className = 'modal-alert error';
        contactInput.focus();
        return;
      }

      const submitBtn = document.getElementById('hlSubmitBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Assigning...';

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          assigned_to_id: document.getElementById('hlEmployee').value,
          name: document.getElementById('hlName').value,
          company_name: document.getElementById('hlCompany').value,
          designation: document.getElementById('hlDesignation').value,
          area: document.getElementById('hlArea').value,
          contact: cleanContact,
          approach: document.getElementById('hlApproach').value,
          status: 'NEW',
          initial_note: document.getElementById('hlNote').value,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alertBox.textContent = err.message || 'Failed to assign lead.';
        alertBox.className = 'modal-alert error';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Assign Lead';
        return;
      }

      modal.remove();
      await loadHeadHome();
    });
  }

  function openAssignTaskModal(employees) {
    const existing = document.getElementById('headAssignTaskModal');
    if (existing) existing.remove();

    const todayIso = new Date().toISOString().split('T')[0];
    const empOptions = employees
      .filter((e) => e.is_active)
      .map((e) => `<option value="${e.id}">${e.name} (${e.designation || 'Executive'})</option>`)
      .join('');

    const modal = document.createElement('div');
    modal.id = 'headAssignTaskModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 500px;">
        <div class="modal-header">
          <h3>Assign Meeting / Field Task</h3>
          <button type="button" class="note-delete" id="closeHeadTaskBtn">✕</button>
        </div>
        <form id="headAssignTaskForm">
          <div class="form-group">
            <label>Assign To Employee *</label>
            <select id="htEmployee" required>${empOptions}</select>
          </div>
          <div class="form-group">
            <label>Task / Meeting Title *</label>
            <input type="text" id="htTitle" placeholder="e.g., Enterprise Demo at Cyber Towers" required />
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Activity Type</label>
              <select id="htType">
                <option value="CLIENT_MEETING">Client Meeting</option>
                <option value="FOLLOW_UP">Follow-Up</option>
                <option value="FIELD_VISIT">Field Visit</option>
                <option value="REPORT">Report Submission</option>
              </select>
            </div>
            <div class="form-group">
              <label>Scheduled Date *</label>
              <input type="date" id="htDate" value="${todayIso}" required />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Company Name</label>
              <input type="text" id="htCompany" placeholder="e.g., Meridian Health" />
            </div>
            <div class="form-group">
              <label>Client Contact Person</label>
              <input type="text" id="htPerson" placeholder="e.g., Sneha Reddy" />
            </div>
          </div>
          <button type="submit" class="btn-primary">Assign Task</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('closeHeadTaskBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('headAssignTaskForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          assigned_to_id: document.getElementById('htEmployee').value,
          title: document.getElementById('htTitle').value,
          type: document.getElementById('htType').value,
          scheduled_date: document.getElementById('htDate').value,
          company_name: document.getElementById('htCompany').value,
          person_name: document.getElementById('htPerson').value,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'Failed to assign task.');
        return;
      }

      modal.remove();
      await loadHeadHome();
    });
  }

  async function loadHeadHome() {
    const res = await fetch('/api/head/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    const { summary, employeeMetrics, recentLeads, recentTasks } = data;

    const statusLabels = {
      NEW: { label: 'New', cls: 'lead-badge-new' },
      APPROACHED: { label: 'Approached', cls: 'lead-badge-approached' },
      FOLLOW_UP: { label: 'Follow-Up', cls: 'lead-badge-followup' },
      MEETING_SCHEDULED: { label: 'Meeting', cls: 'lead-badge-meeting' },
      CONVERTED: { label: 'Converted', cls: 'lead-badge-converted' },
      LOST: { label: 'Lost', cls: 'lead-badge-lost' },
    };

    const empCardsHtml = employeeMetrics
      .map((emp) => {
        const convRate = emp.leadsTotal > 0 ? Math.round((emp.leadsConverted / emp.leadsTotal) * 100) : 0;
        return `
          <div class="task-item" style="align-items:flex-start;">
            <div>
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="task-title">${emp.name}</span>
                <span class="role-badge">${emp.designation || 'Executive'}</span>
              </div>
              <div class="task-meta" style="margin-top:4px;">
                Leads: <strong>${emp.leadsConverted}/${emp.leadsTotal}</strong> (${convRate}%) •
                Tasks: <strong>${emp.tasksCompleted}/${emp.tasksTotal}</strong>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800; color:#059669; font-size:0.95rem;">${formatCurrency(emp.revenue)}</div>
              <div style="font-size:0.74rem; color:#64748b;">Closed Revenue</div>
            </div>
          </div>
        `;
      })
      .join('');

    const leadsFeedHtml = recentLeads.length
      ? recentLeads
        .map((l) => {
          const st = statusLabels[l.status] || { label: l.status, cls: 'lead-badge-new' };
          return `
              <div class="task-item">
                <div>
                  <div class="task-title">${l.name} <span style="font-weight:400; color:#64748b;">(${l.company_name || l.area})</span></div>
                  <div class="task-meta">Owner: <strong>${l.assigned_to_name || 'Unassigned'}</strong> • ${l.area} • ${l.approach}</div>
                </div>
                <span class="lead-status-pill ${st.cls}">${st.label}</span>
              </div>
            `;
        })
        .join('')
      : `<p style="color:#64748b; font-size:0.86rem;">No team leads recorded yet.</p>`;

    const tasksFeedHtml = recentTasks.length
      ? recentTasks
        .map((t) => {
          const isDone = t.status === 'COMPLETED';
          return `
              <div class="task-item ${isDone ? 'done' : ''}">
                <div>
                  <div class="task-title">${t.title}</div>
                  <div class="task-meta">
                    <strong>${t.assigned_to_name}</strong> • ${t.scheduled_date}
                    ${t.duration_minutes ? ` • ⏱ ${t.duration_minutes}m` : ''}
                  </div>
                </div>
                <span class="status-pill ${isDone ? 'completed' : 'pending'}" style="cursor:default;">
                  ${isDone ? '✓ Done' : 'Pending'}
                </span>
              </div>
            `;
        })
        .join('')
      : `<p style="color:#64748b; font-size:0.86rem;">No scheduled tasks yet.</p>`;

    container.innerHTML = `
      <!-- Top Executive Action Header -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
        <div>
          <h2 style="font-size:1.15rem; font-weight:700; color:#0f172a;">Marketing Command Center</h2>
          <p style="font-size:0.83rem; color:#64748b;">Live visibility across team leads, field execution, and closed deals</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn-outline-pink" id="headAssignTaskBtn">+ Assign Task / Meeting</button>
          <button type="button" class="btn-primary" style="width:auto; margin-top:0;" id="headAssignLeadBtn">+ Assign Lead</button>
        </div>
      </div>

      <!-- 4 Team KPI Cards -->
      <div class="kpi-grid-4">
        <div class="kpi-card">
          <span class="kpi-label">Team Closed Revenue</span>
          <div class="kpi-value" style="color:#059669;">${formatCurrency(summary.totalRevenue)}</div>
          <span class="kpi-sub">Active Pipeline: ${formatCurrency(summary.pipelineValue)}</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Team Lead Pipeline</span>
          <div class="kpi-value">${summary.totalLeads}</div>
          <span class="kpi-sub">${summary.convertedLeads} Converted to Clients</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Field & Meeting Execution</span>
          <div class="kpi-value">${summary.completedTasks} / ${summary.totalTasks}</div>
          <span class="kpi-sub">Locked & Verified Activities</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Active Marketing Team</span>
          <div class="kpi-value">${summary.activeEmployees}</div>
          <span class="kpi-sub">Executives Reporting Live</span>
        </div>
      </div>

      <!-- Middle Split: Team Member Rollup | Live Task Execution Feed -->
      <div class="home-bottom-grid" style="margin-bottom:22px;">
        <div class="sub-card">
          <h3>Team Member Scorecards</h3>
          ${empCardsHtml}
        </div>

        <div class="sub-card">
          <h3>Live Task & Meeting Feed</h3>
          ${tasksFeedHtml}
        </div>
      </div>

      <!-- Bottom Full-Width Card: Recent Team Leads Activity -->
      <div class="sub-card">
        <h3>Recent Team Lead Activity</h3>
        ${leadsFeedHtml}
      </div>
    `;

    document.getElementById('headAssignLeadBtn').addEventListener('click', () => openAssignLeadModal(employeeMetrics));
    document.getElementById('headAssignTaskBtn').addEventListener('click', () => openAssignTaskModal(employeeMetrics));
  }

  await loadHeadHome();
};