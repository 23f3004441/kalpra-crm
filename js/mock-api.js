/**
 * Kalpra Tech CRM - Intelligent Client-Side Mock API Bridge
 * Enables full CRM functionality on static hosting (like GitHub Pages)
 * when a live Node.js Express server is not reachable.
 */
(function() {
  const isStaticHosting = 
    window.location.hostname.endsWith('github.io') || 
    window.location.protocol === 'file:' ||
    window.location.hostname === 'localhost' && window.location.port !== '5000' && window.location.port !== '3000';

  // Seed default dataset in localStorage if empty
  const STORAGE_KEY = 'kalpra_crm_db_v1';

  function getStore() {
    let store = null;
    try {
      store = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (e) {}

    if (!store || !store.users) {
      const today = new Date().toISOString().split('T')[0];
      const now = new Date();
      const m1 = new Date(now.getFullYear(), now.getMonth() - 2, 15).toISOString().split('T')[0];
      const m2 = new Date(now.getFullYear(), now.getMonth() - 1, 18).toISOString().split('T')[0];

      store = {
        users: [
          {
            id: 1,
            name: 'Executive CEO',
            email: 'ceo@kalpratech.com',
            role: 'CEO',
            designation: 'Chief Executive Officer',
            avatar_url: '',
            bio: 'Executive Director of Kalpra Technologies.',
            accent_color: '#0f172a',
            is_active: 1
          },
          {
            id: 2,
            name: 'Marketing Head',
            email: 'head@kalpratech.com',
            role: 'MARKETING_HEAD',
            designation: 'Head of Marketing',
            avatar_url: '',
            bio: 'Leading business development and growth at Kalpra Tech.',
            accent_color: '#be185d',
            is_active: 1
          },
          {
            id: 3,
            name: 'Shivani',
            email: 'shivani@kalpratech.com',
            role: 'EMPLOYEE',
            designation: 'Marketing Executive',
            avatar_url: '',
            bio: 'Managing enterprise client partnerships across Hyderabad tech zones.',
            accent_color: '#be185d',
            is_active: 1
          }
        ],
        tasks: [
          {
            id: 1,
            title: 'Product Demo & Pitch',
            type: 'CLIENT_MEETING',
            company_name: 'Apex Retail Pvt Ltd',
            person_name: 'Arjun Mehta',
            person_designation: 'Marketing Director',
            contact: '9876543210',
            scheduled_date: today,
            status: 'PENDING',
            duration_minutes: 45,
            photo_url: '',
            report_summary: '',
            assigned_to_id: 3,
            assigned_by_id: 2
          },
          {
            id: 2,
            title: 'Proposal Follow-up Call',
            type: 'FOLLOW_UP',
            company_name: 'Nova Wellness',
            person_name: 'Priya Nair',
            person_designation: 'Founder',
            contact: '9123456780',
            scheduled_date: today,
            status: 'PENDING',
            duration_minutes: 20,
            photo_url: '',
            report_summary: '',
            assigned_to_id: 3,
            assigned_by_id: 2
          }
        ],
        leads: [
          {
            id: 1,
            name: 'Arjun Mehta',
            company_name: 'Apex Retail Pvt Ltd',
            designation: 'Marketing Director',
            area: 'Madhapur',
            contact: '9876543210',
            approach: 'In-Person Visit',
            status: 'MEETING_SCHEDULED',
            assigned_to_id: 3,
            assigned_by_id: 2,
            notes: [
              { id: 1, author_name: 'Shivani', content: 'Visited Madhapur office; interested in enterprise package.', created_at: today }
            ]
          },
          {
            id: 2,
            name: 'Priya Nair',
            company_name: 'Nova Wellness',
            designation: 'Founder',
            area: 'Secunderabad',
            contact: '9123456780',
            approach: 'Call',
            status: 'FOLLOW_UP',
            assigned_to_id: 3,
            assigned_by_id: 2,
            notes: [
              { id: 2, author_name: 'Marketing Head', content: 'High-priority inbound inquiry. Please follow up today.', created_at: today }
            ]
          },
          {
            id: 3,
            name: 'Rohan Deshmukh',
            company_name: 'CloudBridge Labs',
            designation: 'VP Operations',
            area: 'Gachibowli',
            contact: '9988776655',
            approach: 'LinkedIn',
            status: 'CONVERTED',
            assigned_to_id: 3,
            assigned_by_id: 3,
            notes: [
              { id: 3, author_name: 'Shivani', content: 'Signed annual CRM onboarding contract.', created_at: today }
            ]
          }
        ],
        deals: [
          {
            id: 1,
            title: 'Enterprise CRM License',
            client_name: 'Rohan Deshmukh',
            company_name: 'CloudBridge Labs',
            amount: 85000,
            stage: 'WON',
            closed_date: m1,
            owner_id: 3,
            notes: 'Annual subscription closed'
          },
          {
            id: 2,
            title: 'Growth Suite Package',
            client_name: 'Karthik Varma',
            company_name: 'Verve Logistics',
            amount: 120000,
            stage: 'WON',
            closed_date: m2,
            owner_id: 3,
            notes: 'Multi-branch marketing rollout'
          },
          {
            id: 3,
            title: 'Retail Automation Suite',
            client_name: 'Arjun Mehta',
            company_name: 'Apex Retail Pvt Ltd',
            amount: 95000,
            stage: 'IN_NEGOTIATION',
            closed_date: today,
            owner_id: 3,
            notes: 'Final pricing review scheduled'
          }
        ],
        events: [
          {
            id: 1,
            user_id: 3,
            title: 'Monthly Target Review with Head',
            event_date: today,
            event_time: '11:30',
            is_important: 1,
            color_tag: 'pink',
            reminder_minutes: 15,
            alarm_enabled: 1,
            status: 'PENDING',
            notes: 'Prepare lead conversion numbers'
          }
        ],
        notes: [
          { id: 1, user_id: 3, content: 'Send updated brochure to Apex Retail before 4 PM.' },
          { id: 2, user_id: 3, content: 'Check Secunderabad & Madhapur tech park leads tomorrow.' }
        ]
      };
      saveStore(store);
    }
    return store;
  }

  function saveStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function getCurrentUser() {
    const raw = localStorage.getItem('kalpra_user');
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  function mockResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const originalFetch = window.fetch;

  window.fetch = async function(input, init = {}) {
    const url = typeof input === 'string' ? input : input.url;
    const method = (init.method || 'GET').toUpperCase();
    let body = {};
    if (init.body && typeof init.body === 'string') {
      try { body = JSON.parse(init.body); } catch (e) {}
    }

    // Only intercept /api routes if on static hosting or backend unreachable
    if (url.includes('/api/')) {
      if (isStaticHosting) {
        return handleMockRoute(url, method, body, init);
      }
      try {
        const res = await originalFetch.apply(this, arguments);
        if (res.status === 404) {
          // Fallback to mock route if backend endpoint returns 404
          return handleMockRoute(url, method, body, init);
        }
        return res;
      } catch (err) {
        console.warn('Backend server unreachable; falling back to offline demo store.');
        return handleMockRoute(url, method, body, init);
      }
    }

    return originalFetch.apply(this, arguments);
  };

  function handleMockRoute(url, method, body, init) {
    const store = getStore();
    const currentUser = getCurrentUser();
    const urlObj = new URL(url, window.location.origin);
    const pathname = urlObj.pathname;
    const query = urlObj.searchParams;

    // --- 1. AUTH ---
    if (pathname.endsWith('/api/auth/login') && method === 'POST') {
      const email = (body.email || '').trim().toLowerCase();
      const user = store.users.find(u => u.email.toLowerCase() === email);
      if (!user) {
        return mockResponse({ message: 'Invalid email or password.' }, 401);
      }
      const token = 'mock-jwt-token-' + user.id + '-' + Date.now();
      return mockResponse({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          designation: user.designation,
          accentColor: user.accent_color
        }
      });
    }

    if (pathname.endsWith('/api/auth/me')) {
      if (!currentUser) return mockResponse({ message: 'Unauthorized' }, 401);
      const user = store.users.find(u => u.id === currentUser.id) || currentUser;
      return mockResponse({ user });
    }

    // --- 2. HOME ---
    if (pathname.includes('/api/home')) {
      const today = new Date().toISOString().split('T')[0];
      const selectedDate = query.get('date') || today;
      const monthPrefix = query.get('month') || selectedDate.slice(0, 7);

      if (pathname.endsWith('/api/home') && method === 'GET') {
        const userId = currentUser?.id || 3;
        const tasksForDay = store.tasks.filter(t => t.assigned_to_id === userId && t.scheduled_date === selectedDate);
        const monthTasks = store.tasks.filter(t => t.assigned_to_id === userId && (t.scheduled_date || '').startsWith(monthPrefix));
        const monthEvents = store.events.filter(e => e.user_id === userId && (e.event_date || '').startsWith(monthPrefix));
        const eventsForDay = store.events.filter(e => e.user_id === userId && e.event_date === selectedDate);
        const todayAlarms = store.events.filter(e => e.user_id === userId && e.event_date === today && e.alarm_enabled && e.status !== 'COMPLETED');
        const notes = store.notes.filter(n => n.user_id === userId);

        return mockResponse({
          selectedDate,
          tasksForDay,
          monthTasks,
          monthEvents,
          eventsForDay,
          todayAlarms,
          notes
        });
      }

      if (pathname.includes('/complete') && method === 'PATCH') {
        const parts = pathname.split('/');
        const id = Number(parts[parts.length - 2]);
        const task = store.tasks.find(t => t.id === id);
        if (task) task.status = 'COMPLETED';
        saveStore(store);
        return mockResponse({ message: 'Task marked as completed.' });
      }

      if (pathname.endsWith('/events') && method === 'POST') {
        const newEvent = {
          id: Date.now(),
          user_id: currentUser?.id || 3,
          title: body.title || 'New Event',
          event_date: body.event_date || today,
          event_time: body.event_time || '10:00',
          is_important: body.is_important ? 1 : 0,
          color_tag: body.color_tag || 'pink',
          reminder_minutes: 15,
          alarm_enabled: 1,
          status: 'PENDING',
          notes: body.notes || ''
        };
        store.events.push(newEvent);
        saveStore(store);
        return mockResponse({ event: newEvent });
      }

      if (pathname.endsWith('/notes') && method === 'POST') {
        const newNote = {
          id: Date.now(),
          user_id: currentUser?.id || 3,
          content: body.content || ''
        };
        store.notes.unshift(newNote);
        saveStore(store);
        return mockResponse({ note: newNote });
      }

      if (pathname.includes('/notes/') && method === 'DELETE') {
        const id = Number(pathname.split('/').pop());
        store.notes = store.notes.filter(n => n.id !== id);
        saveStore(store);
        return mockResponse({ message: 'Note deleted.' });
      }
    }

    // --- 3. LEADS ---
    if (pathname.includes('/api/leads')) {
      if (pathname.endsWith('/api/leads') && method === 'GET') {
        const leads = store.leads.map(l => {
          const assignee = store.users.find(u => u.id === l.assigned_to_id);
          return { ...l, assigned_to_name: assignee ? assignee.name : 'Shivani' };
        });
        return mockResponse({ leads });
      }

      if (pathname.endsWith('/api/leads') && method === 'POST') {
        const newLead = {
          id: Date.now(),
          name: body.name || 'New Lead',
          company_name: body.company_name || '',
          designation: body.designation || '',
          area: body.area || '',
          contact: body.contact || '',
          approach: body.approach || 'Call',
          status: 'NEW',
          assigned_to_id: currentUser?.id || 3,
          assigned_by_id: currentUser?.id || 3,
          notes: []
        };
        store.leads.unshift(newLead);
        saveStore(store);
        return mockResponse({ lead: newLead });
      }

      if (method === 'PATCH') {
        const parts = pathname.split('/');
        const id = Number(parts[parts.length - 1]);
        const lead = store.leads.find(l => l.id === id);
        if (lead) {
          if (body.status) lead.status = body.status;
          if (body.approach) lead.approach = body.approach;
          saveStore(store);
        }
        return mockResponse({ lead });
      }

      if (pathname.includes('/notes') && method === 'POST') {
        const parts = pathname.split('/');
        const id = Number(parts[parts.indexOf('leads') + 1]);
        const lead = store.leads.find(l => l.id === id);
        if (lead) {
          lead.notes = lead.notes || [];
          lead.notes.push({
            id: Date.now(),
            author_name: currentUser?.name || 'Shivani',
            content: body.content || '',
            created_at: new Date().toISOString().split('T')[0]
          });
          saveStore(store);
        }
        return mockResponse({ message: 'Note added' });
      }
    }

    // --- 4. TASKS ---
    if (pathname.includes('/api/tasks')) {
      if (pathname.endsWith('/api/tasks') && method === 'GET') {
        const tasks = store.tasks.map(t => {
          const assignee = store.users.find(u => u.id === t.assigned_to_id);
          return { ...t, assigned_to_name: assignee ? assignee.name : 'Shivani' };
        });
        return mockResponse({ tasks });
      }

      if (pathname.endsWith('/api/tasks') && method === 'POST') {
        const newTask = {
          id: Date.now(),
          title: body.title || 'New Task',
          type: body.type || 'CLIENT_MEETING',
          company_name: body.company_name || '',
          person_name: body.person_name || '',
          person_designation: body.person_designation || '',
          contact: body.contact || '',
          scheduled_date: body.scheduled_date || new Date().toISOString().split('T')[0],
          status: 'PENDING',
          duration_minutes: 0,
          assigned_to_id: body.assigned_to_id ? Number(body.assigned_to_id) : (currentUser?.id || 3),
          assigned_by_id: currentUser?.id || 3
        };
        store.tasks.unshift(newTask);
        saveStore(store);
        return mockResponse({ task: newTask });
      }

      if (pathname.includes('/submit-report')) {
        const parts = pathname.split('/');
        const id = Number(parts[parts.indexOf('tasks') + 1]);
        const task = store.tasks.find(t => t.id === id);
        if (task) {
          task.status = 'COMPLETED';
          task.report_summary = 'Demo report submitted';
          saveStore(store);
        }
        return mockResponse({ message: 'Report submitted successfully.' });
      }

      if (pathname.includes('/duration')) {
        const parts = pathname.split('/');
        const id = Number(parts[parts.indexOf('tasks') + 1]);
        const task = store.tasks.find(t => t.id === id);
        if (task) {
          task.duration_minutes = Number(body.duration_minutes || 30);
          saveStore(store);
        }
        return mockResponse({ message: 'Duration updated' });
      }
    }

    // --- 5. PERFORMANCE & DEALS ---
    if (pathname.includes('/api/performance')) {
      if (pathname.endsWith('/deals') && method === 'POST') {
        const newDeal = {
          id: Date.now(),
          title: body.title || 'New Deal',
          client_name: body.client_name || '',
          company_name: body.company_name || '',
          amount: Number(body.amount || 0),
          stage: body.stage || 'WON',
          closed_date: body.closed_date || new Date().toISOString().split('T')[0],
          owner_id: currentUser?.id || 3,
          notes: body.notes || ''
        };
        store.deals.unshift(newDeal);
        saveStore(store);
        return mockResponse({ deal: newDeal });
      }

      const totalLeads = store.leads.length;
      const convertedLeads = store.leads.filter(l => l.status === 'CONVERTED').length;
      const leadConversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;
      const totalTasks = store.tasks.length;
      const completedTasks = store.tasks.filter(t => t.status === 'COMPLETED').length;
      const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
      const successRate = Math.round((leadConversionRate + taskCompletionRate) / 2);
      const wonDeals = store.deals.filter(d => d.stage === 'WON');
      const totalRevenue = wonDeals.reduce((sum, d) => sum + d.amount, 0);

      return mockResponse({
        metrics: {
          totalLeads,
          convertedLeads,
          leadConversionRate,
          totalTasks,
          completedTasks,
          taskCompletionRate,
          totalMeetingMinutes: 240,
          successRate,
          dealsWon: wonDeals.length,
          totalRevenue
        },
        monthlyTrends: [
          { month: 'Sep', revenue: 75000, conversion_rate: 60 },
          { month: 'Oct', revenue: 110000, conversion_rate: 75 },
          { month: 'Nov', revenue: totalRevenue, conversion_rate: successRate }
        ],
        deals: store.deals.map(d => {
          const owner = store.users.find(u => u.id === d.owner_id);
          return { ...d, owner_name: owner ? owner.name : 'Shivani' };
        })
      });
    }

    // --- 6. HEAD & CEO OVERVIEW ---
    if (pathname.includes('/api/head')) {
      if (pathname.endsWith('/users')) {
        return mockResponse({ users: store.users });
      }

      if (pathname.includes('/users/') && pathname.endsWith('/toggle')) {
        const parts = pathname.split('/');
        const id = Number(parts[parts.length - 2]);
        const user = store.users.find(u => u.id === id);
        if (user) {
          user.is_active = user.is_active ? 0 : 1;
          saveStore(store);
        }
        return mockResponse({ user });
      }

      if (pathname.endsWith('/overview')) {
        const heads = store.users.filter(u => u.role === 'MARKETING_HEAD');
        const employees = store.users.filter(u => u.role === 'EMPLOYEE');
        const wonDeals = store.deals.filter(d => d.stage === 'WON');
        const totalRevenue = wonDeals.reduce((sum, d) => sum + d.amount, 0);
        const pipelineValue = store.deals
          .filter(d => d.stage === 'IN_NEGOTIATION' || d.stage === 'PROPOSAL_SENT')
          .reduce((sum, d) => sum + d.amount, 0);

        const employeeMetrics = employees.map(emp => {
          const empLeads = store.leads.filter(l => l.assigned_to_id === emp.id);
          const empTasks = store.tasks.filter(t => t.assigned_to_id === emp.id);
          const empDeals = store.deals.filter(d => d.owner_id === emp.id && d.stage === 'WON');
          return {
            id: emp.id,
            name: emp.name,
            email: emp.email,
            designation: emp.designation,
            is_active: emp.is_active,
            totalLeads: empLeads.length,
            convertedLeads: empLeads.filter(l => l.status === 'CONVERTED').length,
            completedTasks: empTasks.filter(t => t.status === 'COMPLETED').length,
            totalTasks: empTasks.length,
            revenueGenerated: empDeals.reduce((sum, d) => sum + d.amount, 0)
          };
        });

        return mockResponse({
          heads,
          employees,
          leads: store.leads,
          tasks: store.tasks,
          deals: store.deals,
          summary: {
            totalLeads: store.leads.length,
            convertedLeads: store.leads.filter(l => l.status === 'CONVERTED').length,
            completedTasks: store.tasks.filter(t => t.status === 'COMPLETED').length,
            totalRevenue,
            pipelineValue,
            wonDealsCount: wonDeals.length
          },
          employeeMetrics
        });
      }
    }

    // --- 7. PROFILE ---
    if (pathname.endsWith('/api/profile')) {
      const user = store.users.find(u => u.id === (currentUser?.id || 3)) || store.users[2];
      if (method === 'PATCH') {
        if (body.name) user.name = body.name.trim();
        if (body.designation) user.designation = body.designation.trim();
        if (body.bio !== undefined) user.bio = body.bio.trim();
        if (body.accent_color) user.accent_color = body.accent_color;
        saveStore(store);
        return mockResponse({ user });
      }

      return mockResponse({
        user,
        stats: {
          leadsCount: store.leads.filter(l => l.assigned_to_id === user.id).length,
          dealsWon: store.deals.filter(d => d.owner_id === user.id && d.stage === 'WON').length,
          revenue: store.deals.filter(d => d.owner_id === user.id && d.stage === 'WON').reduce((s, d) => s + d.amount, 0),
          tasksCompleted: store.tasks.filter(t => t.assigned_to_id === user.id && t.status === 'COMPLETED').length
        }
      });
    }

    return mockResponse({ message: 'OK' });
  }
})();
