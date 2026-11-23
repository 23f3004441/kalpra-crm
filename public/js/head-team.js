window.renderHeadTeam = async function (container, token) {
  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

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
            <div class="schedule-card" style="${emp.is_active ? '' : 'opacity:0.6;'}">
              <div class="schedule-card-top">
                <div style="display:flex; align-items:center; gap:14px;">
                  <div style="width:48px; height:48px; border-radius:50%; background:#fdf2f8; border:1px solid #fbcfe8; color:#be185d; font-weight:800; display:flex; align-items:center; justify-content:center; overflow:hidden;">
                    ${
                      emp.avatar_url
                        ? `<img src="${emp.avatar_url}" style="width:100%; height:100%; object-fit:cover;" />`
                        : initials
                    }
                  </div>
                  <div>
                    <div style="display:flex; align-items:center; gap:8px;">
                      <h4 style="font-size:1rem; font-weight:700; color:#0f172a;">${emp.name}</h4>
                      <span class="role-badge">${emp.designation || 'Marketing Executive'}</span>
                      <span class="lead-status-pill ${emp.is_active ? 'lead-badge-converted' : 'lead-badge-lost'}">
                        ${emp.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div style="font-size:0.82rem; color:#64748b; margin-top:2px;">${emp.email}</div>
                    ${emp.bio ? `<div style="font-size:0.8rem; color:#475569; margin-top:4px;">${emp.bio}</div>` : ''}
                  </div>
                </div>
              </div>

              <div class="kpi-grid-4" style="margin-top:16px; margin-bottom:0;">
                <div class="kpi-card" style="padding:12px 14px;">
                  <span class="kpi-label">Leads Converted</span>
                  <div style="font-size:1.15rem; font-weight:800;">${emp.leadsConverted} / ${emp.leadsTotal}</div>
                </div>
                <div class="kpi-card" style="padding:12px 14px;">
                  <span class="kpi-label">Tasks Completed</span>
                  <div style="font-size:1.15rem; font-weight:800;">${emp.tasksCompleted} / ${emp.tasksTotal}</div>
                </div>
                <div class="kpi-card" style="padding:12px 14px;">
                  <span class="kpi-label">Client Engagement</span>
                  <div style="font-size:1.15rem; font-weight:800;">${emp.meetingMinutes} mins</div>
                </div>
                <div class="kpi-card" style="padding:12px 14px;">
                  <span class="kpi-label">Revenue Generated</span>
                  <div style="font-size:1.15rem; font-weight:800; color:#be185d;">${formatCurrency(emp.revenue)}</div>
                </div>
              </div>
            </div>
          `;
        })
        .join('')
    : `<p style="color:#64748b; font-size:0.88rem;">No marketing employees onboarded yet. New accounts are provisioned by the CEO.</p>`;

  container.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
      <div>
        <h2 style="font-size:1.15rem; font-weight:700; color:#0f172a;">Marketing Team Directory & Workload</h2>
        <p style="font-size:0.83rem; color:#64748b;">Monitor team member capacity, lead conversions, and field activity (accounts provisioned by CEO)</p>
      </div>
    </div>

    <div>${cardsHtml}</div>
  `;
};