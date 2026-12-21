
import React, { useEffect, useMemo, useState } from 'react';
import {
  Leaf, Users, UserRound, ShieldCheck, ArrowRight,
  CalendarDays, ClipboardList, LayoutDashboard,
  ChartNoAxesCombined, LogOut, Plus, Check, X,
  Clock3, Search, LockKeyhole, Mail, KeyRound,
  UserPlus, Sun, Pencil
} from 'lucide-react';

const ROOT = 'http://localhost:8081/api';

const request = async (path, options = {}) => {
  const res = await fetch(ROOT + path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      data.message || data.error || `Request failed (${res.status})`
    );
  }

  return data;
};

const roles = [
  {
    id: 'EMPLOYEE',
    label: 'Employee',
    desc: 'Apply for leave and track your requests.',
    icon: UserRound
  },
  {
    id: 'MANAGER',
    label: 'Manager',
    desc: 'Review and decide team leave requests.',
    icon: Users
  },
  {
    id: 'HR_ADMIN',
    label: 'HR Admin',
    desc: 'Manage people, policies and leave operations.',
    icon: ShieldCheck
  }
];

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const fmt = d =>
  d
    ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : '';

const days = (a, b) =>
  a && b
    ? Math.round(
        (new Date(`${b}T00:00:00`) -
          new Date(`${a}T00:00:00`)) / 86400000
      ) + 1
    : 0;

const roleName = r =>
  r === 'HR_ADMIN'
    ? 'HR Admin'
    : r === 'MANAGER'
      ? 'Manager'
      : 'Employee';

export default function App() {
  const [user, setUser] = useState(null);
  const [chosen, setChosen] = useState('EMPLOYEE');
  const [screen, setScreen] = useState('welcome');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [items, setItems] = useState([]);
  const [people, setPeople] = useState([]);

  const [tab, setTab] = useState('Overview');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');

  const [showLeave, setShowLeave] = useState(false);

  const [leave, setLeave] = useState({
    leaveType: 'Casual Leave',
    startDate: localToday(),
    endDate: localToday(),
    reason: ''
  });

  const [newPerson, setNewPerson] = useState({
    name: '',
    email: '',
    role: 'EMPLOYEE',
    teamName: ''
  });

  const [createdCredential, setCreatedCredential] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  // NEW: Edit employee state
  const [editingPerson, setEditingPerson] = useState(null);

  const [editPerson, setEditPerson] = useState({
    name: '',
    email: '',
    teamName: ''
  });

  const role = user?.role;
  const isHR = role === 'HR_ADMIN';
  const isManager = role === 'MANAGER';
  const isEmployee = role === 'EMPLOYEE';

  // LOAD DASHBOARD DATA
  const load = async () => {
    try {
      const data = await request('/leaves');
      setItems(data || []);

      if (isHR) {
        const p = await request('/auth/employees');
        setPeople(p || []);
      }
    } catch (e) {
      setNotice(e.message);
    }
  };

  useEffect(() => {
    request('/auth/me')
      .then(u => {
        if (u?.email) {
          setUser(u);
          setScreen(u.mustChangePassword ? 'password' : 'app');
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user && !user.mustChangePassword) load();
  }, [user]);

  const filtered = useMemo(
    () =>
      items.filter(x =>
        `${x.employeeName} ${x.email} ${x.leaveType} ${x.status}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [items, search]
  );

  const summary = {
    total: items.length,
    pending: items.filter(x => x.status === 'PENDING').length,
    approved: items.filter(x => x.status === 'APPROVED').length,
    rejected: items.filter(x => x.status === 'REJECTED').length
  };

  const flash = s => {
    setNotice(s);
    window.setTimeout(() => setNotice(''), 5000);
  };

  // LOGIN
  const login = async e => {
    e.preventDefault();
    setBusy(true);

    try {
      const u = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, role: chosen })
      });

      setUser(u);
      setPassword('');
      setScreen(u.mustChangePassword ? 'password' : 'app');
      setTab('Overview');
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy(false);
    }
  };

  // LOGOUT
  const logout = async () => {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {}

    setUser(null);
    setScreen('welcome');
    setChosen('EMPLOYEE');
    setEmail('');
    setPassword('');
    setItems([]);
    setPeople([]);
  };

  // CHANGE PASSWORD
  const changePassword = async e => {
    e.preventDefault();
    setBusy(true);

    try {
      await request('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });

      flash('Password changed. Please sign in with your new password.');

      await request('/auth/logout', { method: 'POST' });

      setUser(null);
      setScreen('welcome');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy(false);
    }
  };

  // APPLY FOR LEAVE
  const createLeave = async e => {
    e.preventDefault();
    setBusy(true);

    try {
      await request('/leaves', {
        method: 'POST',
        body: JSON.stringify(leave)
      });

      setShowLeave(false);

      setLeave({
        leaveType: 'Casual Leave',
        startDate: localToday(),
        endDate: localToday(),
        reason: ''
      });

      await load();
      flash('Leave request submitted successfully.');
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy(false);
    }
  };

  // APPROVE OR REJECT
  const decide = async (id, status) => {
    if (
      !window.confirm(
        `${status === 'APPROVED' ? 'Approve' : 'Reject'} this leave request?`
      )
    ) return;

    try {
      await request(`/leaves/${id}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          comment:
            status === 'APPROVED'
              ? 'Approved by manager'
              : 'Please discuss with your manager.'
        })
      });

      await load();
      flash(`Request ${status.toLowerCase()} successfully.`);
    } catch (e) {
      flash(e.message);
    }
  };

  // CANCEL LEAVE
  const cancel = async id => {
    if (!window.confirm('Cancel this pending leave request?')) return;

    try {
      await request(`/leaves/${id}`, { method: 'DELETE' });
      await load();
      flash('Leave request cancelled.');
    } catch (e) {
      flash(e.message);
    }
  };

  // CREATE ACCOUNT
  const addPerson = async e => {
    e.preventDefault();
    setBusy(true);

    try {
      const result = await request('/auth/employees', {
        method: 'POST',
        body: JSON.stringify(newPerson)
      });

      setCreatedCredential(result);

      setNewPerson({
        name: '',
        email: '',
        role: 'EMPLOYEE',
        teamName: ''
      });

      await load();
      flash('Account created. Copy the temporary password and share it securely.');
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy(false);
    }
  };

  // NEW: OPEN EDIT EMPLOYEE POPUP
  const startEdit = p => {
    setEditingPerson(p);

    setEditPerson({
      name: p.name || '',
      email: p.email || '',
      teamName: p.teamName || ''
    });
  };

  // NEW: SAVE EDITED EMPLOYEE
  const saveEdit = async e => {
    e.preventDefault();

    if (!editingPerson) return;

    setBusy(true);

    try {
      await request(`/auth/employees/${editingPerson.id}`, {
        method: 'PUT',
        body: JSON.stringify(editPerson)
      });

      setEditingPerson(null);

      await load();

      flash('Employee details updated successfully.');
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ACTIVATE / DEACTIVATE
  const toggleActive = async p => {
    try {
      await request(`/auth/employees/${p.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !p.active })
      });

      await load();
      flash(`Account ${p.active ? 'deactivated' : 'activated'}.`);
    } catch (e) {
      flash(e.message);
    }
  };

  // WELCOME SCREEN
  if (screen === 'welcome') {
    return (
      <div className="welcome-screen">
        <nav className="landing-nav">
          <div className="landing-brand">
            <span className="brand-mark"><Leaf /></span>
            <span>dayflow<small>PEOPLE & CULTURE</small></span>
          </div>
          <span className="nav-caption">EMPLOYEE LEAVE MANAGEMENT</span>
        </nav>

        <main className="landing-main">
          <div className="landing-copy">
            <div className="pill">
              <span /> SIMPLER LEAVE MANAGEMENT
            </div>
            <h1>Make time off<br /><em>work better.</em></h1>
            <p className="landing-desc">
              One calm, clear place to request time away, support your team
              and keep every workday in flow.
            </p>
            <div className="feature-row">
              <span><CalendarDays /> Leave tracking</span>
              <span><ShieldCheck /> Secure approvals</span>
              <span><ChartNoAxesCombined /> Clear insights</span>
            </div>
          </div>

          <div className="portal-panel">
            <div className="panel-kicker">WELCOME TO DAYFLOW</div>
            <h2>Choose your portal</h2>
            <p>Select your role to continue to your secure sign-in.</p>

            <div className="portal-options">
              {roles.map(r => (
                <button
                  key={r.id}
                  className="portal-option"
                  onClick={() => {
                    setChosen(r.id);
                    setScreen('login');
                  }}
                >
                  <span className={`portal-icon ${r.id.toLowerCase()}`}>
                    <r.icon size={21} />
                  </span>
                  <span className="portal-text">
                    <b>{r.label}</b>
                    <small>{r.desc}</small>
                  </span>
                  <ArrowRight size={18} />
                </button>
              ))}
            </div>

            <div className="panel-foot">
              <LockKeyhole size={14} />
              Accounts are created and managed by your HR administrator.
            </div>
          </div>
        </main>

        <footer className="landing-footer">
          © {new Date().getFullYear()} Dayflow
          <span>Better workdays start here.</span>
        </footer>
      </div>
    );
  }

  // LOGIN SCREEN
  if (screen === 'login') {
    return (
      <div className="auth-screen">
        <button className="back-link" onClick={() => setScreen('welcome')}>
          ← Back to home
        </button>

        <div className="auth-card">
          <div className="auth-logo">
            <span className="brand-mark"><Leaf /></span>
            <b>dayflow</b>
          </div>

          <div className="auth-role-icon"><ShieldCheck /></div>
          <div className="panel-kicker">{roleName(chosen).toUpperCase()} PORTAL</div>
          <h1>Welcome back</h1>
          <p>Sign in with the account provided by your HR administrator.</p>

          <form onSubmit={login} className="auth-form">
            <label>
              Work email
              <div className="input-wrap">
                <Mail />
                <input
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="you@company.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>
            </label>

            <label>
              Password
              <div className="input-wrap">
                <KeyRound />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
              </div>
            </label>

            <button className="solid-button" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
              <ArrowRight size={17} />
            </button>
          </form>

          <div className="secure-note">
            <LockKeyhole size={14} /> Secure, role-based access
          </div>
        </div>

        {notice && <div className="toast">{notice}</div>}
      </div>
    );
  }

  // CHANGE PASSWORD SCREEN
  if (screen === 'password') {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-logo">
            <span className="brand-mark"><Leaf /></span>
            <b>dayflow</b>
          </div>

          <div className="auth-role-icon"><KeyRound /></div>
          <div className="panel-kicker">ACCOUNT SECURITY</div>
          <h1>Set a new password</h1>
          <p>
            Your account has a temporary password.
            Create a new password before continuing.
          </p>

          <form onSubmit={changePassword} className="auth-form">
            <label>
              Temporary/current password
              <input
                type="password"
                required
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
              />
            </label>

            <label>
              New password
              <input
                type="password"
                minLength="8"
                required
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </label>

            <button className="solid-button" disabled={busy}>
              Update password <ArrowRight size={17} />
            </button>
          </form>
        </div>

        {notice && <div className="toast">{notice}</div>}
      </div>
    );
  }

  const nav = isHR
    ? [
        ['Overview', LayoutDashboard],
        ['Leave Requests', ClipboardList],
        ['Employees', Users],
        ['Reports', ChartNoAxesCombined]
      ]
    : isManager
      ? [
          ['Overview', LayoutDashboard],
          ['Team Requests', ClipboardList],
          ['Team Calendar', CalendarDays]
        ]
      : [
          ['Overview', LayoutDashboard],
          ['My Leave Requests', ClipboardList],
          ['My Calendar', CalendarDays]
        ];

  const pageItems = filtered;
  const canDecide = isHR || isManager;

  return (
    <div className="dashboard">
      <aside className="dash-sidebar">
        <div className="dash-brand">
          <span className="brand-mark"><Leaf /></span>
          <span>dayflow<small>PEOPLE & CULTURE</small></span>
        </div>

        <div className="workspace-chip">
          <span className="workspace-avatar">{user.name?.[0]}</span>
          <span>
            <b>Company workspace</b>
            <small>{user.teamName || 'People operations'}</small>
          </span>
        </div>

        <div className="nav-caption">
          {roleName(role).toUpperCase()} WORKSPACE
        </div>

        {nav.map(([label, Icon]) => (
          <button
            key={label}
            className={`dash-nav ${tab === label ? 'selected' : ''}`}
            onClick={() => setTab(label)}
          >
            <Icon size={18} />
            {label}
            {label.includes('Request') && summary.pending > 0 && (
              <span className="nav-badge">{summary.pending}</span>
            )}
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="help-box">
            <Sun />
            <b>Make room to recharge.</b>
            <p>Healthy teams make space for rest and balance.</p>
          </div>

          <div className="user-chip">
            <span className="workspace-avatar">
              {user.name?.split(' ').map(x => x[0]).join('').slice(0, 2)}
            </span>
            <span>
              <b>{user.name}</b>
              <small>{roleName(role)}</small>
            </span>
            <button title="Sign out" onClick={logout}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="dash-main">
        <header className="dash-topbar">
          <div>
            <span>Workspace</span>
            <b>/ {tab}</b>
          </div>

          <div className="top-user">
            <span className="online-dot" />
            Signed in as {roleName(role)}
            <button onClick={logout}>
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </header>

        <section className="dash-content">
          <div className="dash-welcome">
            <div>
              <div className="date-label">
                {new Date().toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric'
                }).toUpperCase()}
              </div>

              <h1>{tab === 'Overview' ? `Hello, ${user.name.split(' ')[0]}` : tab}</h1>

              <p>
                {isEmployee
                  ? 'Your time off, clearly organized.'
                  : isManager
                    ? 'Keep your team’s leave requests moving.'
                    : 'A clear view of your people and leave operations.'}
              </p>
            </div>

            {(isEmployee || isManager || isHR) && (
              <button
                className="solid-button small"
                onClick={() => setShowLeave(true)}
              >
                <Plus size={17} /> New leave request
              </button>
            )}
          </div>

          {notice && (
            <div className="inline-notice">
              {notice}
              <button onClick={() => setNotice('')}>
                <X size={16} />
              </button>
            </div>
          )}

          {/* EMPLOYEE DIRECTORY */}
          {tab === 'Employees' && isHR ? (
            <>
              <div className="section-heading">
                <div>
                  <h2>Employee directory</h2>
                  <p>Create accounts and assign portal access.</p>
                </div>

                <button
                  className="solid-button small"
                  onClick={() => {
                    setShowCreate(true);
                    setCreatedCredential(null);
                  }}
                >
                  <UserPlus size={16} /> Create account
                </button>
              </div>

              <div className="data-card">
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>NAME</th>
                        <th>WORK EMAIL</th>
                        <th>ROLE</th>
                        <th>TEAM</th>
                        <th>STATUS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>

                    <tbody>
                      {people.map(p => (
                        <tr key={p.id}>
                          <td><b>{p.name}</b></td>
                          <td>{p.email}</td>
                          <td>{roleName(p.role)}</td>
                          <td>{p.teamName || '—'}</td>

                          <td>
                            <span className={`status-tag ${p.active ? 'approved' : 'rejected'}`}>
                              {p.active ? 'Active' : 'Inactive'}
                            </span>
                          </td>

                          <td>
                            <div className="action-pair">
                              <button
                                className="text-action"
                                onClick={() => startEdit(p)}
                                title="Edit employee"
                              >
                                <Pencil size={14} /> Edit
                              </button>

                              <button
                                className="text-action"
                                disabled={p.id === user.id}
                                onClick={() => toggleActive(p)}
                              >
                                {p.active ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {!people.length && (
                        <tr>
                          <td colSpan="6" className="empty-cell">
                            <Users size={26} />
                            <b>No employees found</b>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : tab === 'Reports' && isHR ? (
            <div className="stat-grid">
              {[
                ['Total requests', summary.total, ClipboardList, 'purple'],
                ['Pending', summary.pending, Clock3, 'amber'],
                ['Approved', summary.approved, Check, 'green'],
                ['Rejected', summary.rejected, X, 'red']
              ].map(([l, v, I, t]) => (
                <Stat key={l} label={l} value={v} Icon={I} tone={t} />
              ))}
            </div>
          ) : (
            <>
              <div className="stat-grid">
                {[
                  ['Total requests', summary.total, ClipboardList, 'purple'],
                  ['Pending', summary.pending, Clock3, 'amber'],
                  ['Approved', summary.approved, Check, 'green'],
                  ['Rejected', summary.rejected, X, 'red']
                ].map(([l, v, I, t]) => (
                  <Stat key={l} label={l} value={v} Icon={I} tone={t} />
                ))}
              </div>

              <div className="section-heading">
                <div>
                  <h2>
                    {isEmployee
                      ? 'My leave requests'
                      : isManager
                        ? 'Team leave requests'
                        : 'Recent leave requests'}
                  </h2>

                  <p>
                    {isEmployee
                      ? 'Track the status of your leave applications.'
                      : isManager
                        ? 'Review requests from employees assigned to your team.'
                        : 'Review and oversee company leave requests.'}
                  </p>
                </div>

                <div className="search-box">
                  <Search size={16} />
                  <input
                    placeholder="Search requests…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="data-card">
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        {!isEmployee && <th>EMPLOYEE</th>}
                        <th>LEAVE TYPE</th>
                        <th>DATES</th>
                        <th>DAYS</th>
                        <th>STATUS</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>

                    <tbody>
                      {pageItems.map(x => (
                        <tr key={x.id}>
                          {!isEmployee && (
                            <td>
                              <b>{x.employeeName}</b>
                              <small className="sub-cell">{x.email}</small>
                            </td>
                          )}

                          <td>{x.leaveType}</td>

                          <td>
                            <b>{fmt(x.startDate)}</b>
                            <small className="sub-cell">to {fmt(x.endDate)}</small>
                          </td>

                          <td>{days(x.startDate, x.endDate)}</td>

                          <td>
                            <span className={`status-tag ${x.status.toLowerCase()}`}>
                              {x.status}
                            </span>
                          </td>

                          <td>
                            {x.status === 'PENDING' && canDecide ? (
                              <div className="action-pair">
                                <button
                                  className="approve-btn"
                                  title="Approve"
                                  onClick={() => decide(x.id, 'APPROVED')}
                                >
                                  <Check size={15} />
                                </button>

                                <button
                                  className="reject-btn"
                                  title="Reject"
                                  onClick={() => decide(x.id, 'REJECTED')}
                                >
                                  <X size={15} />
                                </button>
                              </div>
                            ) : x.status === 'PENDING' && (isEmployee || isHR) ? (
                              <button
                                className="text-action danger"
                                onClick={() => cancel(x.id)}
                              >
                                Cancel
                              </button>
                            ) : (
                              <span className="muted-cell">—</span>
                            )}
                          </td>
                        </tr>
                      ))}

                      {!pageItems.length && (
                        <tr>
                          <td colSpan={isEmployee ? 5 : 6} className="empty-cell">
                            <CalendarDays size={26} />
                            <b>No leave requests found</b>
                            <span>New requests will appear here.</span>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="table-bottom">
                  Showing {pageItems.length} request
                  {pageItems.length === 1 ? '' : 's'}
                  <span>Data is protected by your account permissions</span>
                </div>
              </div>
            </>
          )}

          <div className="dash-footer">
            © {new Date().getFullYear()} Dayflow
            <span>Better workdays start here.</span>
          </div>
        </section>
      </main>

      {/* NEW: EDIT EMPLOYEE POPUP */}
      {editingPerson && isHR && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={saveEdit}>
            <button
              type="button"
              className="modal-close"
              onClick={() => setEditingPerson(null)}
            >
              <X />
            </button>

            <div className="panel-kicker">PEOPLE MANAGEMENT</div>
            <h2>Edit employee</h2>
            <p>Update employee details and team assignment.</p>

            <label>
              Full name
              <input
                type="text"
                required
                value={editPerson.name}
                onChange={e =>
                  setEditPerson({ ...editPerson, name: e.target.value })
                }
              />
            </label>

            <label>
              Work email
              <input
                type="email"
                required
                value={editPerson.email}
                onChange={e =>
                  setEditPerson({ ...editPerson, email: e.target.value })
                }
              />
            </label>

            <label>
              Team name
              <input
                type="text"
                value={editPerson.teamName}
                onChange={e =>
                  setEditPerson({ ...editPerson, teamName: e.target.value })
                }
                placeholder="e.g. Developer"
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setEditingPerson(null)}
              >
                Cancel
              </button>

              <button className="solid-button" disabled={busy}>
                {busy ? 'Saving…' : 'Save changes'}
                <Check size={16} />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* NEW LEAVE REQUEST POPUP */}
      {showLeave && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={createLeave}>
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowLeave(false)}
            >
              <X />
            </button>

            <div className="panel-kicker">TIME OFF</div>
            <h2>New leave request</h2>
            <p>Your identity is taken from your signed-in account.</p>

            <label>
              Leave type
              <select
                value={leave.leaveType}
                onChange={e =>
                  setLeave({ ...leave, leaveType: e.target.value })
                }
              >
                <option>Casual Leave</option>
                <option>Sick Leave</option>
                <option>Earned Leave</option>
                <option>Unpaid Leave</option>
              </select>
            </label>

            <div className="two-fields">
              <label>
                Start date
                <input
                  type="date"
                  required
                  value={leave.startDate}
                  onChange={e =>
                    setLeave({
                      ...leave,
                      startDate: e.target.value,
                      endDate:
                        leave.endDate < e.target.value
                          ? e.target.value
                          : leave.endDate
                    })
                  }
                />
              </label>

              <label>
                End date
                <input
                  type="date"
                  min={leave.startDate}
                  required
                  value={leave.endDate}
                  onChange={e =>
                    setLeave({ ...leave, endDate: e.target.value })
                  }
                />
              </label>
            </div>

            <label>
              Reason
              <textarea
                required
                rows="3"
                value={leave.reason}
                onChange={e =>
                  setLeave({ ...leave, reason: e.target.value })
                }
                placeholder="Briefly explain your leave request"
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowLeave(false)}
              >
                Cancel
              </button>

              <button className="solid-button" disabled={busy}>
                Submit request <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE ACCOUNT POPUP */}
      {showCreate && isHR && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={addPerson}>
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowCreate(false)}
            >
              <X />
            </button>

            <div className="panel-kicker">PEOPLE MANAGEMENT</div>
            <h2>Create an account</h2>
            <p>HR creates the account and assigns its access role.</p>

            <label>
              Full name
              <input
                required
                value={newPerson.name}
                onChange={e =>
                  setNewPerson({ ...newPerson, name: e.target.value })
                }
                placeholder="Employee full name"
              />
            </label>

            <label>
              Work email
              <input
                type="email"
                required
                value={newPerson.email}
                onChange={e =>
                  setNewPerson({ ...newPerson, email: e.target.value })
                }
                placeholder="name@company.com"
              />
            </label>

            <label>
              Role
              <select
                value={newPerson.role}
                onChange={e =>
                  setNewPerson({ ...newPerson, role: e.target.value })
                }
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="MANAGER">Manager</option>
                <option value="HR_ADMIN">HR Admin</option>
              </select>
            </label>

            <label>
              Team name
              <input
                value={newPerson.teamName}
                onChange={e =>
                  setNewPerson({ ...newPerson, teamName: e.target.value })
                }
                placeholder="e.g. Engineering"
              />
            </label>

            {createdCredential && (
              <div className="credential-box">
                <b>Account created – share this securely</b>
                <span>{createdCredential.email}</span>
                <code>{createdCredential.temporaryPassword}</code>
                <small>
                  The user must change this temporary password at first login.
                  This password is shown only now.
                </small>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    navigator.clipboard?.writeText(
                      `Email: ${createdCredential.email}\nTemporary password: ${createdCredential.temporaryPassword}`
                    )
                  }
                >
                  Copy credentials
                </button>
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setShowCreate(false);
                  setCreatedCredential(null);
                }}
              >
                Close
              </button>

              {!createdCredential && (
                <button className="solid-button" disabled={busy}>
                  Create account <Plus size={16} />
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, Icon, tone }) {
  return (
    <div className="stat-card">
      <div>
        <span>{label}</span>
        <i className={tone}><Icon size={18} /></i>
      </div>
      <b>{value}</b>
      <small>Based on accessible requests</small>
    </div>
  );
}
