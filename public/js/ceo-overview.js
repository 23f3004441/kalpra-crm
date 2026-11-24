window.renderCeoOverview = async function (container, token) {
  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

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

  function openCeoAddLeadModal(allMembers) {
    const existing = document.getElementById('ceoAddLeadModal');
    if (existing) existing.remove();

    const memberOptions = allMembers
      .filter((m) => m.is_active)
      .map(
        (m) =>
          `<option value="${m.id}">${m.name} (${m.role === 'MARKETING_HEAD' ? 'Marketing Head' : 'Employee'})</option>`
      )
      .join('');

    const modal = document.createElement('div');
    modal.id = 'ceoAddLeadModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 500px;">
        <div class="modal-header">
          <h3>Add & Assign New Lead</h3>
          <button type="button" class="note-delete" id="closeCeoLeadBtn">✕</button>
        </div>
        <form id="ceoAddLeadForm">
          <div class="form-group">
            <label>Assign To *</label>
            <select id="clAssignTo" required>${memberOptions}</select>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Client / Lead Name *</label>
              <input type="text" id="clName" placeholder="e.g., Vikramaditya Rao" required />
            </div>
            <div class="form-group">
              <label>Company Name</label>
              <input type="text" id="clCompany" placeholder="e.g., Deccan Infra" />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Designation</label>
              <input type="text" id="clDesignation" placeholder="e.g., Managing Director" />
            </div>
            <div class="form-group">
              <label>Area / Locality *</label>
              <input type="text" id="clArea" placeholder="e.g., Jubilee Hills" required />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Contact *</label>
              <input type="text" id="clContact" placeholder="e.g., 9848011223" required />
            </div>
            <div class="form-group">
              <label>Approach</label>
              <select id="clApproach">
                <option value="Call">Call</option>
                <option value="In-Person Visit">In-Person Visit</option>
                <option value="Email">Email</option>
                <option value="LinkedIn">LinkedIn</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Executive Note (Optional)</label>
            <input type="text" id="clNote" placeholder="Priority client referral from CEO..." />
          </div>
          <button type="submit" class="btn-primary">Save & Assign Lead</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('closeCeoLeadBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('ceoAddLeadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          assigned_to_id: document.getElementById('clAssignTo').value,
          name: document.getElementById('clName').value,
          company_name: document.getElementById('clCompany').value,
          designation: document.getElementById('clDesignation').value,
          area: document.getElementById('clArea').value,
          contact: document.getElementById('clContact').value,
          approach: document.getElementById('clApproach').value,
          status: 'NEW',
          initial_note: document.getElementById('clNote').value,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.message || 'Failed to add lead.');
        return;
      }

      modal.remove();
      await loadCeoDashboard();
    });
  }

  function renderMemberCard(member) {
    const initials = (member.name || 'U')
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const isHead = member.role === 'MARKETING_HEAD';

    return `
      <div class="schedule-card" data-ceo-inspect="${member.id}" style="cursor:pointer; ${member.is_active ? '' : 'opacity:0.6;'}">
        <div class="schedule-card-top">
          <div style="display:flex; align-items:center; gap:14px;">
            <div style="width:48px; height:48px; border-radius:50%; background:#fdf2f8; border:1px solid #fbcfe8; color:#be185d; font-weight:800; display:flex; align-items:center; justify-content:center; overflow:hidden;">
              ${
                member.avatar_url
                  ? `<img src="${member.avatar_url}" style="width:100%; height:100%; object-fit:cover;" />`
                  : initials
              }
            </div>
            <div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <h4 style="font-size:1rem; font-weight:700; color:#0f172a;">${member.name}</h4>
                <span class="role-badge">${member.designation || (isHead ? 'Head of Marketing' : 'Marketing Executive')}</span>
                <span class="lead-status-pill ${member.is_active ? 'lead-badge-converted' : 'lead-badge-lost'}">
                  ${member.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div style="font-size:0.82rem; color:#64748b; margin-top:2px;">
                ${member.email} • <span style="color:#be185d; font-weight:600;">Click to inspect proofs, reports & progress ›</span>
              </div>
            </div>
          </div>

          <button type="button" class="btn-outline-pink" data-ceo-toggle="${member.id}">
            ${member.is_active ? 'Deactivate' : 'Activate'}
          </button>
        </div>

        <div class="kpi-grid-4" style="margin-top:16px; margin-bottom:0;">
          <div class="kpi-card" style="padding:12px 14px;">
            <span class="kpi-label">${isHead ? 'Items Assigned Out' : 'Leads Converted'}</span>
            <div style="font-size:1.15rem; font-weight:800;">
              ${isHead ? member.assignedByCount : `${member.leadsConverted} / ${member.leadsTotal}`}
            </div>
          </div>
          <div class="kpi-card" style="padding:12px 14px;">
            <span class="kpi-label">Tasks & Proofs</span>
            <div style="font-size:1.15rem; font-weight:800;">${member.tasksCompleted} / ${member.tasksTotal}</div>
          </div>
          <div class="kpi-card" style="padding:12px 14px;">
            <span class="kpi-label">Client Engagement</span>
            <div style="font-size:1.15rem; font-weight:800;">${member.meetingMinutes} mins</div>
          </div>
          <div class="kpi-card" style="padding:12px 14px;">
            <span class="kpi-label">Revenue Closed</span>
            <div style="font-size:1.15rem; font-weight:800; color:#be185d;">${formatCurrency(member.revenue)}</div>
          </div>
        </div>
      </div>
    `;
  }

  async function loadCeoDashboard() {
    const res = await fetch('/api/head/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { headMetrics, employeeMetrics } = await res.json();

    const headsListHtml = (headMetrics || []).length
      ? headMetrics.map(renderMemberCard).join('')
      : `<p style="color:#64748b; font-size:0.86rem;">No Marketing Heads registered yet.</p>`;

    const employeesListHtml = (employeeMetrics || []).length
      ? employeeMetrics.map(renderMemberCard).join('')
      : `<p style="color:#64748b; font-size:0.86rem;">No Marketing Employees registered yet.</p>`;

    container.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:22px;">
        <div>
          <h2 style="font-size:1.18rem; font-weight:800; color:#0f172a;">Kalpra Tech — Team & Leadership Directory</h2>
          <p style="font-size:0.83rem; color:#64748b;">Click any Marketing Head or Employee to view all their uploaded proofs, reports, leads, and progress</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn-outline-pink" id="ceoAddLeadBtn">+ Add Lead</button>
          <button type="button" class="btn-primary" style="width:auto; margin-top:0;" id="ceoAddUserBtn">+ Add Head / Employee</button>
        </div>
      </div>

      <h3 style="font-size:1rem; font-weight:700; color:#0f172a; margin-bottom:12px;">
        Marketing Heads (${(headMetrics || []).length})
      </h3>
      <div style="margin-bottom:26px;">${headsListHtml}</div>

      <h3 style="font-size:1rem; font-weight:700; color:#0f172a; margin-bottom:12px;">
        Marketing Employees (${(employeeMetrics || []).length})
      </h3>
      <div>${employeesListHtml}</div>
    `;

    document.getElementById('ceoAddUserBtn').addEventListener('click', openAddUserModal);
    document.getElementById('ceoAddLeadBtn').addEventListener('click', () =>
      openCeoAddLeadModal([...(employeeMetrics || []), ...(headMetrics || [])])
    );

    // Click any Head or Employee card to inspect full details & proofs
    container.querySelectorAll('[data-ceo-inspect]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-ceo-toggle]')) return;
        window.openMemberProgressModal(card.dataset.ceoInspect, token);
      });
    });

    // Toggle Active/Inactive status
    container.querySelectorAll('[data-ceo-toggle]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        await fetch(`/api/head/users/${btn.dataset.ceoToggle}/toggle`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
        loadCeoDashboard();
      });
    });
  }

  await loadCeoDashboard();
};