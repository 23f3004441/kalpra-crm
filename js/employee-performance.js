window.renderEmployeePerformance = async function (container, token) {
  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

  function openNewDealModal() {
    const existing = document.getElementById('newDealModal');
    if (existing) existing.remove();

    const todayIso = new Date().toISOString().split('T')[0];

    const modal = document.createElement('div');
    modal.id = 'newDealModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 480px;">
        <div class="modal-header">
          <h3>Log Deal / Closed Revenue</h3>
          <button type="button" class="note-delete" id="closeDealModalBtn">✕</button>
        </div>
        <form id="createDealForm">
          <div class="form-group">
            <label>Deal / Package Title *</label>
            <input type="text" id="dealTitle" placeholder="e.g., Enterprise CRM Annual Plan" required />
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Client Name *</label>
              <input type="text" id="dealClient" placeholder="e.g., Arjun Mehta" required />
            </div>
            <div class="form-group">
              <label>Company Name</label>
              <input type="text" id="dealCompany" placeholder="e.g., Apex Retail Pvt Ltd" />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Deal Value (₹) *</label>
              <input type="number" id="dealAmount" min="1" placeholder="e.g., 95000" required />
            </div>
            <div class="form-group">
              <label>Deal Stage *</label>
              <select id="dealStage">
                <option value="WON" selected>Closed Won (Counts in Revenue)</option>
                <option value="IN_NEGOTIATION">In Negotiation (Pipeline)</option>
                <option value="PROPOSAL_SENT">Proposal Sent (Pipeline)</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Date *</label>
            <input type="date" id="dealDate" value="${todayIso}" required />
          </div>
          <div class="form-group">
            <label>Deal Notes (Optional)</label>
            <input type="text" id="dealNotes" placeholder="Contract duration or billing summary..." />
          </div>
          <button type="submit" class="btn-primary">Save Deal</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('closeDealModalBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('createDealForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/performance/deals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: document.getElementById('dealTitle').value,
          client_name: document.getElementById('dealClient').value,
          company_name: document.getElementById('dealCompany').value,
          amount: document.getElementById('dealAmount').value,
          stage: document.getElementById('dealStage').value,
          closed_date: document.getElementById('dealDate').value,
          notes: document.getElementById('dealNotes').value,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'Failed to save deal.');
        return;
      }

      modal.remove();
      await loadPerformance();
    });
  }

  async function loadPerformance() {
    const res = await fetch('/api/performance', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    const { kpis, monthlyTrend, funnel, deals } = data;

    const maxMonthRev = Math.max(...monthlyTrend.map((m) => m.revenue), 1);

    const barsHtml = monthlyTrend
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

    const stageLabels = {
      WON: { label: 'Closed Won', cls: 'lead-badge-converted' },
      IN_NEGOTIATION: { label: 'In Negotiation', cls: 'lead-badge-meeting' },
      PROPOSAL_SENT: { label: 'Proposal Sent', cls: 'lead-badge-followup' },
      LOST: { label: 'Lost', cls: 'lead-badge-lost' },
    };

    const dealsRowsHtml = deals.length
      ? deals
          .map((d) => {
            const st = stageLabels[d.stage] || { label: d.stage, cls: 'lead-badge-new' };
            return `
              <tr>
                <td>
                  <div class="lead-primary-name">${d.title}</div>
                  <div class="lead-subtext">${d.client_name}${d.company_name ? ' • ' + d.company_name : ''}</div>
                </td>
                <td style="font-weight:700; color:#0f172a;">${formatCurrency(d.amount)}</td>
                <td><span class="lead-status-pill ${st.cls}">${st.label}</span></td>
                <td style="color:#64748b; font-size:0.84rem;">${d.closed_date}</td>
              </tr>
            `;
          })
          .join('')
      : `
        <tr>
          <td colspan="4" style="text-align:center; padding:28px; color:#64748b;">
            No deals logged yet. Click <strong>+ Log Deal</strong> to record closed revenue.
          </td>
        </tr>
      `;

    const totalFunnel = Math.max(kpis.totalLeads, 1);
    const funnelItems = [
      { label: 'New Leads', count: funnel.NEW, color: 'linear-gradient(90deg, #f9a8d4, #f472b6)' },
      { label: 'Approached', count: funnel.APPROACHED, color: 'linear-gradient(90deg, #d8b4fe, #a855f7)' },
      { label: 'Follow-Up', count: funnel.FOLLOW_UP, color: 'linear-gradient(90deg, #f472b6, #ec4899)' },
      { label: 'Meeting Scheduled', count: funnel.MEETING_SCHEDULED, color: 'linear-gradient(90deg, #a78bfa, #7c3aed)' },
      { label: 'Converted', count: funnel.CONVERTED, color: 'linear-gradient(90deg, #34d399, #10b981)' },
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

    container.innerHTML = `
      <!-- Top Action Header -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
        <div>
          <h2 style="font-size:1.15rem; font-weight:700; color:#0f172a;">Performance & Revenue Analytics</h2>
          <p style="font-size:0.83rem; color:#64748b;">Real-time metrics synced automatically with Marketing Head & CEO dashboards</p>
        </div>
        <button type="button" class="btn-primary" style="width:auto; margin-top:0;" id="openNewDealBtn">
          + Log Deal / Revenue
        </button>
      </div>

      <!-- 4 Executive KPI Cards -->
      <div class="kpi-grid-4">
        <div class="kpi-card">
          <span class="kpi-label">Overall Success Rate</span>
          <div class="kpi-value">${kpis.successRate}%</div>
          <span class="kpi-sub">Leads: ${kpis.leadConversionRate}% • Tasks: ${kpis.taskCompletionRate}%</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Total Revenue Closed</span>
          <div class="kpi-value" style="color:#059669;">${formatCurrency(kpis.totalRevenue)}</div>
          <span class="kpi-sub">${kpis.wonCount} Closed Won Deals</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Active Pipeline Value</span>
          <div class="kpi-value">${formatCurrency(kpis.pipelineValue)}</div>
          <span class="kpi-sub">${kpis.convertedLeads} / ${kpis.totalLeads} Leads Converted</span>
        </div>

        <div class="kpi-card">
          <span class="kpi-label">Task & Meeting Execution</span>
          <div class="kpi-value">${kpis.completedTasks} / ${kpis.totalTasks}</div>
          <span class="kpi-sub">⏱ ${kpis.totalMeetingMinutes} mins client engagement</span>
        </div>
      </div>

      <!-- Middle Charts: 6-Month Revenue Progress | Lead Funnel -->
      <div class="home-bottom-grid" style="margin-bottom:22px;">
        <div class="sub-card">
          <h3>Monthly Revenue Progress (Last 6 Months)</h3>
          <div class="bar-chart-box">${barsHtml}</div>
        </div>

        <div class="sub-card">
          <h3>Lead Pipeline Conversion Funnel</h3>
          ${funnelHtml}
        </div>
      </div>

      <!-- Bottom Ledger: Deals & Revenue History -->
      <div class="sub-card">
        <h3>Deals & Revenue Ledger</h3>
        <div class="table-card">
          <table class="crm-table">
            <thead>
              <tr>
                <th>Deal & Client</th>
                <th>Amount</th>
                <th>Stage</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>${dealsRowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('openNewDealBtn').addEventListener('click', openNewDealModal);
  }

  await loadPerformance();
};