// Shared Modal used by both Marketing Head & CEO when clicking any Team Member / Head
window.openMemberProgressModal = async function (memberId, token) {
  const existing = document.getElementById('memberDetailModal');
  if (existing) existing.remove();

  const res = await fetch(`/api/head/member/${memberId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return;

  const { member, leads, tasks, deals, delegatedLeads, delegatedTasks } = await res.json();

  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

  const statusLabels = {
    NEW: { label: 'New', cls: 'lead-badge-new' },
    APPROACHED: { label: 'Approached', cls: 'lead-badge-approached' },
    FOLLOW_UP: { label: 'Follow-Up', cls: 'lead-badge-followup' },
    MEETING_SCHEDULED: { label: 'Meeting', cls: 'lead-badge-meeting' },
    CONVERTED: { label: 'Converted', cls: 'lead-badge-converted' },
    LOST: { label: 'Lost', cls: 'lead-badge-lost' },
  };

  const wonRevenue = deals
    .filter((d) => d.stage === 'WON')
    .reduce((sum, d) => sum + Number(d.amount || 0), 0);
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
  const convertedLeads = leads.filter((l) => l.status === 'CONVERTED').length;
  const totalMins = tasks.reduce((sum, t) => sum + (t.duration_minutes || 0), 0);

  // Tasks & Uploaded Proofs (Photos + Reports)
  const tasksHtml = tasks.length
    ? tasks
        .map((t) => {
          const isDone = t.status === 'COMPLETED';
          return `
            <div class="schedule-card ${isDone ? 'schedule-card-done' : ''}" style="padding:14px 16px;">
              <div class="schedule-card-top">
                <div>
                  <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span class="approach-tag">${t.type}</span>
                    <span style="font-size:0.76rem; color:#64748b; font-weight:600;">📅 ${t.scheduled_date}</span>
                    ${t.assigned_by_role === 'MARKETING_HEAD' ? '<span class="assigned-head-pill">Assigned by Head</span>' : ''}
                  </div>
                  <div style="font-weight:700; font-size:0.95rem; color:#0f172a; margin-top:6px;">${t.title}</div>
                  <div style="font-size:0.8rem; color:#475569; margin-top:2px;">
                    ${t.company_name ? `<strong>${t.company_name}</strong>` : ''}
                    ${t.person_name ? ` • ${t.person_name}` : ''}
                    ${t.contact ? ` • 📞 ${t.contact}` : ''}
                  </div>
                </div>
                <div style="text-align:right;">
                  <span class="status-pill ${isDone ? 'completed' : 'pending'}" style="cursor:default;">
                    ${isDone ? '✓ Completed & Locked' : 'Pending'}
                  </span>
                  <div style="font-size:0.76rem; color:#64748b; margin-top:5px;">⏱ ${t.duration_minutes || 0} mins</div>
                </div>
              </div>

              ${
                t.report_summary || t.photo_url || t.report_url
                  ? `
                <div class="schedule-proof-box" style="margin-top:10px;">
                  ${t.report_summary ? `<div style="font-size:0.83rem; color:#0f172a; margin-bottom:8px;"><strong>Report Summary:</strong> ${t.report_summary}</div>` : ''}
                  ${
                    t.photo_url
                      ? `<div style="margin-bottom:8px;">
                          <a href="${t.photo_url}" target="_blank" class="proof-link">🖼 View Full Meeting Photo</a>
                          <div style="margin-top:6px;">
                            <img src="${t.photo_url}" alt="Meeting Proof" style="max-height:140px; border-radius:8px; border:1px solid #cbd5e1;" />
                          </div>
                        </div>`
                      : ''
                  }
                  ${t.report_url ? `<div><a href="${t.report_url}" target="_blank" class="proof-link">📄 Open Uploaded Report Document</a></div>` : ''}
                </div>
              `
                  : `<div style="font-size:0.78rem; color:#94a3b8; margin-top:8px;">No proof or report uploaded yet.</div>`
              }
            </div>
          `;
        })
        .join('')
    : `<p style="color:#64748b; font-size:0.85rem;">No scheduled tasks or field visits recorded.</p>`;

  // Leads Table
  const leadsHtml = leads.length
    ? `
      <div class="table-card">
        <table class="crm-table">
          <thead>
            <tr>
              <th>Client / Lead</th>
              <th>Area & Contact</th>
              <th>Approach</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${leads
              .map((l) => {
                const st = statusLabels[l.status] || { label: l.status, cls: 'lead-badge-new' };
                return `
                  <tr>
                    <td>
                      <div class="lead-primary-name">${l.name}</div>
                      <div class="lead-subtext">${l.company_name || l.designation || 'Client'}</div>
                    </td>
                    <td>
                      <div style="font-weight:600; font-size:0.84rem;">${l.area}</div>
                      <div class="lead-subtext">${l.contact}</div>
                    </td>
                    <td><span class="approach-tag">${l.approach}</span></td>
                    <td><span class="lead-status-pill ${st.cls}">${st.label}</span></td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `
    : `<p style="color:#64748b; font-size:0.85rem;">No leads assigned or created yet.</p>`;

  // Deals Table
  const dealsHtml = deals.length
    ? `
      <div class="table-card">
        <table class="crm-table">
          <thead>
            <tr>
              <th>Deal Title</th>
              <th>Client</th>
              <th>Amount</th>
              <th>Stage</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${deals
              .map(
                (d) => `
              <tr>
                <td class="lead-primary-name">${d.title}</td>
                <td>${d.client_name}${d.company_name ? ' • ' + d.company_name : ''}</td>
                <td style="font-weight:800; color:#059669;">${formatCurrency(d.amount)}</td>
                <td><span class="role-badge">${d.stage}</span></td>
                <td style="font-size:0.82rem; color:#64748b;">${d.closed_date}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `
    : `<p style="color:#64748b; font-size:0.85rem;">No deals logged yet.</p>`;

  // If inspecting a Marketing Head, show items they delegated to the team
  const headDelegationHtml =
    member.role === 'MARKETING_HEAD'
      ? `
        <div style="margin-top:20px;">
          <h4 style="font-size:0.95rem; font-weight:700; color:#0f172a; margin-bottom:10px;">
            Leads & Tasks Assigned to Team (${delegatedLeads.length + delegatedTasks.length})
          </h4>
          <div class="sub-card" style="padding:14px;">
            ${
              delegatedLeads.length === 0 && delegatedTasks.length === 0
                ? `<p style="color:#64748b; font-size:0.84rem;">No leads or tasks assigned out yet.</p>`
                : `
                  ${delegatedLeads
                    .map(
                      (dl) => `
                    <div class="task-item" style="padding:8px 12px;">
                      <div>
                        <div class="task-title">Lead: ${dl.name} (${dl.company_name || dl.area})</div>
                        <div class="task-meta">Assigned to <strong>${dl.assigned_to_name}</strong> • Status: ${dl.status}</div>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                  ${delegatedTasks
                    .map(
                      (dt) => `
                    <div class="task-item" style="padding:8px 12px;">
                      <div>
                        <div class="task-title">Task: ${dt.title}</div>
                        <div class="task-meta">Assigned to <strong>${dt.assigned_to_name}</strong> • Date: ${dt.scheduled_date} • ${dt.status}</div>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                `
            }
          </div>
        </div>
      `
      : '';

  const modal = document.createElement('div');
  modal.id = 'memberDetailModal';
  modal.className = 'modal-backdrop';
  modal.innerHTML = `
    <div class="modal-card" style="max-width: 820px; width: 100%;">
      <div class="modal-header">
        <div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <h3 style="font-size:1.18rem;">${member.name} — Complete Progress & Proofs</h3>
            <span class="role-badge">${member.designation || member.role}</span>
          </div>
          <div style="font-size:0.82rem; color:#64748b; margin-top:2px;">
            ${member.email}${member.bio ? ' • ' + member.bio : ''}
          </div>
        </div>
        <button type="button" class="note-delete" id="closeMemberDetailBtn">✕</button>
      </div>

      <div class="kpi-grid-4" style="margin-bottom:20px;">
        <div class="kpi-card" style="padding:12px 14px;">
          <span class="kpi-label">Leads Converted</span>
          <div style="font-size:1.25rem; font-weight:800;">${convertedLeads} / ${leads.length}</div>
        </div>
        <div class="kpi-card" style="padding:12px 14px;">
          <span class="kpi-label">Tasks & Proofs</span>
          <div style="font-size:1.25rem; font-weight:800;">${completedTasks} / ${tasks.length}</div>
        </div>
        <div class="kpi-card" style="padding:12px 14px;">
          <span class="kpi-label">Meeting Time</span>
          <div style="font-size:1.25rem; font-weight:800;">${totalMins} mins</div>
        </div>
        <div class="kpi-card" style="padding:12px 14px;">
          <span class="kpi-label">Closed Revenue</span>
          <div style="font-size:1.25rem; font-weight:800; color:#059669;">${formatCurrency(wonRevenue)}</div>
        </div>
      </div>

      <h4 style="font-size:0.95rem; font-weight:700; color:#0f172a; margin-bottom:10px;">
        Schedules, Meeting Proofs & Uploaded Reports (${tasks.length})
      </h4>
      <div style="margin-bottom:20px;">${tasksHtml}</div>

      <h4 style="font-size:0.95rem; font-weight:700; color:#0f172a; margin-bottom:10px;">
        Assigned & Self-Sourced Leads (${leads.length})
      </h4>
      <div style="margin-bottom:20px;">${leadsHtml}</div>

      <h4 style="font-size:0.95rem; font-weight:700; color:#0f172a; margin-bottom:10px;">
        Deals & Revenue History (${deals.length})
      </h4>
      <div>${dealsHtml}</div>

      ${headDelegationHtml}
    </div>
  `;

  document.body.appendChild(modal);
  document.getElementById('closeMemberDetailBtn').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
};

window.renderHeadTeam = async function (container, token) {
  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

  function openAddTeamMemberModal() {
    const existing = document.getElementById('headAddMemberModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'headAddMemberModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 460px;">
        <div class="modal-header">
          <h3>Add Team Member (Marketing Employee)</h3>
          <button type="button" class="note-delete" id="closeHeadAddMemberBtn">✕</button>
        </div>
        <form id="headAddMemberForm">
          <div class="form-group">
            <label>Full Name *</label>
            <input type="text" id="hmName" placeholder="e.g., Ananya Sharma" required />
          </div>
          <div class="form-group">
            <label>Work Email *</label>
            <input type="email" id="hmEmail" placeholder="e.g., ananya@kalpratech.com" required />
          </div>
          <div class="form-group">
            <label>Designation</label>
            <input type="text" id="hmDesignation" value="Marketing Executive" required />
          </div>
          <div class="form-group">
            <label>Initial Password *</label>
            <input type="text" id="hmPassword" value="Kalpra@123" required />
          </div>
          <button type="submit" class="btn-primary">Add Team Member</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('closeHeadAddMemberBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('headAddMemberForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/head/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          role: 'EMPLOYEE',
          name: document.getElementById('hmName').value,
          email: document.getElementById('hmEmail').value,
          designation: document.getElementById('hmDesignation').value,
          password: document.getElementById('hmPassword').value,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'Failed to add team member.');
        return;
      }

      modal.remove();
      await loadTeam();
    });
  }

  async function loadTeam() {
    const res = await fetch('/api/head/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { employeeMetrics } = await res.json();

    const cardsHtml = employeeMetrics.length
      ? employeeMetrics
          .map((emp) => {
            const initials = (emp.name || 'E')
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return `
              <div class="schedule-card member-clickable-card" data-inspect-member="${emp.id}" style="cursor:pointer; ${emp.is_active ? '' : 'opacity:0.6;'}">
                <div class="schedule-card-top">
                  <div style="display:flex; align-items:center; gap:14px;">
                    <div style="width:48px; height:48px; border-radius:50%; background:linear-gradient(135deg, #fce7f3, #f3e8ff); border:1.5px solid #e9d5ff; color:var(--accent-violet); font-weight:800; display:flex; align-items:center; justify-content:center; overflow:hidden; flex-shrink:0;">
                      ${
                        emp.avatar_url
                          ? `<img src="${emp.avatar_url}" style="width:100%; height:100%; object-fit:cover;" />`
                          : initials
                      }
                    </div>
                    <div>
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <h4 style="font-size:1rem; font-weight:700; color:#0f172a;">${emp.name}</h4>
                        <span class="role-badge">${emp.designation || 'Marketing Executive'}</span>
                        <span class="lead-status-pill ${emp.is_active ? 'lead-badge-converted' : 'lead-badge-lost'}">
                          ${emp.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div style="font-size:0.82rem; color:#64748b; margin-top:2px;">
                        ${emp.email} • <span style="color:var(--accent-primary); font-weight:600;">Click to view proofs, reports & full progress ›</span>
                      </div>
                    </div>
                  </div>

                  <button type="button" class="btn-outline-pink" data-toggle-emp="${emp.id}">
                    ${emp.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>

                <div class="kpi-grid-4" style="margin-top:16px; margin-bottom:0;">
                  <div class="kpi-card" style="padding:12px 14px;">
                    <span class="kpi-label">Leads Converted</span>
                    <div style="font-size:1.15rem; font-weight:800;">${emp.leadsConverted} / ${emp.leadsTotal}</div>
                  </div>
                  <div class="kpi-card" style="padding:12px 14px;">
                    <span class="kpi-label">Tasks & Proofs</span>
                    <div style="font-size:1.15rem; font-weight:800;">${emp.tasksCompleted} / ${emp.tasksTotal}</div>
                  </div>
                  <div class="kpi-card" style="padding:12px 14px;">
                    <span class="kpi-label">Client Engagement</span>
                    <div style="font-size:1.15rem; font-weight:800;">${emp.meetingMinutes} mins</div>
                  </div>
                  <div class="kpi-card" style="padding:12px 14px;">
                    <span class="kpi-label">Revenue Generated</span>
                    <div style="font-size:1.15rem; font-weight:800; color:#059669;">${formatCurrency(emp.revenue)}</div>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')
      : `<p style="color:#64748b; font-size:0.88rem;">No team members added yet. Click <strong>+ Add Team Member</strong> to add one.</p>`;

    container.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
        <div>
          <h2 style="font-size:1.15rem; font-weight:700; color:#0f172a;">Team Management & Progress Audit</h2>
          <p style="font-size:0.83rem; color:#64748b;">Click any team member to inspect their uploaded meeting photos, reports, leads, and progress</p>
        </div>
        <button type="button" class="btn-primary" style="width:auto; margin-top:0;" id="openAddTeamMemberBtn">
          + Add Team Member
        </button>
      </div>

      <div>${cardsHtml}</div>
    `;

    document.getElementById('openAddTeamMemberBtn').addEventListener('click', openAddTeamMemberModal);

    // Click card to inspect full progress & uploaded proofs
    container.querySelectorAll('[data-inspect-member]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-toggle-emp]')) return;
        window.openMemberProgressModal(card.dataset.inspectMember, token);
      });
    });

    // Activate / Deactivate button
    container.querySelectorAll('[data-toggle-emp]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await fetch(`/api/head/users/${btn.dataset.toggleEmp}/toggle`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
        loadTeam();
      });
    });
  }

  await loadTeam();
};