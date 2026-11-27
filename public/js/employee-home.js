window.renderEmployeeHome = async function (container, token) {
  const nowObj = new Date();
  const todayIso = `${nowObj.getFullYear()}-${String(nowObj.getMonth() + 1).padStart(2, '0')}-${String(nowObj.getDate()).padStart(2, '0')}`;
  let selectedDate = todayIso;
  let viewYear = nowObj.getFullYear();
  let viewMonth = nowObj.getMonth();
  let activeAlarms = [];
  const triggeredAlarmKeys = new Set();

  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }

  function playSoftChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.18 + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.18);
        osc.stop(ctx.currentTime + idx * 0.18 + 0.55);
      });
    } catch (e) {}
  }

  function showAlarmToast(ev) {
    playSoftChime();
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`Kalpra Tech Reminder: ${ev.title}`, {
        body: `Scheduled at ${ev.event_time}${ev.notes ? ' — ' + ev.notes : ''}`,
      });
    }

    let toastBox = document.getElementById('kalpraAlarmBox');
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.id = 'kalpraAlarmBox';
      toastBox.className = 'alarm-toast-container';
      document.body.appendChild(toastBox);
    }

    const toast = document.createElement('div');
    toast.className = 'alarm-toast';
    toast.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <span style="font-size:0.78rem; font-weight:700; color:#f06292;">🔔 CALENDAR ALARM</span>
        <span style="font-size:0.78rem; color:#64748b;">${ev.event_time}</span>
      </div>
      <div style="font-weight:700; font-size:0.96rem; color:#1e293b;">${ev.is_important ? '★ ' : ''}${ev.title}</div>
      ${ev.notes ? `<div style="font-size:0.82rem; color:#64748b; margin-top:4px;">${ev.notes}</div>` : ''}
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px;">
        <button type="button" class="btn-outline-pink" id="dismissToastBtn">Dismiss</button>
      </div>
    `;
    toastBox.appendChild(toast);
    toast.querySelector('#dismissToastBtn').addEventListener('click', () => toast.remove());
  }

  if (window._kalpraAlarmTimer) clearInterval(window._kalpraAlarmTimer);
  window._kalpraAlarmTimer = setInterval(() => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    activeAlarms.forEach((ev) => {
      if (!ev.alarm_enabled || !ev.event_time || ev.status === 'COMPLETED') return;
      const [hh, mm] = ev.event_time.split(':').map(Number);
      const eventMinutes = hh * 60 + mm;
      const triggerAt = eventMinutes - (Number(ev.reminder_minutes) || 0);
      const key = `${ev.id}_${ev.event_date}_${triggerAt}`;

      if (currentMinutes === triggerAt && !triggeredAlarmKeys.has(key)) {
        triggeredAlarmKeys.add(key);
        showAlarmToast(ev);
      }
    });
  }, 15000);

  function formatIso(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function openEventModal(presetDate) {
    const existing = document.getElementById('gcalModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'gcalModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3>✨ Mark Important Date / Event</h3>
          <button type="button" class="note-delete" id="closeModalBtn">✕</button>
        </div>
        <form id="createEventForm">
          <div class="form-group">
            <label>Event / Milestone Title</label>
            <input type="text" id="evTitle" placeholder="e.g., Client Pitch, Proposal Deadline..." required />
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Date</label>
              <input type="date" id="evDate" value="${presetDate}" required />
            </div>
            <div class="form-group">
              <label>Time</label>
              <input type="time" id="evTime" value="10:30" required />
            </div>
          </div>
          <div class="modal-grid-2">
            <div class="form-group">
              <label>Label Color</label>
              <select id="evColor">
                <option value="pink">Pastel Pink</option>
                <option value="lavender">Soft Lavender</option>
                <option value="peach">Warm Peach</option>
                <option value="mint">Fresh Mint</option>
              </select>
            </div>
            <div class="form-group">
              <label>Notification / Alarm</label>
              <select id="evReminder">
                <option value="0">At time of event</option>
                <option value="5">5 mins before</option>
                <option value="15" selected>15 mins before</option>
                <option value="30">30 mins before</option>
                <option value="60">1 hour before</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Reminder Note (Optional)</label>
            <input type="text" id="evNotes" placeholder="Location, phone number, or agenda..." />
          </div>
          <label class="checkbox-row">
            <input type="checkbox" id="evImportant" checked />
            ★ Mark as Important Date (Highlight on Calendar)
          </label>
          <label class="checkbox-row">
            <input type="checkbox" id="evAlarm" checked />
            🔔 Enable Sound & Desktop Alarm Notification
          </label>
          <button type="submit" class="btn-primary">Save to Calendar</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('closeModalBtn').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    document.getElementById('createEventForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const chosenDate = document.getElementById('evDate').value;
      const res = await fetch('/api/home/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: document.getElementById('evTitle').value,
          event_date: chosenDate,
          event_time: document.getElementById('evTime').value,
          color_tag: document.getElementById('evColor').value,
          reminder_minutes: document.getElementById('evReminder').value,
          notes: document.getElementById('evNotes').value,
          is_important: document.getElementById('evImportant').checked,
          alarm_enabled: document.getElementById('evAlarm').checked,
        }),
      });

      if (!res.ok) {
        alert('Could not save event. Make sure the server is running!');
        return;
      }

      const [y, m] = chosenDate.split('-').map(Number);
      viewYear = y;
      viewMonth = m - 1;
      selectedDate = chosenDate;

      modal.remove();
      await loadHome();
    });
  }

  async function loadHome() {
    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    const res = await fetch(`/api/home?date=${selectedDate}&month=${monthPrefix}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      container.innerHTML = `<div class="sub-card"><p style="color:#be185d; font-weight:600;">${data.message || 'Failed to load Home dashboard.'}</p></div>`;
      return;
    }
    activeAlarms = data.todayAlarms || [];

    const itemsByDate = {};
    (data.monthEvents || []).forEach((ev) => {
      if (!itemsByDate[ev.event_date]) itemsByDate[ev.event_date] = [];
      itemsByDate[ev.event_date].push({
        label: `${ev.is_important ? '★ ' : ''}${ev.event_time} ${ev.title}`,
        color: ev.color_tag || 'pink',
        important: !!ev.is_important,
        done: ev.status === 'COMPLETED',
      });
    });

    (data.monthTasks || []).forEach((t) => {
      if (!itemsByDate[t.scheduled_date]) itemsByDate[t.scheduled_date] = [];
      itemsByDate[t.scheduled_date].push({
        label: t.title,
        color: 'pink',
        important: false,
        done: t.status === 'COMPLETED',
      });
    });

    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      cells.push(`<div class="gcal-cell other-month"><span class="gcal-date-num">${prevMonthDays - i}</span></div>`);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = formatIso(viewYear, viewMonth, day);
      const isToday = iso === todayIso;
      const isSelected = iso === selectedDate;
      const dayItems = itemsByDate[iso] || [];
      const hasImportant = dayItems.some((item) => item.important);

      const chipsHtml = dayItems
        .map(
          (item) =>
            `<div class="gcal-event-chip ${item.color} ${item.done ? 'done' : ''}" title="${item.label}">${item.label}</div>`
        )
        .join('');

      cells.push(`
        <div class="gcal-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${hasImportant ? 'has-important' : ''}" data-date="${iso}">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="gcal-date-num">${day}</span>
            ${hasImportant ? '<span class="gcal-imp-star" title="Important Date">★</span>' : ''}
          </div>
          <div class="gcal-events-stack">${chipsHtml}</div>
        </div>
      `);
    }

    const remainder = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
    for (let i = 1; i <= remainder; i++) {
      cells.push(`<div class="gcal-cell other-month"><span class="gcal-date-num">${i}</span></div>`);
    }

    const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    // Calendar Events for Selected Day with One-Way "Mark Done" Button + Strike-Out
    const dayEventsHtml = (data.eventsForDay || [])
      .map((ev) => {
        const isDone = ev.status === 'COMPLETED';
        return `
          <div class="task-item ${isDone ? 'done' : ''}">
            <div>
              <div class="task-title">
                ${ev.is_important ? '<span style="color:#f06292;">★</span> ' : ''}${ev.title}
              </div>
              <div class="task-meta">
                🕒 ${ev.event_time} ${ev.alarm_enabled ? `• 🔔 Alarm (${ev.reminder_minutes}m before)` : ''} ${ev.notes ? `• ${ev.notes}` : ''}
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <button
                class="status-pill ${isDone ? 'completed' : 'pending'}"
                data-complete-event-id="${ev.id}"
                ${isDone ? 'disabled title="Completed & Locked"' : ''}
              >
                ${isDone ? '✓ Done' : 'Mark Done'}
              </button>
              <button class="note-delete" title="Remove event" data-event-id="${ev.id}">✕</button>
            </div>
          </div>
        `;
      })
      .join('');

    const tasksHtml = data.tasksForDay.length
      ? data.tasksForDay
          .map((t) => {
            const isDone = t.status === 'COMPLETED';
            return `
              <div class="task-item ${isDone ? 'done' : ''}">
                <div>
                  <div class="task-title">${t.title}</div>
                  <div class="task-meta">${t.company_name ? t.company_name + ' • ' : ''}${t.person_name || t.type}</div>
                </div>
                <button
                  class="status-pill ${isDone ? 'completed' : 'pending'}"
                  data-complete-id="${t.id}"
                  ${isDone ? 'disabled title="Completed & Locked"' : ''}
                >
                  ${isDone ? '✓ Done' : 'Mark Done'}
                </button>
              </div>
            `;
          })
          .join('')
      : (data.eventsForDay?.length ? '' : `<p style="color:#64748b; font-size:0.88rem;">No tasks scheduled for ${selectedDate}.</p>`);

    const notesHtml = data.notes.length
      ? data.notes
          .map(
            (n) => `
          <div class="note-item">
            <span>${n.content}</span>
            <button class="note-delete" title="Delete note" data-note-id="${n.id}">✕</button>
          </div>
        `
          )
          .join('')
      : `<p style="color:#64748b; font-size:0.88rem;">No personal notes yet. Jot one down above!</p>`;

    container.innerHTML = `
      <div class="gcal-wrapper">
        <div class="gcal-toolbar">
          <div style="display:flex; align-items:center; gap:12px;">
            <div class="gcal-title">${monthTitle}</div>
            <button type="button" class="btn-outline-pink" id="addEventBtn">+ Mark Important Date / Alarm</button>
            <button type="button" class="btn-outline-pink" id="testAlarmBtn" title="Test sound & notification">🔔 Test Alarm</button>
          </div>
          <div class="gcal-nav">
            <button type="button" class="btn-outline-pink" id="gcalTodayBtn">Today</button>
            <button type="button" class="btn-outline-pink" id="gcalPrevBtn">‹</button>
            <button type="button" class="btn-outline-pink" id="gcalNextBtn">›</button>
          </div>
        </div>
        <div class="gcal-weekdays">
          <div class="gcal-weekday">Sun</div>
          <div class="gcal-weekday">Mon</div>
          <div class="gcal-weekday">Tue</div>
          <div class="gcal-weekday">Wed</div>
          <div class="gcal-weekday">Thu</div>
          <div class="gcal-weekday">Fri</div>
          <div class="gcal-weekday">Sat</div>
        </div>
        <div class="gcal-grid">${cells.join('')}</div>
      </div>

      <div class="home-bottom-grid">
        <div class="sub-card">
          <h3>Schedule & Tasks — ${selectedDate} <span class="role-badge">${data.tasksForDay.length + (data.eventsForDay?.length || 0)}</span></h3>
          ${dayEventsHtml}
          <div id="tasksList">${tasksHtml}</div>
        </div>

        <div class="sub-card">
          <h3>Personal Notes</h3>
          <form class="note-form" id="addNoteForm">
            <input type="text" id="noteInput" placeholder="Write a quick reminder..." required />
            <button type="submit" class="btn-outline-pink">+ Add</button>
          </form>
          <div id="notesList">${notesHtml}</div>
        </div>
      </div>
    `;

    document.getElementById('addEventBtn').addEventListener('click', () => openEventModal(selectedDate));
    document.getElementById('testAlarmBtn').addEventListener('click', () => {
      showAlarmToast({
        title: 'Sample Important Meeting Reminder',
        event_time: new Date().toTimeString().slice(0, 5),
        is_important: 1,
        notes: 'Your browser sound & pastel notifications are working!',
      });
    });

    document.getElementById('gcalPrevBtn').addEventListener('click', () => {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      loadHome();
    });

    document.getElementById('gcalNextBtn').addEventListener('click', () => {
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      loadHome();
    });

    document.getElementById('gcalTodayBtn').addEventListener('click', () => {
      const now = new Date();
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
      selectedDate = todayIso;
      loadHome();
    });

    container.querySelectorAll('.gcal-cell[data-date]').forEach((cell) => {
      cell.addEventListener('click', () => {
        selectedDate = cell.dataset.date;
        loadHome();
      });
      cell.addEventListener('dblclick', () => {
        selectedDate = cell.dataset.date;
        openEventModal(selectedDate);
      });
    });

    container.querySelectorAll('[data-complete-event-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        await fetch(`/api/home/events/${btn.dataset.completeEventId}/complete`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
        loadHome();
      });
    });

    container.querySelectorAll('[data-event-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await fetch(`/api/home/events/${btn.dataset.eventId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        loadHome();
      });
    });

    container.querySelectorAll('[data-complete-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        await fetch(`/api/home/tasks/${btn.dataset.completeId}/complete`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
        loadHome();
      });
    });

    document.getElementById('addNoteForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('noteInput');
      if (!input.value.trim()) return;
      await fetch('/api/home/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: input.value.trim() }),
      });
      loadHome();
    });

    container.querySelectorAll('[data-note-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await fetch(`/api/home/notes/${btn.dataset.noteId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        loadHome();
      });
    });
  }

  await loadHome();
};