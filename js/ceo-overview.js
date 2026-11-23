window.renderCeoOverview = async function (container, token) {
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

  const dealStageLabels = {
    WON: { label: 'Closed Won', cls: 'lead-badge-converted' },
    IN_NEGOTIATION: { label: 'In Negotiation', cls: 'lead-badge-meeting' },
    PROPOSAL_SENT: { label: 'Proposal Sent', cls: 'lead-badge-followup' },
    LOST: { label: 'Lost', cls: 'lead-badge-lost' },
  };

  function openAddUserModal() {
    const existing = document.getElementById('ceoAddUserModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'ceoAddUserModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 460px;">
        <div class="modal-header">
          <h3>Add Marketing Head or Employee</h3>
          <button type="button" class="note-delete" id="closeCeoUserBtn">✕</button>
        </div>
        <form id="ceoAddUserForm">
          <div class="form-group">
            <label>Account Role *</label>
            <select id="cuRole" required>
              <option value="EMPLOYEE" selected>Marketing Employee</option>
              <option value="MARKETING_HEAD">Marketing Head</option>
            </select>
          </div>
          <div class="form-group">
            <label>Full Name *</label>
            <input type="text" id="cuName" placeholder="e.g., Ananya Sharma" required />
          </div>
          <div class="form-group">
            <label>Kalpra Tech Work Email *</label>
            <input type="email" id="cuEmail" placeholder="e.g., ananya@kalpratech.com" required />
          </div>
          <div class="form-group">
            <label>Designation</label>
            <input type="text" id="cuDesignation" placeholder="e.g., Marketing Executive or Head of Marketing" />
          </div>
          <div class="form-group">
            <label>Initial Password *</label>
            <input type="text" id="cuPassword" value="Kalpra@123" required />
          </div>
          <button type="submit" class="btn-primary">Create Account</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('closeCeoUserBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('ceoAddUserForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/head/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          role: document.getElementById('cuRole').value,
          name: document.getElementById('cuName').value,
          email: document.getElementById('cuEmail').value,
          designation: document.getElementById('cuDesignation').value,
          password: document.getElementById('cuPassword').value,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'Failed to create account.');
        return;
      }

      modal.remove();
      await loadCeoDashboard();
    });
  }

  async function loadCeoDashboard() {
    const [headRes, perfRes] = await Promise.all([
      fetch('/api/head/overview', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/performance', { headers: { Authorization: `Bearer ${token}` } }),
    ]);

    const headData = await headRes.json();
    const perfData = await perfRes.json();

    const { summary, marketingHeads, employeeMetrics, allLeads, allTasks, allDeals } = headData;
    const { monthlyTrend, funnel } = perfData;

    const convRate = summary.totalLeads > 0 ? Math.round((summary.convertedLeads / summary.totalLeads) * 100) : 0;
    const taskRate = summary.totalTasks > 0 ? Math.round((summary.completedTasks / summary.totalTasks) * 100) : 0;

    // 6-Month Revenue Bars
    const maxMonthRev = Math.max(...(monthlyTrend || []).map((m) => m.revenue), 1);
    const barsHtml = (monthlyTrend || [])
      .map((m) => {
        const heightPct = Math.max(8, Math.round((m.revenue / maxMonthRev) * 100));
        return `
          <div class="chart-col">
            <div class="chart-val">${m.revenue > 0 ? '₹' + Math.round(m.revenue / 1000) + 'k' : '₹0'}</div>
            <div class="chart-bar-track">
              <div class="chart-bar-fill" style="height: ${heightPct}%;"></div>
            </div>
            <div class="chart-label">${m.month}</div>
          </div>
        `;
      })
      .join('');

    // Company Lead Funnel
    const totalFunnel = Math.max(summary.totalLeads, 1);
    const funnelItems = [
      { label: 'New Leads', count: funnel?.NEW || 0, color: '#3b82f6' },
      { label: 'Approached', count: funnel?.APPROACHED || 0, color: '#8b5cf6' },
      { label: 'Follow-Up', count: funnel?.FOLLOW_UP || 0, color: '#f59e0b' },
      { label: 'Meeting Scheduled', count: funnel?.MEETING_SCHEDULED || 0, color: '#be185d' },
      { label: 'Converted', count: funnel?.CONVERTED || 0, color: '#10b981' },
    ];

    const funnelHtml = funnelItems
      .map((item) => {
        const pct = Math.round((item.count / totalFunnel) * 100);
        return `
          <div style="margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; font-size:0.82rem; font-weight:600; margin-bottom:4px;">
              <span style="color:#0f172a;">${item.label}</span>
              <span style="color:#64748b;">${item.count} (${pct}%)</span>
            </div>
            <div style="width:100%; height:8px; background:#f1f5f9; border-radius:999px; overflow:hidden;">
              <div style="width:${pct}%; height:100%; background:${item.color}; border-radius:999px;"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Organization Directory (Marketing Heads + Employees — Provisioned by CEO)
    const orgUsers = [...(marketingHeads || []), ...(employeeMetrics || [])];
    const orgRowsHtml = orgUsers
      .map(
        (u) => `
        <tr style="${u.is_active ? '' : 'opacity:0.55;'}">
          <td>
            <div class="lead-primary-name">${u.name}</div>
            <div class="lead-subtext">${u.email}</div>
          </td>
          <td>
            <span class="role-badge">${u.role === 'MARKETING_HEAD' ? 'Marketing Head' : 'Marketing Employee'}</span>
          </td>
          <td style="color:#475569; font-size:0.84rem;">${u.designation || '—'}</td>
          <td>
            <span class="lead-status-pill ${u.is_active ? 'lead-badge-converted' : 'lead-badge-lost'}">
              ${u.is_active ? 'Active' : 'Inactive'}
            </span>
          </td>
          <td style="text-align:right;">
            <button type="button" class="btn-outline-pink" data-ceo-toggle-user="${u.id}">
              ${u.is_active ? 'Deactivate' : 'Activate'}
            </button>
          </td>
        </tr>
      `
      )
      .join('');

    // Employee Performance Scorecard (Read-Only Monitoring)
    const empRowsHtml = employeeMetrics.length
      ? employeeMetrics
          .map(
            (emp) => `
            <tr>
              <td>
                <div class="lead-primary-name">${emp.name}</div>
                <div class="lead-subtext">${emp.designation || 'Marketing Executive'}</div>
              </td>
              <td><span class="role-badge">${emp.successScore}%</span></td>
              <td><strong>${emp.leadsConverted}</strong> / ${emp.leadsTotal}</td>
              <td><strong>${emp.tasksCompleted}</strong> / ${emp.tasksTotal}</td>
              <td>⏱ ${emp.meetingMinutes} mins</td>
              <td style="font-weight:800; color:#be185d;">${formatCurrency(emp.revenue)}</td>
            </tr>
          `
          )
          .join('')
      : `<tr><td colspan="6" style="text-align:center; padding:24px; color:#64748b;">No employees registered yet.</td></tr>`;

    // Deals Ledger (Read-Only)
    const dealsRowsHtml = allDeals.length
      ? allDeals
          .map((d) => {
            const st = dealStageLabels[d.stage] || { label: d.stage, cls: 'lead-badge-new' };
            return `
              <tr>
                <td>
                  <div class="lead-primary-name">${d.title}</div>
                  <div class="lead-subtext">${d.client_name}${d.company_name ? ' • ' + d.company_name : ''}</div>
                </td>
                <td style="font-weight:600;">${d.owner_name || 'Team'}</td>
                <td style="font-weight:800; color:#0f172a;">${formatCurrency(d.amount)}</td>
                <td><span class="lead-status-pill ${st.cls}">${st.label}</span></td>
                <td style="color:#64748b; font-size:0.84rem;">${d.closed_date}</td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="5" style="text-align:center; padding:24px; color:#64748b;">No deals recorded yet.</td></tr>`;

    // Leads Directory (Read-Only)
    const leadsRowsHtml = allLeads.length
      ? allLeads
          .map((l) => {
            const st = statusLabels[l.status] || { label: l.status, cls: 'lead-badge-new' };
            return `
              <tr>
                <td>
                  <div class="lead-primary-name">${l.name}</div>
                  <div class="lead-subtext">${l.company_name || l.designation || 'Client'}</div>
                </td>
                <td>${l.area}</td>
                <td><span class="approach-tag">${l.approach}</span></td>
                <td style="font-weight:600;">${l.assigned_to_name || 'Unassigned'}</td>
                <td><span class="lead-status-pill ${st.cls}">${st.label}</span></td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="5" style="text-align:center; padding:24px; color:#64748b;">No leads recorded yet.</td></tr>`;

    // Verified Field & Meeting Proofs (Read-Only)
    const tasksRowsHtml = allTasks.length
      ? allTasks
          .map((t) => {
            const isDone = t.status === 'COMPLETED';
            return `
              <tr>
                <td>
                  <div class="lead-primary-name">${t.title}</div>
                  <div class="lead-subtext">${t.company_name || t.type} • ${t.scheduled_date}</div>
                </td>
                <td style="font-weight:600;">${t.assigned_to_name}</td>
                <td>⏱ ${t.duration_minutes || 0} mins</td>
                <td>
                  <span class="status-pill ${isDone ? 'completed' : 'pending'}" style="cursor:default;">
                    ${isDone ? '✓ Completed' : 'Pending'}
                  </span>
                </td>
                <td style="font-size:0.8rem;">
                  ${t.photo_url ? `<a href="${t.photo_url}" target="_blank" class="proof-link">🖼 Photo</a> ` : ''}
                  ${t.report_url ? `<a href="${t.report_url}" target="_blank" class="proof-link">📄 Report</a>` : ''}
                  ${!t.photo_url && !t.report_url ? `<span style="color:#94a3b8;">${t.report_summary || '—'}</span>` : ''}
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="5" style="text-align:center; padding:24px; color:#64748b;">No scheduled activities yet.</td></tr>`;

    container.innerHTML = `
      <!-- Executive Header with Only CEO Action: Add Head / Employee -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
        <div>
          <h2 style="font-size:1.2rem; font-weight:800; color:#0f172a; letter-spacing:-0.3px;">Kalpra Tech — Executive Board Overview</h2>
          <p style="font-size:0.84rem; color:#64748b;">Live company-wide monitoring • Operations are read-only; user accounts are managed below</p>
        </div>
        <button type="button" class="btn-primary" style="width:auto; margin-top:0;" id="ceoAddUserBtn">
          + Add Head / Employee
        </button>
      </div>

      <!-- 4 Top-Level Executive KPI Cards -->
      <div class="kpi-grid-4">
        <div class="kpi-card">
          <span class="kpi-label">Total Closed Revenue</span>
          <div class="kpi-value" style="color:#be185d;">${formatCurrency(summary.totalRevenue)}</div>
          <span class="kpi-sub">Verified Closed-Won Contracts</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Active Deal Pipeline</span>
          <div class="kpi-value">${formatCurrency(summary.pipelineValue)}</div>
          <span class="kpi-sub">Proposals & Active Negotiations</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Lead Conversion Rate</span>
          <div class="kpi-value">${convRate}%</div>
          <span class="kpi-sub">${summary.convertedLeads} of ${summary.totalLeads} Leads Converted</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Task & Field Execution</span>
          <div class="kpi-value">${taskRate}%</div>
          <span class="kpi-sub">${summary.completedTasks} of ${summary.totalTasks} Scheduled Activities Done</span>
        </div>
      </div>

      <!-- Organization Roster (Add Marketing Head / Employee) -->
      <div class="sub-card" style="margin-bottom:22px;">
        <h3>Organization Access & Roster (${orgUsers.length})</h3>
        <div class="table-card">
          <table class="crm-table">
            <thead>
              <tr>
                <th>Name & Email</th>
                <th>Role</th>
                <th>Designation</th>
                <th>Status</th>
                <th style="text-align:right;">Access</th>
              </tr>
            </thead>
            <tbody>${orgRowsHtml}</tbody>
          </table>
        </div>
      </div>

      <!-- Middle Analytics: 6-Month Revenue | Lead Pipeline Funnel -->
      <div class="home-bottom-grid" style="margin-bottom:22px;">
        <div class="sub-card">
          <h3>Company Revenue Trajectory (Last 6 Months)</h3>
          <div class="bar-chart-box">${barsHtml}</div>
        </div>

        <div class="sub-card">
          <h3>Company Lead Pipeline Health</h3>
          ${funnelHtml}
        </div>
      </div>

      <!-- Employee Accountability Scorecard (Read-Only) -->
      <div class="sub-card" style="margin-bottom:22px;">
        <h3>Marketing Team Performance Monitoring</h3>
        <div class="table-card">
          <table class="crm-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Success Score</th>
                <th>Leads Converted</th>
                <th>Tasks Done</th>
                <th>Engagement</th>
                <th>Revenue Closed</th>
              </tr>
            </thead>
            <tbody>${empRowsHtml}</tbody>
          </table>
        </div>
      </div>

      <!-- Deals Ledger (Read-Only) -->
      <div class="sub-card" style="margin-bottom:22px;">
        <h3>Company Deals & Revenue Ledger</h3>
        <div class="table-card">
          <table class="crm-table">
            <thead>
              <tr>
                <th>Deal & Client</th>
                <th>Owner</th>
                <th>Amount</th>
                <th>Stage</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>${dealsRowsHtml}</tbody>
          </table>
        </div>
      </div>

      <!-- Bottom Split: Team Leads Directory | Verified Field & Meeting Proofs (Read-Only) -->
      <div class="home-bottom-grid">
        <div class="sub-card">
          <h3>Active Leads Across Territories (${allLeads.length})</h3>
          <div class="table-card">
            <table class="crm-table">
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Area</th>
                  <th>Approach</th>
                  <th>Owner</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>${leadsRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <div class="sub-card">
          <h3>Field & Meeting Verification Log (${allTasks.length})</h3>
          <div class="table-card">
            <table class="crm-table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Owner</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th>Proof</th>
                </tr>
              </thead>
              <tbody>${tasksRowsHtml}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('ceoAddUserBtn').addEventListener('click', openAddUserModal);

    container.querySelectorAll('[data-ceo-toggle-user]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await fetch(`/api/head/users/${btn.dataset.ceoToggleUser}/toggle`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
        loadCeoDashboard();
      });
    });
  }

  await loadCeoDashboard();
};