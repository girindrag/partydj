import { useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from 'firebase/auth'
import {
  ADMIN_EMAIL,
  fetchAdminDashboardData,
  isAdminUser,
  isFirebaseConfigured,
  logoutUser,
  signInWithGoogle,
  type AdminLoginEvent,
  type AdminUserRecord,
} from '../lib/firebase'
import { ChevronLeft, SearchIcon } from '../components/Icons'

interface AdminDashboardProps {
  user: User | null
  onBack: () => void
}

function fmtDateTime(ms: number | null | undefined): string {
  if (!ms) return '—'
  return new Date(ms).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export function AdminDashboard({ user, onBack }: AdminDashboardProps) {
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [events, setEvents] = useState<AdminLoginEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [queryText, setQueryText] = useState('')
  const [tab, setTab] = useState<'users' | 'events'>('users')

  const isAdmin = isAdminUser(user)

  const loadData = useCallback(async () => {
    if (!isAdmin) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetchAdminDashboardData()
      setUsers(res.users)
      setEvents(res.events)
    } catch (e: unknown) {
      setError((e as { message?: string })?.message ?? 'Failed to load login records.')
    } finally {
      setLoading(false)
    }
  }, [isAdmin])

  useEffect(() => {
    if (isAdmin) void loadData()
  }, [isAdmin, loadData])

  const filteredUsers = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.device ?? '').toLowerCase().includes(q),
    )
  }, [users, queryText])

  const filteredEvents = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    if (!q) return events
    return events.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.device ?? '').toLowerCase().includes(q),
    )
  }, [events, queryText])

  const stats = useMemo(() => {
    const now = Date.now()
    const dayAgo = now - 24 * 60 * 60 * 1000
    const active24h = users.filter((u) => (u.lastLoginMs ?? 0) >= dayAgo).length
    const totalLogins = users.reduce((sum, u) => sum + u.loginCount, 0)
    const totalSets = users.reduce((sum, u) => sum + u.setsPlayed, 0)
    return { totalUsers: users.length, active24h, totalLogins, totalSets }
  }, [users])

  const exportCsv = () => {
    const rows = [
      ['Name', 'Email', 'Login Count', 'Sets Played', 'Last Set', 'Device', 'Timezone', 'First Login', 'Last Login'],
      ...users.map((u) => [
        u.name,
        u.email,
        String(u.loginCount),
        String(u.setsPlayed),
        u.lastSetTitle ?? '',
        u.device ?? '',
        u.timezone ?? '',
        fmtDateTime(u.firstLoginMs),
        fmtDateTime(u.lastLoginMs),
      ]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `partydj-logins-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="screen admin-screen">
      <div className="wrap admin-wrap">
        <header className="lists-head">
          <button className="btn btn-ghost" onClick={onBack} style={{ padding: '10px 16px', fontSize: 16 }}>
            <ChevronLeft style={{ width: 16, height: 16 }} /> Back to Party DJ
          </button>
          <div className="brand-lockup">
            <span className="brand-dot" />
            PARTY DJ · ADMIN
          </div>
        </header>

        {!isFirebaseConfigured && (
          <div className="admin-card" style={{ marginTop: 28 }}>
            <h1 className="h2">Firebase Setup Required</h1>
            <p className="sub" style={{ marginTop: 8 }}>
              Configure <code>VITE_FIREBASE_*</code> and <code>VITE_ADMIN_EMAIL</code> in GitHub Actions Variables (see{' '}
              <code>ADMIN_GUIDE.md</code>) so logins from all web users are stored in Firestore and visible here.
            </p>
          </div>
        )}

        {isFirebaseConfigured && !user && (
          <div className="admin-card" style={{ marginTop: 28, maxWidth: 520 }}>
            <div className="eyebrow">Restricted</div>
            <h1 className="h2" style={{ marginTop: 8 }}>Admin Login Required</h1>
            <p className="sub" style={{ marginTop: 8 }}>
              Sign in with your configured Admin Google account ({ADMIN_EMAIL || 'not configured'}) to inspect user
              logins.
            </p>
            <button
              className="btn btn-lime btn-lg"
              style={{ marginTop: 20 }}
              onClick={() => void signInWithGoogle()}
            >
              Sign in with Google
            </button>
          </div>
        )}

        {isFirebaseConfigured && user && !isAdmin && (
          <div className="admin-card" style={{ marginTop: 28, maxWidth: 540 }}>
            <div className="eyebrow" style={{ color: 'var(--danger)' }}>Access Denied</div>
            <h1 className="h2" style={{ marginTop: 8 }}>Not an Admin Account</h1>
            <p className="sub" style={{ marginTop: 8 }}>
              You are signed in as <b>{user.email}</b>. Only the configured Admin account can view login details.
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="btn btn-ghost" onClick={() => void logoutUser()}>
                Sign out
              </button>
              <button className="btn btn-lime" onClick={onBack}>
                Return to Party DJ
              </button>
            </div>
          </div>
        )}

        {isFirebaseConfigured && user && isAdmin && (
          <div className="admin-body">
            <div className="admin-title-row">
              <div>
                <div className="eyebrow">Admin Dashboard · {user.email}</div>
                <h1 className="h1" style={{ marginTop: 6 }}>
                  Login Activity<span className="lime">.</span>
                </h1>
              </div>
              <div className="admin-top-btns">
                <button className="btn btn-ghost" onClick={() => void loadData()} disabled={loading}>
                  {loading ? 'Refreshing…' : 'Refresh'}
                </button>
                <button className="btn btn-ghost" onClick={exportCsv} disabled={!users.length}>
                  Export CSV
                </button>
                <button className="btn btn-ghost" onClick={() => void logoutUser()}>
                  Sign out
                </button>
              </div>
            </div>

            {error && (
              <div className="auth-err" style={{ marginTop: 14 }}>
                {error}
              </div>
            )}

            <div className="admin-stats">
              <div className="admin-stat">
                <strong>{stats.totalUsers}</strong>
                <span>Logged-in Users</span>
              </div>
              <div className="admin-stat">
                <strong>{stats.totalLogins}</strong>
                <span>Total Logins</span>
              </div>
              <div className="admin-stat">
                <strong>{stats.active24h}</strong>
                <span>Active (24h)</span>
              </div>
              <div className="admin-stat">
                <strong>{stats.totalSets}</strong>
                <span>Sets Played</span>
              </div>
            </div>

            <div className="admin-controls">
              <div className="admin-tabs">
                <button
                  className={`chip ${tab === 'users' ? '' : ''}`}
                  data-on={tab === 'users'}
                  onClick={() => setTab('users')}
                >
                  Users ({filteredUsers.length})
                </button>
                <button
                  className="chip"
                  data-on={tab === 'events'}
                  onClick={() => setTab('events')}
                >
                  Login Log ({filteredEvents.length})
                </button>
              </div>

              <div className="artist-search" style={{ maxWidth: 360, margin: 0 }}>
                <SearchIcon style={{ width: 16, height: 16, color: 'var(--faint)' }} />
                <input
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Filter by name, email, or device"
                  aria-label="Filter login details"
                />
              </div>
            </div>

            {tab === 'users' && (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Logins</th>
                      <th>Sets Played</th>
                      <th>Device / TZ</th>
                      <th>First Login</th>
                      <th>Last Login</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.uid}>
                        <td>
                          <div className="admin-user-cell">
                            {u.photoURL ? <img src={u.photoURL} alt="" /> : <span className="admin-avatar-fallback">{(u.name || u.email || '?')[0]}</span>}
                            <div>
                              <div className="admin-user-name">{u.name || 'Unnamed'}</div>
                              {u.lastSetTitle && <div className="admin-user-sub">Last: {u.lastSetTitle}</div>}
                            </div>
                          </div>
                        </td>
                        <td>{u.email}</td>
                        <td>{u.loginCount}</td>
                        <td>{u.setsPlayed}</td>
                        <td>
                          {u.device ?? 'Web'}
                          {u.timezone ? <div className="admin-user-sub">{u.timezone}</div> : null}
                        </td>
                        <td>{fmtDateTime(u.firstLoginMs)}</td>
                        <td>{fmtDateTime(u.lastLoginMs)}</td>
                      </tr>
                    ))}
                    {!filteredUsers.length && (
                      <tr>
                        <td colSpan={7} className="admin-empty">
                          {loading ? 'Loading users…' : 'No matching login records yet.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'events' && (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>User</th>
                      <th>Email</th>
                      <th>Provider</th>
                      <th>Device</th>
                      <th>Screen</th>
                      <th>Timezone</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td>{fmtDateTime(ev.loggedInMs)}</td>
                        <td>{ev.name || 'Unnamed'}</td>
                        <td>{ev.email}</td>
                        <td>{ev.provider}</td>
                        <td>{ev.device ?? 'Web'}</td>
                        <td>{ev.screenSize || '—'}</td>
                        <td>{ev.timezone || '—'}</td>
                      </tr>
                    ))}
                    {!filteredEvents.length && (
                      <tr>
                        <td colSpan={7} className="admin-empty">
                          {loading ? 'Loading login events…' : 'No login events recorded yet.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
