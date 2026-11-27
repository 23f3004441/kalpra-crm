(async function initWorkspace() {
  const token = localStorage.getItem('kalpra_token');
  if (!token) {
    window.location.href = '/login.html';
    return;
  }

  try {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      localStorage.clear();
      window.location.href = '/login.html';
      return;
    }

    const { user } = await res.json();

    const themeMap = {
      '#a855f7': { primary: '#8b5cf6', hover: '#7c3aed', soft: '#faf5ff', border: '#e9d5ff', gradient: 'linear-gradient(135deg, #f472b6 0%, #a855f7 52%, #7c3aed 100%)' },
      '#ec4899': { primary: '#ec4899', hover: '#db2777', soft: '#fdf2f8', border: '#fbcfe8', gradient: 'linear-gradient(135deg, #f9a8d4 0%, #ec4899 55%, #a855f7 100%)' },
      '#7c3aed': { primary: '#7c3aed', hover: '#6d28d9', soft: '#f5f3ff', border: '#ddd6fe', gradient: 'linear-gradient(135deg, #c084fc 0%, #8b5cf6 55%, #6d28d9 100%)' },
      '#10b981': { primary: '#10b981', hover: '#059669', soft: '#ecfdf5', border: '#a7f3d0', gradient: 'linear-gradient(135deg, #34d399 0%, #059669 100%)' },
      '#0ea5e9': { primary: '#0ea5e9', hover: '#0284c7', soft: '#f0f9ff', border: '#bae6fd', gradient: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)' },
      '#f59e0b': { primary: '#f59e0b', hover: '#d97706', soft: '#fffbeb', border: '#fde68a', gradient: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)' },
      // Legacy defaults map to Baby Pink • Violet • Lavender
      '#4f46e5': { primary: '#8b5cf6', hover: '#7c3aed', soft: '#faf5ff', border: '#e9d5ff', gradient: 'linear-gradient(135deg, #f472b6 0%, #a855f7 52%, #7c3aed 100%)' },
      '#be185d': { primary: '#8b5cf6', hover: '#7c3aed', soft: '#faf5ff', border: '#e9d5ff', gradient: 'linear-gradient(135deg, #f472b6 0%, #a855f7 52%, #7c3aed 100%)' },
      '#7e22ce': { primary: '#7c3aed', hover: '#6d28d9', soft: '#f5f3ff', border: '#ddd6fe', gradient: 'linear-gradient(135deg, #c084fc 0%, #8b5cf6 55%, #6d28d9 100%)' },
      '#047857': { primary: '#10b981', hover: '#059669', soft: '#ecfdf5', border: '#a7f3d0', gradient: 'linear-gradient(135deg, #34d399 0%, #059669 100%)' },
      '#0f172a': { primary: '#8b5cf6', hover: '#7c3aed', soft: '#faf5ff', border: '#e9d5ff', gradient: 'linear-gradient(135deg, #f472b6 0%, #a855f7 52%, #7c3aed 100%)' },
    };
    const activeTheme = themeMap[(user.accent_color || '').toLowerCase()] || themeMap['#a855f7'];
    if (activeTheme) {
      document.documentElement.style.setProperty('--accent-primary', activeTheme.primary);
      document.documentElement.style.setProperty('--accent-hover', activeTheme.hover);
      document.documentElement.style.setProperty('--accent-soft', activeTheme.soft);
      document.documentElement.style.setProperty('--accent-border', activeTheme.border);
      if (activeTheme.gradient) {
        document.documentElement.style.setProperty('--accent-gradient', activeTheme.gradient);
      }
    }

    const hour = new Date().getHours();
    const timeWord = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
    document.getElementById('dashGreeting').textContent = `${timeWord}, ${user.name}`;

    const roleLabels = {
      EMPLOYEE: 'Marketing Employee',
      MARKETING_HEAD: 'Marketing Head',
      CEO: 'CEO • Executive View',
    };
    document.getElementById('userRoleBadge').textContent = roleLabels[user.role] || user.role;

    // Live GPS Tracking Ping for Employees & Marketing Heads
    if ((user.role === 'EMPLOYEE' || user.role === 'MARKETING_HEAD') && 'geolocation' in navigator) {
      const gpsBadge = document.getElementById('gpsStatusBadge');
      let lastPingTime = 0;

      async function sendPing(position) {
        const now = Date.now();
        if (now - lastPingTime < 20000) return; // throttle to every 20s
        lastPingTime = now;

        const { latitude, longitude, accuracy } = position.coords;
        try {
          const pingRes = await fetch('/api/location/ping', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ lat: latitude, lng: longitude, accuracy }),
          });
          if (pingRes.ok && gpsBadge) {
            gpsBadge.style.display = 'inline-flex';
            gpsBadge.textContent = '📍 GPS Live';
          }
        } catch (e) {
          // ignore transient network errors
        }
      }

      navigator.geolocation.watchPosition(
        sendPing,
        () => {
          if (gpsBadge) {
            gpsBadge.style.display = 'inline-flex';
            gpsBadge.textContent = '📍 GPS Off';
          }
        },
        { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
      );
    }

    const navByRole = {
      EMPLOYEE: ['Home', 'Lead Management', 'Schedules / Tasks', 'Performance', 'Settings (Profile)'],
      MARKETING_HEAD: ['Home', 'Deals & Revenue', 'Team Management', 'Settings (Profile)'],
      CEO: ['Team & Leadership', 'Settings (Profile)'],
    };

    const tabs = navByRole[user.role] || [];
    const navContainer = document.getElementById('roleNavTabs');
    const moduleContent = document.getElementById('moduleContent');

    navContainer.innerHTML = '';

    function loadTab(tabName) {
      moduleContent.innerHTML = '';

      if (user.role === 'EMPLOYEE') {
        if (tabName === 'Home' && window.renderEmployeeHome) window.renderEmployeeHome(moduleContent, token);
        else if (tabName === 'Lead Management' && window.renderEmployeeLeads) window.renderEmployeeLeads(moduleContent, token);
        else if (tabName === 'Schedules / Tasks' && window.renderEmployeeTasks) window.renderEmployeeTasks(moduleContent, token);
        else if (tabName === 'Performance' && window.renderEmployeePerformance) window.renderEmployeePerformance(moduleContent, token);
        else if (tabName === 'Settings (Profile)' && window.renderEmployeeSettings) window.renderEmployeeSettings(moduleContent, token);
      } else if (user.role === 'MARKETING_HEAD') {
        if (tabName === 'Home' && window.renderHeadHome) window.renderHeadHome(moduleContent, token);
        else if (tabName === 'Deals & Revenue' && window.renderHeadDeals) window.renderHeadDeals(moduleContent, token);
        else if (tabName === 'Team Management' && window.renderHeadTeam) window.renderHeadTeam(moduleContent, token);
        else if (tabName === 'Settings (Profile)' && window.renderEmployeeSettings) window.renderEmployeeSettings(moduleContent, token);
      } else if (user.role === 'CEO') {
        if (tabName === 'Team & Leadership' && window.renderCeoOverview) window.renderCeoOverview(moduleContent, token);
        else if (tabName === 'Settings (Profile)' && window.renderEmployeeSettings) window.renderEmployeeSettings(moduleContent, token);
      }
    }

    tabs.forEach((tabName, index) => {
      const btn = document.createElement('button');
      btn.className = `nav-tab ${index === 0 ? 'active' : ''}`;
      btn.textContent = tabName;
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        loadTab(tabName);
      });
      navContainer.appendChild(btn);
    });

    loadTab(tabs[0]);
  } catch (err) {
    console.error(err);
  }

  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.clear();
    window.location.href = '/login.html';
  });
})();