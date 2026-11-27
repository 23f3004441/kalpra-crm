window.renderEmployeeSettings = async function (container, token) {
  const themeSwatches = [
    { name: 'Pink & Lavender', primary: '#a855f7', hover: '#7c3aed', soft: '#faf5ff', border: '#e9d5ff', gradient: 'linear-gradient(135deg, #f472b6 0%, #a855f7 52%, #7c3aed 100%)' },
    { name: 'Baby Pink Rose', primary: '#ec4899', hover: '#db2777', soft: '#fdf2f8', border: '#fbcfe8', gradient: 'linear-gradient(135deg, #f9a8d4 0%, #ec4899 55%, #a855f7 100%)' },
    { name: 'Royal Violet', primary: '#7c3aed', hover: '#6d28d9', soft: '#f5f3ff', border: '#ddd6fe', gradient: 'linear-gradient(135deg, #c084fc 0%, #8b5cf6 55%, #6d28d9 100%)' },
    { name: 'Emerald Mint', primary: '#10b981', hover: '#059669', soft: '#ecfdf5', border: '#a7f3d0', gradient: 'linear-gradient(135deg, #34d399 0%, #059669 100%)' },
    { name: 'Sky Pastel', primary: '#0ea5e9', hover: '#0284c7', soft: '#f0f9ff', border: '#bae6fd', gradient: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)' },
    { name: 'Golden Peach', primary: '#f59e0b', hover: '#d97706', soft: '#fffbeb', border: '#fde68a', gradient: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)' },
  ];

  function applyThemeVars(hex) {
    const found = themeSwatches.find((s) => s.primary.toLowerCase() === (hex || '').toLowerCase()) || themeSwatches[0];
    document.documentElement.style.setProperty('--accent-primary', found.primary);
    document.documentElement.style.setProperty('--accent-hover', found.hover);
    document.documentElement.style.setProperty('--accent-soft', found.soft);
    document.documentElement.style.setProperty('--accent-border', found.border);
    if (found.gradient) {
      document.documentElement.style.setProperty('--accent-gradient', found.gradient);
    }
  }

  async function loadProfile() {
    const res = await fetch('/api/profile', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    const { user, stats } = data;

    applyThemeVars(user.accent_color);

    const initials = (user.name || 'U')
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const avatarHtml = user.avatar_url
      ? `<img src="${user.avatar_url}" alt="${user.name}" class="ig-avatar-img" />`
      : `<div class="ig-avatar-fallback">${initials}</div>`;

    const swatchesHtml = themeSwatches
      .map((sw) => {
        const isSelected = (user.accent_color || '#a855f7').toLowerCase() === sw.primary.toLowerCase();
        return `
          <button
            type="button"
            class="theme-swatch-btn ${isSelected ? 'active' : ''}"
            data-theme-hex="${sw.primary}"
          >
            <span class="swatch-dot" style="background:${sw.primary};"></span>
            <span>${sw.name}</span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <!-- Instagram-Style Executive Profile Header -->
      <div class="ig-profile-header">
        <div class="ig-avatar-wrapper">
          <div class="ig-avatar-ring">
            ${avatarHtml}
          </div>
          <label for="avatarFileInput" class="ig-change-photo-btn">Change Photo</label>
          <input type="file" id="avatarFileInput" accept="image/*" style="display:none;" />
        </div>

        <div class="ig-profile-info">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <h2 class="ig-username">${user.name}</h2>
            <span class="role-badge">${user.designation || user.role}</span>
          </div>
          <div style="font-size:0.84rem; color:#64748b; margin-top:2px;">${user.email} • Kalpra Tech</div>

          <!-- Instagram-Style 3-Stat Highlights Row -->
          <div class="ig-stats-row">
            <div class="ig-stat"><strong>${stats.leadsCount}</strong><span>Leads</span></div>
            <div class="ig-stat"><strong>${stats.tasksCompleted}</strong><span>Tasks Done</span></div>
            <div class="ig-stat"><strong>₹${Number(stats.revenue).toLocaleString('en-IN')}</strong><span>Revenue</span></div>
          </div>

          <p class="ig-bio-preview">
            ${user.bio ? user.bio : 'Add a short professional bio below to display on your Kalpra Tech profile.'}
          </p>
        </div>
      </div>

      <!-- Two-Column Settings Grid: Profile & Theme | Password Security -->
      <div class="home-bottom-grid" style="margin-top:24px;">
        <div class="sub-card">
          <h3>Edit Profile & Workspace Theme</h3>
          <div id="profileMsg" class="settings-alert" style="display:none;"></div>

          <form id="updateProfileForm">
            <div class="modal-grid-2">
              <div class="form-group">
                <label>Display Name</label>
                <input type="text" id="profName" value="${user.name}" required />
              </div>
              <div class="form-group">
                <label>Designation</label>
                <input type="text" id="profDesignation" value="${user.designation || ''}" placeholder="e.g., Marketing Executive" />
              </div>
            </div>

            <div class="form-group">
              <label>Bio / Focus Areas</label>
              <textarea
                id="profBio"
                rows="3"
                class="crm-textarea"
                placeholder="Write a short bio about your territory, key accounts, or goals..."
              >${user.bio || ''}</textarea>
            </div>

            <div class="form-group">
              <label>Workspace Accent Color</label>
              <div class="swatch-grid" id="swatchGrid">${swatchesHtml}</div>
            </div>

            <button type="submit" class="btn-primary">Save Profile Changes</button>
          </form>
        </div>

        <div class="sub-card">
          <h3>Security & Password Reset</h3>
          <p style="font-size:0.82rem; color:#64748b; margin-bottom:14px;">
            Update your Kalpra Tech account password. Minimum 6 characters required.
          </p>
          <div id="passwordMsg" class="settings-alert" style="display:none;"></div>

          <form id="changePasswordForm">
            <div class="form-group">
              <label>Current Password</label>
              <input type="password" id="currPwd" placeholder="Enter current password" required />
            </div>
            <div class="form-group">
              <label>New Password</label>
              <input type="password" id="newPwd" placeholder="Enter new password (min 6 chars)" required />
            </div>
            <div class="form-group">
              <label>Confirm New Password</label>
              <input type="password" id="confirmPwd" placeholder="Re-enter new password" required />
            </div>
            <button type="submit" class="btn-outline-pink" style="width:100%; padding:10px;">
              Reset Password
            </button>
          </form>
        </div>
      </div>
    `;

    let selectedAccent = user.accent_color || '#a855f7';

    // Avatar photo upload
    document.getElementById('avatarFileInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const formData = new FormData();
      formData.append('avatar', file);

      const upRes = await fetch('/api/profile/avatar', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (upRes.ok) {
        loadProfile();
      } else {
        alert('Failed to upload profile photo.');
      }
    });

    // Theme swatch selection
    container.querySelectorAll('[data-theme-hex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedAccent = btn.dataset.themeHex;
        container.querySelectorAll('[data-theme-hex]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        applyThemeVars(selectedAccent);
      });
    });

    // Save profile changes
    document.getElementById('updateProfileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msgBox = document.getElementById('profileMsg');
      const saveRes = await fetch('/api/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: document.getElementById('profName').value,
          designation: document.getElementById('profDesignation').value,
          bio: document.getElementById('profBio').value,
          accent_color: selectedAccent,
        }),
      });

      if (saveRes.ok) {
        const { user: updatedUser } = await saveRes.json();
        localStorage.setItem('kalpra_user', JSON.stringify(updatedUser));
        const hour = new Date().getHours();
        const timeWord = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
        document.getElementById('dashGreeting').textContent = `${timeWord}, ${updatedUser.name}`;

        await loadProfile();
        const freshMsg = document.getElementById('profileMsg');
        freshMsg.textContent = 'Profile and workspace theme updated.';
        freshMsg.className = 'settings-alert success';
        freshMsg.style.display = 'block';
      } else {
        msgBox.textContent = 'Could not update profile.';
        msgBox.className = 'settings-alert error';
        msgBox.style.display = 'block';
      }
    });

    // Change password
    document.getElementById('changePasswordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msgBox = document.getElementById('passwordMsg');
      const currentPassword = document.getElementById('currPwd').value;
      const newPassword = document.getElementById('newPwd').value;
      const confirmPassword = document.getElementById('confirmPwd').value;

      if (newPassword !== confirmPassword) {
        msgBox.textContent = 'New passwords do not match.';
        msgBox.className = 'settings-alert error';
        msgBox.style.display = 'block';
        return;
      }

      const pwdRes = await fetch('/api/profile/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const pwdData = await pwdRes.json();
      if (pwdRes.ok) {
        msgBox.textContent = pwdData.message;
        msgBox.className = 'settings-alert success';
        msgBox.style.display = 'block';
        document.getElementById('changePasswordForm').reset();
      } else {
        msgBox.textContent = pwdData.message || 'Password reset failed.';
        msgBox.className = 'settings-alert error';
        msgBox.style.display = 'block';
      }
    });
  }

  await loadProfile();
};