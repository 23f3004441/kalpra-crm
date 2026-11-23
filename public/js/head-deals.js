window.renderHeadDeals = async function (container, token) {
  let stageFilter = '';
  let ownerFilter = '';

  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

  async function loadDeals() {
    const res = await fetch('/api/head/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    const { summary, employeeMetrics, allDeals } = data;

    const filteredDeals = allDeals.filter((d) => {
      if (stageFilter && d.stage !== stageFilter) return false;
      if (ownerFilter && String(d.owner_id) !== String(ownerFilter)) return false;
      return true;
    });

    const empOptions = employeeMetrics
      .map((e) => `<option value="${e.id}" ${String(ownerFilter) === String(e.id) ? 'selected' : ''}>${e.name}</option>`)
      .join('');

    const rowsHtml = filteredDeals.length
      ? filteredDeals
          .map(
            (d) => `
          <tr>
            <td>
              <div class="lead-primary-name">${d.title}</div>
              <div class="lead-subtext">${d.client_name}${d.company_name ? ' • ' + d.company_name : ''}</div>
            </td>
            <td style="font-weight:600; color:#0f172a;">${d.owner_name || 'Team'}</td>
            <td style="font-weight:800; color:#be185d;">${formatCurrency(d.amount)}</td>
            <td>
              <select class="toolbar-select" style="padding:5px 9px; font-size:0.78rem;" data-deal-stage-id="${d.id}">
                <option value="PROPOSAL_SENT" ${d.stage === 'PROPOSAL_SENT' ? 'selected' : ''}>Proposal Sent</option>
                <option value="IN_NEGOTIATION" ${d.stage === 'IN_NEGOTIATION' ? 'selected' : ''}>In Negotiation</option>
                <option value="WON" ${d.stage === 'WON' ? 'selected' : ''}>Closed Won</option>
                <option value="LOST" ${d.stage === 'LOST' ? 'selected' : ''}>Lost</option>
              </select>
            </td>
            <td style="color:#64748b; font-size:0.84rem;">${d.closed_date}</td>
          </tr>
        `
          )
          .join('')
      : `
        <tr>
          <td colspan="5" style="text-align:center; padding:32px; color:#64748b;">
            No deals found for this filter.
          </td>
        </tr>
      `;

    const maxEmpRev = Math.max(...employeeMetrics.map((e) => e.revenue), 1);
    const breakdownHtml = employeeMetrics
      .map((emp) => {
        const pct = Math.round((emp.revenue / maxEmpRev) * 100);
        return `
          <div style="margin-bottom:14px;">
            <div style="display:flex; justify-content:space-between; font-size:0.84rem; font-weight:600; margin-bottom:4px;">
              <span>${emp.name} (${emp.designation || 'Executive'})</span>
              <span style="color:#be185d;">${formatCurrency(emp.revenue)}</span>
            </div>
            <div style="width:100%; height:9px; background:#f1f5f9; border-radius:999px; overflow:hidden;">
              <div style="width:${pct}%; height:100%; background:#be185d; border-radius:999px;"></div>
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="kpi-grid-4" style="grid-template-columns: repeat(3, 1fr);">
        <div class="kpi-card">
          <span class="kpi-label">Closed Won Revenue</span>
          <div class="kpi-value" style="color:#be185d;">${formatCurrency(summary.totalRevenue)}</div>
          <span class="kpi-sub">Verified & Synced to CEO View</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Active Pipeline Value</span>
          <div class="kpi-value">${formatCurrency(summary.pipelineValue)}</div>
          <span class="kpi-sub">In Negotiation & Proposal Stages</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Total Deals Tracked</span>
          <div class="kpi-value">${allDeals.length}</div>
          <span class="kpi-sub">${allDeals.filter((d) => d.stage === 'WON').length} Won Deals</span>
        </div>
      </div>

      <div class="sub-card" style="margin-bottom:22px;">
        <h3>Revenue Contribution by Team Member</h3>
        ${breakdownHtml}
      </div>

      <div class="leads-toolbar">
        <div class="leads-filters">
          <select id="dealStageFilter" class="toolbar-select">
            <option value="" ${stageFilter === '' ? 'selected' : ''}>All Deal Stages</option>
            <option value="WON" ${stageFilter === 'WON' ? 'selected' : ''}>Closed Won</option>
            <option value="IN_NEGOTIATION" ${stageFilter === 'IN_NEGOTIATION' ? 'selected' : ''}>In Negotiation</option>
            <option value="PROPOSAL_SENT" ${stageFilter === 'PROPOSAL_SENT' ? 'selected' : ''}>Proposal Sent</option>
            <option value="LOST" ${stageFilter === 'LOST' ? 'selected' : ''}>Lost</option>
          </select>
          <select id="dealOwnerFilter" class="toolbar-select">
            <option value="">All Employees</option>
            ${empOptions}
          </select>
        </div>
      </div>

      <div class="table-card">
        <table class="crm-table">
          <thead>
            <tr>
              <th>Deal & Client</th>
              <th>Owner</th>
              <th>Deal Value</th>
              <th>Stage</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;

    document.getElementById('dealStageFilter').addEventListener('change', (e) => {
      stageFilter = e.target.value;
      loadDeals();
    });

    document.getElementById('dealOwnerFilter').addEventListener('change', (e) => {
      ownerFilter = e.target.value;
      loadDeals();
    });

    container.querySelectorAll('[data-deal-stage-id]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        await fetch(`/api/head/deals/${sel.dataset.dealStageId}/stage`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ stage: sel.value }),
        });
        loadDeals();
      });
    });
  }

  await loadDeals();
};