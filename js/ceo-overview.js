window.renderCeoOverview = async function (container, token) {
  let mapInstance = null;
  let routePolyline = null;
  let markersById = {};
  let autoRefreshTimer = null;

  function formatCurrency(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  }

  function timeAgo(isoStr) {
    if (!isoStr) return 'No GPS ping yet';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000));
    if (diffSec < 60) return 'Live just now';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `Seen ${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    return `Seen ${hrs}h ago`;
  }

  function isLiveNow(isoStr) {
    if (!isoStr) return false;
    return Date.now() - new Date(isoStr).getTime() < 3 * 60 * 1000;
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
        <div id="ceoLeadModalAlert" class="modal-alert"></div>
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
              <label>
                <span>Mobile Contact *</span>
                <span class="char-counter" id="clContactCounter">0/10 digits</span>
              </label>
              <input
                type="tel"
                id="clContact"
                placeholder="10-digit mobile"
                maxlength="10"
                inputmode="numeric"
                required
              />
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
          <button type="submit" class="btn-primary" id="ceoLeadSubmitBtn">Save & Assign Lead</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const contactInput = document.getElementById('clContact');
    const counter = document.getElementById('clContactCounter');
    const alertBox = document.getElementById('ceoLeadModalAlert');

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

    document.getElementById('closeCeoLeadBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('ceoAddLeadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.style.display = 'none';

      const cleanContact = contactInput.value.replace(/\D/g, '').trim();
      if (cleanContact.length !== 10) {
        alertBox.textContent = 'Mobile number must be exactly 10 digits.';
        alertBox.className = 'modal-alert error';
        contactInput.focus();
        return;
      }

      const submitBtn = document.getElementById('ceoLeadSubmitBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';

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
          contact: cleanContact,
          approach: document.getElementById('clApproach').value,
          status: 'NEW',
          initial_note: document.getElementById('clNote').value,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alertBox.textContent = err.message || 'Failed to add lead.';
        alertBox.className = 'modal-alert error';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save & Assign Lead';
        return;
      }

      modal.remove();
      await loadCeoDashboard();
    });
  }

  async function refreshLiveMap() {
    if (!window.L) return;
    const locRes = await fetch('/api/location/live', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!locRes.ok) return;

    const { team, routesByUser } = await locRes.json();
    const mapBox = document.getElementById('ceoLiveMap');
    if (!mapBox) return;

    if (!mapInstance) {
      mapInstance = L.map('ceoLiveMap').setView([17.4399, 78.3908], 12); // Hyderabad default center
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(mapInstance);
    }

    // Clear old markers
    Object.values(markersById).forEach((m) => m.remove());
    markersById = {};

    const bounds = [];

    team.forEach((member) => {
      if (typeof member.last_lat !== 'number' || typeof member.last_lng !== 'number') return;

      const live = isLiveNow(member.last_location_at);
      const pinColor = live ? '#a855f7' : '#7e6b9c';
      const initials = (member.name || 'U')
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

      const customIcon = L.divIcon({
        className: 'custom-gps-pin',
        html: `
          <div style="
            background:${pinColor};
            color:#fff;
            width:34px;
            height:34px;
            border-radius:50%;
            border:3px solid #fff;
            box-shadow:0 3px 10px rgba(0,0,0,0.28);
            display:flex;
            align-items:center;
            justify-content:center;
            font-weight:800;
            font-size:12px;
          ">${initials}</div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });

      const marker = L.marker([member.last_lat, member.last_lng], { icon: customIcon }).addTo(mapInstance);
      marker.bindPopup(`
        <div style="min-width:160px;">
          <strong style="font-size:0.92rem; color:#0f172a;">${member.name}</strong><br/>
          <span style="font-size:0.78rem; color:#64748b;">${member.designation || member.role}</span><br/>
          <span style="font-size:0.76rem; font-weight:700; color:${live ? '#047857' : '#64748b'};">
            ● ${timeAgo(member.last_location_at)}
          </span>
        </div>
      `);

      marker.on('click', () => {
        drawMemberRoute(member.id, routesByUser);
      });

      markersById[member.id] = marker;
      bounds.push([member.last_lat, member.last_lng]);
    });

    if (bounds.length > 0) {
      mapInstance.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
    }

    // Store latest routesByUser on window for "Locate on Map" buttons
    window._kalpraRoutesByUser = routesByUser;
  }

  function drawMemberRoute(memberId, routesByUser) {
    if (!mapInstance || !window.L) return;
    if (routePolyline) {
      routePolyline.remove();
      routePolyline = null;
    }

    const pts = (routesByUser || window._kalpraRoutesByUser || {})[memberId] || [];
    if (pts.length > 1) {
      const latLngs = pts.map((p) => [p[0], p[1]]);
      routePolyline = L.polyline(latLngs, {
        color: '#a855f7',
        weight: 4,
        opacity: 0.85,
        dashArray: '6, 6',
      }).addTo(mapInstance);
    }
  }

  function renderMemberCard(member) {
    const initials = (member.name || 'U')
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const isHead = member.role === 'MARKETING_HEAD';
    const hasGps = typeof member.last_lat === 'number' && typeof member.last_lng === 'number';
    const live = isLiveNow(member.last_location_at);

    return `
      <div class="schedule-card" data-ceo-inspect="${member.id}" style="cursor:pointer; ${member.is_active ? '' : 'opacity:0.6;'}">
        <div class="schedule-card-top">
          <div style="display:flex; align-items:center; gap:14px;">
            <div style="width:48px; height:48px; border-radius:50%; background:linear-gradient(135deg, #fce7f3, #f3e8ff); border:1.5px solid #e9d5ff; color:var(--accent-violet); font-weight:800; display:flex; align-items:center; justify-content:center; overflow:hidden; flex-shrink:0;">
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
                <span class="lead-status-pill ${live ? 'lead-badge-converted' : 'lead-badge-new'}">
                  📍 ${timeAgo(member.last_location_at)}
                </span>
              </div>
              <div style="font-size:0.82rem; color:#64748b; margin-top:2px;">
                ${member.email} • <span style="color:var(--accent-primary); font-weight:600;">Click to inspect proofs, reports & progress ›</span>
              </div>
            </div>
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${
              hasGps
                ? `<button type="button" class="btn-outline-pink" data-locate-member="${member.id}">📍 Locate on Map</button>`
                : ''
            }
            <button type="button" class="btn-outline-pink" data-ceo-toggle="${member.id}">
              ${member.is_active ? 'Deactivate' : 'Activate'}
            </button>
          </div>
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
            <div style="font-size:1.15rem; font-weight:800; color:#059669;">${formatCurrency(member.revenue)}</div>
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
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
        <div>
          <h2 style="font-size:1.18rem; font-weight:800; color:#0f172a;">Kalpra Tech — Live Field Map & Team Directory</h2>
          <p style="font-size:0.83rem; color:#64748b;">Real-time employee GPS tracking, today's field route trails, and full member progress</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn-outline-pink" id="ceoAddLeadBtn">+ Add Lead</button>
          <button type="button" class="btn-primary" style="width:auto; margin-top:0;" id="ceoAddUserBtn">+ Add Head / Employee</button>
        </div>
      </div>

      <!-- Live GPS Field Tracking Map -->
      <div class="sub-card" style="margin-bottom:24px; padding:16px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
          <div style="font-weight:700; font-size:0.96rem; color:#0f172a;">
            📍 Live Employee Field Tracking & Today's Route Trail
          </div>
          <button type="button" class="btn-outline-pink" id="refreshMapBtn">↻ Refresh GPS</button>
        </div>
        <div id="ceoLiveMap" class="ceo-live-map"></div>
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

    mapInstance = null;
    await refreshLiveMap();

    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    autoRefreshTimer = setInterval(() => {
      if (document.getElementById('ceoLiveMap')) {
        refreshLiveMap();
      } else {
        clearInterval(autoRefreshTimer);
      }
    }, 30000);

    document.getElementById('refreshMapBtn').addEventListener('click', refreshLiveMap);
    document.getElementById('ceoAddUserBtn').addEventListener('click', openAddUserModal);
    document.getElementById('ceoAddLeadBtn').addEventListener('click', () =>
      openCeoAddLeadModal([...(employeeMetrics || []), ...(headMetrics || [])])
    );

    // Locate on Map button
    container.querySelectorAll('[data-locate-member]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.locateMember;
        const marker = markersById[id];
        if (marker && mapInstance) {
          document.getElementById('ceoLiveMap').scrollIntoView({ behavior: 'smooth', block: 'center' });
          mapInstance.setView(marker.getLatLng(), 15);
          marker.openPopup();
          drawMemberRoute(id);
        }
      });
    });

    // Click any Head or Employee card to inspect full details & proofs
    container.querySelectorAll('[data-ceo-inspect]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-ceo-toggle]') || e.target.closest('[data-locate-member]')) return;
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
