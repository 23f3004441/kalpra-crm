window.renderEmployeeLeads = async function (container, token) {
  let searchQuery = '';
  let selectedArea = '';
  let selectedStatus = '';

  const statusMeta = {
    NEW: { label: 'New Lead', cls: 'lead-badge-new' },
    APPROACHED: { label: 'Approached', cls: 'lead-badge-approached' },
    FOLLOW_UP: { label: 'Follow-Up', cls: 'lead-badge-followup' },
    MEETING_SCHEDULED: { label: 'Meeting Scheduled', cls: 'lead-badge-meeting' },
    CONVERTED: { label: 'Converted', cls: 'lead-badge-converted' },
    LOST: { label: 'Lost', cls: 'lead-badge-lost' },
  };

  function openNewLeadModal() {
    const existing = document.getElementById('newLeadModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'newLeadModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 500px;">
        <div class="modal-header">
          <h3>Add New Lead</h3>
          <button type="button" class="note-delete" id="closeNewLeadBtn">✕</button>
        </div>
        <div id="leadModalAlert" class="modal-alert"></div>
        <form id="createLeadForm">
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Client / Lead Name *</label>
              <input type="text" id="leadName" placeholder="e.g., Vikram Rao" required />
            </div>
            <div class="form-group">
              <label>Company Name</label>
              <input type="text" id="leadCompany" placeholder="e.g., Horizon Tech" />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Designation</label>
              <input type="text" id="leadDesignation" placeholder="e.g., Marketing Manager" />
            </div>
            <div class="form-group">
              <label>Area / Locality *</label>
              <input type="text" id="leadArea" placeholder="e.g., Madhapur, Secunderabad" required />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>
                <span>Mobile Number *</span>
                <span class="char-counter" id="leadContactCounter">0/10 digits</span>
              </label>
              <input
                type="tel"
                id="leadContact"
                placeholder="10-digit mobile number"
                maxlength="10"
                inputmode="numeric"
                required
              />
            </div>
            <div class="form-group">
              <label>Approach Channel</label>
              <select id="leadApproach">
                <option value="Call">Call</option>
                <option value="In-Person Visit">In-Person Visit</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Email">Email</option>
                <option value="LinkedIn">LinkedIn</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Initial Status</label>
            <select id="leadStatus">
              <option value="NEW" selected>New Lead</option>
              <option value="APPROACHED">Approached</option>
              <option value="FOLLOW_UP">Follow-Up</option>
              <option value="MEETING_SCHEDULED">Meeting Scheduled</option>
              <option value="CONVERTED">Converted</option>
            </select>
          </div>
          <div class="form-group">
            <label>Initial Note (Optional)</label>
            <input type="text" id="leadInitialNote" placeholder="Key requirement or conversation summary..." />
          </div>
          <button type="submit" class="btn-primary" id="saveLeadSubmitBtn">Save Lead</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const contactInput = document.getElementById('leadContact');
    const counter = document.getElementById('leadContactCounter');
    const alertBox = document.getElementById('leadModalAlert');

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

    document.getElementById('closeNewLeadBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('createLeadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.style.display = 'none';

      const cleanContact = contactInput.value.replace(/\D/g, '').trim();
      if (cleanContact.length !== 10) {
        alertBox.textContent = 'Mobile number must be exactly 10 digits (cannot exceed 10 digits).';
        alertBox.className = 'modal-alert error';
        contactInput.focus();
        return;
      }

      const saveBtn = document.getElementById('saveLeadSubmitBtn');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: document.getElementById('leadName').value,
          company_name: document.getElementById('leadCompany').value,
          designation: document.getElementById('leadDesignation').value,
          area: document.getElementById('leadArea').value,
          contact: cleanContact,
          approach: document.getElementById('leadApproach').value,
          status: document.getElementById('leadStatus').value,
          initial_note: document.getElementById('leadInitialNote').value,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alertBox.textContent = err.message || 'Failed to save lead.';
        alertBox.className = 'modal-alert error';
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Lead';
        return;
      }

      modal.remove();
      await loadLeads();
    });
  }

  async function openLeadNotesDrawer(leadId) {
    const existing = document.getElementById('leadDrawerBackdrop');
    if (existing) existing.remove();

    const res = await fetch(`/api/leads/${leadId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const { lead, notes } = await res.json();

    const isHeadAssigned = lead.assigned_by_role === 'MARKETING_HEAD';

    const notesListHtml = notes.length
      ? notes
          .map(
            (n) => `
          <div class="drawer-note-card">
            <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:#64748b; margin-bottom:4px;">
              <strong>${n.author_name}</strong>
              <span>${new Date(n.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>
            <div style="font-size:0.88rem; color:#0f172a;">${n.content}</div>
          </div>
        `
          )
          .join('')
      : `<p style="color:#64748b; font-size:0.86rem;">No notes recorded for ${lead.name} yet.</p>`;

    const backdrop = document.createElement('div');
    backdrop.id = 'leadDrawerBackdrop';
    backdrop.className = 'drawer-backdrop';
    backdrop.innerHTML = `
      <aside class="drawer-panel">
        <div class="drawer-header">
          <div>
            <div style="display:flex; align-items:center; gap:8px;">
              <h3 style="font-size:1.15rem; font-weight:700; color:#0f172a;">${lead.name}</h3>
              ${isHeadAssigned ? '<span class="assigned-head-pill">Assigned by Head</span>' : ''}
            </div>
            <div style="font-size:0.82rem; color:#64748b; margin-top:2px;">
              ${lead.designation ? lead.designation + ' • ' : ''}${lead.company_name || 'Independent Client'}
            </div>
          </div>
          <button type="button" class="note-delete" id="closeDrawerBtn">✕</button>
        </div>

        <div class="drawer-meta-grid">
          <div><span>Area</span><strong>${lead.area}</strong></div>
          <div><span>Contact</span><strong>${lead.contact}</strong></div>
        </div>

        <div class="modal-grid-2" style="margin-bottom: 18px;">
          <div class="form-group" style="margin-bottom:0;">
            <label>Pipeline Status</label>
            <select id="drawerStatusSelect">
              <option value="NEW" ${lead.status === 'NEW' ? 'selected' : ''}>New Lead</option>
              <option value="APPROACHED" ${lead.status === 'APPROACHED' ? 'selected' : ''}>Approached</option>
              <option value="FOLLOW_UP" ${lead.status === 'FOLLOW_UP' ? 'selected' : ''}>Follow-Up</option>
              <option value="MEETING_SCHEDULED" ${lead.status === 'MEETING_SCHEDULED' ? 'selected' : ''}>Meeting Scheduled</option>
              <option value="CONVERTED" ${lead.status === 'CONVERTED' ? 'selected' : ''}>Converted</option>
              <option value="LOST" ${lead.status === 'LOST' ? 'selected' : ''}>Lost</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label>Approach</label>
            <select id="drawerApproachSelect">
              <option value="Call" ${lead.approach === 'Call' ? 'selected' : ''}>Call</option>
              <option value="In-Person Visit" ${lead.approach === 'In-Person Visit' ? 'selected' : ''}>In-Person Visit</option>
              <option value="WhatsApp" ${lead.approach === 'WhatsApp' ? 'selected' : ''}>WhatsApp</option>
              <option value="Email" ${lead.approach === 'Email' ? 'selected' : ''}>Email</option>
              <option value="LinkedIn" ${lead.approach === 'LinkedIn' ? 'selected' : ''}>LinkedIn</option>
            </select>
          </div>
        </div>

        <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; flex:1; display:flex; flex-direction:column; overflow:hidden;">
          <h4 style="font-size:0.92rem; font-weight:700; color:#0f172a; margin-bottom:10px;">
            Lead Notes (${notes.length})
          </h4>
          <form class="note-form" id="addLeadNoteForm">
            <input type="text" id="leadNoteInput" placeholder="Add private note for ${lead.name}..." required />
            <button type="submit" class="btn-outline-pink">Save</button>
          </form>
          <div style="overflow-y:auto; flex:1; padding-right:4px;">
            ${notesListHtml}
          </div>
        </div>
      </aside>
    `;
    document.body.appendChild(backdrop);

    document.getElementById('closeDrawerBtn').addEventListener('click', () => backdrop.remove());
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.remove();
    });

    // Live update status or approach
    async function saveLeadChanges() {
      await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: document.getElementById('drawerStatusSelect').value,
          approach: document.getElementById('drawerApproachSelect').value,
        }),
      });
      await loadLeads();
    }

    document.getElementById('drawerStatusSelect').addEventListener('change', saveLeadChanges);
    document.getElementById('drawerApproachSelect').addEventListener('change', saveLeadChanges);

    // Add note to this specific lead
    document.getElementById('addLeadNoteForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('leadNoteInput');
      if (!input.value.trim()) return;
      await fetch(`/api/leads/${lead.id}/notes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content: input.value.trim() }),
      });
      await loadLeads();
      openLeadNotesDrawer(lead.id);
    });
  }

  async function loadLeads() {
    const params = new URLSearchParams();
    if (searchQuery) params.set('search', searchQuery);
    if (selectedArea) params.set('area', selectedArea);
    if (selectedStatus) params.set('status', selectedStatus);

    const res = await fetch(`/api/leads?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    const leads = data.leads || [];
    const areas = data.areas || [];

    const areaOptionsHtml = areas
      .map((a) => `<option value="${a}" ${selectedArea === a ? 'selected' : ''}>${a}</option>`)
      .join('');

    const rowsHtml = leads.length
      ? leads
          .map((lead) => {
            const st = statusMeta[lead.status] || { label: lead.status, cls: 'lead-badge-new' };
            const isHeadAssigned = lead.assigned_by_role === 'MARKETING_HEAD';
            return `
              <tr class="lead-row" data-lead-id="${lead.id}">
                <td>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span class="lead-primary-name">${lead.name}</span>
                    ${isHeadAssigned ? '<span class="assigned-head-pill">Assigned by Head</span>' : ''}
                  </div>
                  <div class="lead-subtext">
                    ${lead.designation ? lead.designation : ''}${lead.designation && lead.company_name ? ' • ' : ''}${lead.company_name || ''}
                  </div>
                </td>
                <td>
                  <div style="font-weight:600; font-size:0.86rem; color:#0f172a;">${lead.area}</div>
                  <div class="lead-subtext">${lead.contact}</div>
                </td>
                <td>
                  <span class="approach-tag">${lead.approach}</span>
                </td>
                <td>
                  <span class="lead-status-pill ${st.cls}">${st.label}</span>
                </td>
                <td style="text-align:right;">
                  <span class="notes-count-chip">Notes (${lead.notes_count || 0}) ›</span>
                </td>
              </tr>
            `;
          })
          .join('')
      : `
        <tr>
          <td colspan="5" style="text-align:center; padding:36px 16px; color:#64748b;">
            No leads found matching your filter. Click <strong>+ New Lead</strong> to add one.
          </td>
        </tr>
      `;

    // Render shell once if not present so typing in Search never loses cursor focus
    if (!container.querySelector('#leadsModuleRoot')) {
      container.innerHTML = `
        <div id="leadsModuleRoot">
          <div class="leads-toolbar">
            <div class="leads-filters">
              <input
                type="text"
                id="leadSearchInput"
                class="toolbar-input"
                placeholder="Search by name, company, or contact..."
                value="${searchQuery}"
              />
              <select id="leadAreaFilter" class="toolbar-select">
                <option value="">All Areas</option>
                ${areaOptionsHtml}
              </select>
              <select id="leadStatusFilter" class="toolbar-select">
                <option value="">All Statuses</option>
                <option value="NEW">New Lead</option>
                <option value="APPROACHED">Approached</option>
                <option value="FOLLOW_UP">Follow-Up</option>
                <option value="MEETING_SCHEDULED">Meeting Scheduled</option>
                <option value="CONVERTED">Converted</option>
                <option value="LOST">Lost</option>
              </select>
            </div>
            <button type="button" class="btn-primary" style="width:auto; margin-top:0;" id="openNewLeadBtn">
              + New Lead
            </button>
          </div>

          <div class="table-card">
            <table class="crm-table">
              <thead>
                <tr>
                  <th>Name & Designation</th>
                  <th>Area & Contact</th>
                  <th>Approach</th>
                  <th>Status</th>
                  <th style="text-align:right;">Notes</th>
                </tr>
              </thead>
              <tbody id="leadsTableBody">${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      `;

      let searchTimeout = null;
      document.getElementById('leadSearchInput').addEventListener('input', (e) => {
        searchQuery = e.target.value;
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(loadLeads, 200);
      });

      document.getElementById('leadAreaFilter').addEventListener('change', (e) => {
        selectedArea = e.target.value;
        loadLeads();
      });

      document.getElementById('leadStatusFilter').addEventListener('change', (e) => {
        selectedStatus = e.target.value;
        loadLeads();
      });

      document.getElementById('openNewLeadBtn').addEventListener('click', openNewLeadModal);
    } else {
      document.getElementById('leadsTableBody').innerHTML = rowsHtml;
      const areaSelect = document.getElementById('leadAreaFilter');
      areaSelect.innerHTML = `<option value="">All Areas</option>${areaOptionsHtml}`;
    }

    container.querySelectorAll('.lead-row').forEach((row) => {
      row.addEventListener('click', () => openLeadNotesDrawer(row.dataset.leadId));
    });
  }

  await loadLeads();
};