window.renderHeadSchedulePerf = async function (container, token) {
  let empFilter = '';

  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

  async function loadSchedulePerf() {
    const res = await fetch('/api/head/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { employeeMetrics, allTasks } = await res.json();

    const filteredTasks = empFilter
      ? allTasks.filter((t) => String(t.assigned_to_id) === String(empFilter))
      : allTasks;

    const empOptions = employeeMetrics
      .map((e) => `<option value="${e.id}" ${String(empFilter) === String(e.id) ? 'selected' : ''}>${e.name}</option>`)
      .join('');

    const comparisonRows = employeeMetrics
      .map(
        (e) => `
        <tr>
          <td>
            <div class="lead-primary-name">${e.name}</div>
            <div class="lead-subtext">${e.designation || 'Marketing Executive'}</div>
          </td>
          <td><strong>${e.successScore}%</strong></td>
          <td>${e.leadsConverted} / ${e.leadsTotal}</td>
          <td>${e.tasksCompleted} / ${e.tasksTotal}</td>
          <td>⏱ ${e.meetingMinutes} mins</td>
          <td style="font-weight:800; color:#be185d;">${formatCurrency(e.revenue)}</td>
        </tr>
      `
      )
      .join('');

    const tasksHtml = filteredTasks.length
      ? filteredTasks
          .map((t) => {
            const isDone = t.status === 'COMPLETED';
            return `
              <div class="schedule-card ${isDone ? 'schedule-card-done' : ''}">
                <div class="schedule-card-top">
                  <div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                      <span class="role-badge">${t.assigned_to_name}</span>
                      <span class="approach-tag">${t.type}</span>
                      <span style="font-size:0.78rem; color:#64748b; font-weight:600;">📅 ${t.scheduled_date}</span>
                    </div>
                    <h4 class="schedule-title">${t.title}</h4>
                    <div class="schedule-client-row">
                      ${t.company_name ? `<strong>${t.company_name}</strong>` : ''}
                      ${t.person_name ? ` • ${t.person_name}` : ''}
                    </div>
                  </div>

                  <div style="text-align:right;">
                    <span class="status-pill ${isDone ? 'completed' : 'pending'}" style="cursor:default;">
                      ${isDone ? '✓ Verified Done' : 'Pending'}
                    </span>
                    <div style="font-size:0.78rem; color:#64748b; margin-top:6px;">
                      ⏱ ${t.duration_minutes || 0} mins logged
                    </div>
                  </div>
                </div>

                ${
                  isDone && (t.report_summary || t.photo_url || t.report_url)
                    ? `
                  <div class="schedule-proof-box">
                    ${t.report_summary ? `<div style="font-size:0.85rem; color:#0f172a; margin-bottom:6px;"><strong>Employee Report:</strong> ${t.report_summary}</div>` : ''}
                    <div style="display:flex; gap:14px; font-size:0.8rem;">
                      ${t.photo_url ? `<a href="${t.photo_url}" target="_blank" class="proof-link">🖼 Inspect Meeting Photo</a>` : ''}
                      ${t.report_url ? `<a href="${t.report_url}" target="_blank" class="proof-link">📄 Inspect Uploaded Report</a>` : ''}
                    </div>
                  </div>
                `
                    : ''
                }
              </div>
            `;
          })
          .join('')
      : `<p style="color:#64748b; font-size:0.88rem;">No tasks found for the selected employee.</p>`;

    container.innerHTML = `
      <div class="sub-card" style="margin-bottom:22px;">
        <h3>Employee Performance Comparison</h3>
        <div class="table-card">
          <table class="crm-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Success Score</th>
                <th>Leads Converted</th>
                <th>Tasks Done</th>
                <th>Engagement</th>
                <th>Closed Revenue</th>
              </tr>
            </thead>
            <tbody>${comparisonRows}</tbody>
          </table>
        </div>
      </div>

      <div class="leads-toolbar">
        <h3 style="font-size:1rem; font-weight:700; color:#0f172a;">Field Schedule & Submitted Proof Audit</h3>
        <select id="headTaskEmpFilter" class="toolbar-select">
          <option value="">All Employees</option>
          ${empOptions}
        </select>
      </div>

      <div>${tasksHtml}</div>
    `;

    document.getElementById('headTaskEmpFilter').addEventListener('change', (e) => {
      empFilter = e.target.value;
      loadSchedulePerf();
    });
  }

  await loadSchedulePerf();
};