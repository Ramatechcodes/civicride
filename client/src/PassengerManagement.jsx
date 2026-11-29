import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, Check, ChevronLeft, ChevronRight, Download, Eye, MoreHorizontal, Pause, Search, ShieldCheck, UserRound, X } from 'lucide-react';

const PAGE_SIZE = 6;
const statusLabel = value => value === 'banned' ? 'Blocked' : value === 'suspended' ? 'Suspended' : 'Active';
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const initials = name => String(name || '?').trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();

export default function PassengerManagement({ users = [], rides = [], api, onRefresh, notify }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [joined, setJoined] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [menuFor, setMenuFor] = useState(null);
  const passengers = useMemo(() => users.filter(person => person.role === 'passenger'), [users]);
  const filtered = useMemo(() => passengers.filter(person => {
    const text = `${person.name || ''} ${person.email || ''} ${person.phone || ''} ${person._id || ''}`.toLowerCase();
    const created = person.createdAt ? new Date(person.createdAt) : null;
    const age = created ? (Date.now() - created.getTime()) / 86400000 : Infinity;
    return (!query || text.includes(query.trim().toLowerCase())) &&
      (status === 'all' || (person.accountStatus || 'active') === status) &&
      (joined === 'all' || (joined === '30' ? age <= 30 : joined === '365' ? age <= 365 : age > 365));
  }), [passengers, query, status, joined]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const rideStats = person => {
    const own = rides.filter(ride => String(ride.passenger?._id || ride.passenger) === String(person._id));
    return { total: own.length, completed: own.filter(ride => ride.status === 'completed').length, cancelled: own.filter(ride => ride.status === 'cancelled').length, recent: own.slice(0, 5) };
  };
  const counts = {
    total: passengers.length,
    active: passengers.filter(person => !person.accountStatus || person.accountStatus === 'active').length,
    suspended: passengers.filter(person => person.accountStatus === 'suspended').length,
    blocked: passengers.filter(person => person.accountStatus === 'banned').length,
    recent: passengers.filter(person => person.createdAt && (Date.now() - new Date(person.createdAt).getTime()) <= 30 * 86400000).length,
  };
  const exportCsv = () => {
    const fields = ['name', 'email', 'phone', '_id', 'accountStatus', 'createdAt'];
    const csv = [fields.join(','), ...filtered.map(person => fields.map(field => { const value = String(person[field] ?? '').replaceAll('"', '""'); return `"${/^[=+\-@\t\r]/.test(value) ? `'${value}` : value}"`; }).join(','))].join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'civicride-passengers.csv'; link.click(); URL.revokeObjectURL(link.href);
  };
  async function submitAction() {
    if (!action || busy) return;
    if (action.type === 'status' && action.status !== 'active' && reason.trim().length < 3) { notify('Enter a reason of at least 3 characters.'); return; }
    setBusy(true);
    try {
      const response = action.type === 'delete'
        ? await api(`/admin/users/${action.person._id}`, { method: 'DELETE' })
        : await api(`/admin/users/${action.person._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: action.status, reason: reason.trim() }) });
      notify(response.message || 'Passenger updated.'); setAction(null); setReason(''); setSelected(null); await onRefresh?.();
    } catch (error) { notify(error.message || 'Could not update passenger.'); }
    finally { setBusy(false); }
  }
  const openAction = (type, person, nextStatus) => { setMenuFor(null); setAction({ type, person, status: nextStatus }); setReason(''); };
  const actionText = action?.type === 'delete' ? 'Delete passenger' : action?.status === 'active' ? 'Reactivate passenger' : action?.status === 'suspended' ? 'Suspend passenger' : 'Block passenger';
  return <div className="passenger-page">
    <div className="passenger-heading"><div><h1>Passengers</h1><p>Manage and monitor passenger accounts</p></div><button className="passenger-export" onClick={exportCsv}><Download size={15}/> Export Report</button></div>
    <div className="passenger-stats">
      {[["Total Passengers", counts.total, UserRound, 'blue'], ['Active Passengers', counts.active, Check, 'green'], ['Suspended', counts.suspended, Pause, 'amber'], ['Blocked', counts.blocked, AlertTriangle, 'red']].map(([label, value, Icon, color]) => <article className="passenger-stat" key={label}><span className={`passenger-stat-icon ${color}`}><Icon size={19}/></span><div><small>{label}</small><b>{value.toLocaleString()}</b>{label === 'Total Passengers' && <small className="passenger-new-count">+ {counts.recent.toLocaleString()} joined in the last 30 days</small>}</div></article>)}
    </div>
    <div className="passenger-filters"><label className="passenger-search"><Search size={17}/><input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Search by name, email, or phone..."/></label><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} aria-label="Filter by account status"><option value="all">All Status</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="banned">Blocked</option></select><label className="passenger-date-filter"><CalendarDays size={15}/><select value={joined} onChange={event => { setJoined(event.target.value); setPage(1); }} aria-label="Filter registration date"><option value="all">Any joined date</option><option value="30">Last 30 days</option><option value="365">Last year</option><option value="older">More than a year</option></select></label><button className="passenger-search-button" onClick={() => setPage(1)}>Search</button></div>
    <div className="passenger-table-wrap"><table className="passenger-table"><thead><tr><th>Passenger</th><th>Email</th><th>Phone</th><th>Status</th><th>Total Rides</th><th>Joined</th><th>Actions</th></tr></thead><tbody>{pageRows.map(person => <tr key={person._id}><td><div className="passenger-person"><span className="passenger-avatar">{initials(person.name)}</span><div><b>{person.name || 'Unnamed passenger'}</b><small>#{String(person._id).slice(-8)}</small></div></div></td><td>{person.email || '—'}</td><td>{person.phone || '—'}</td><td><span className={`passenger-badge ${person.accountStatus || 'active'}`}>{statusLabel(person.accountStatus || 'active')}</span></td><td>{rideStats(person).total}</td><td>{dateLabel(person.createdAt)}</td><td><div className="passenger-row-actions"><button aria-label={`View ${person.name}`} title="View profile" onClick={() => setSelected(person)}><Eye size={16}/></button><button aria-label={`Actions for ${person.name}`} title="More actions" onClick={() => setMenuFor(menuFor === person._id ? null : person._id)}><MoreHorizontal size={17}/></button>{menuFor === person._id && <div className="passenger-action-menu">{(person.accountStatus === 'active' || !person.accountStatus) ? <><button onClick={() => openAction('status', person, 'suspended')}>Suspend</button><button onClick={() => openAction('status', person, 'banned')}>Block</button></> : <button onClick={() => openAction('status', person, 'active')}>Reactivate</button>}<button className="danger" onClick={() => openAction('delete', person)}>Delete</button></div>}</div></td></tr>)}</tbody></table>{pageRows.length === 0 && <div className="passenger-empty">No passengers match these filters.</div>}</div>
    <div className="passenger-pagination"><span>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length.toLocaleString()} passengers in the loaded records</span><div><button aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(value => value - 1)}><ChevronLeft size={17}/></button><b>{page} / {pages}</b><button aria-label="Next page" disabled={page >= pages} onClick={() => setPage(value => value + 1)}><ChevronRight size={17}/></button></div></div>
    {selected && <div className="passenger-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setSelected(null); }}><section className="passenger-dialog passenger-profile" role="dialog" aria-modal="true" aria-labelledby="passenger-profile-title"><button className="passenger-close" onClick={() => setSelected(null)} aria-label="Close"><X/></button><div className="passenger-profile-head"><span className="passenger-avatar large">{initials(selected.name)}</span><div><h2 id="passenger-profile-title">{selected.name}</h2><span className={`passenger-badge ${selected.accountStatus || 'active'}`}>{statusLabel(selected.accountStatus || 'active')}</span></div></div><h3>Personal information</h3><dl><div><dt>Email</dt><dd>{selected.email || '—'}</dd></div><div><dt>Phone</dt><dd>{selected.phone || '—'}</dd></div><div><dt>Passenger ID</dt><dd>{selected._id}</dd></div><div><dt>Registration date</dt><dd>{dateLabel(selected.createdAt)}</dd></div><div><dt>Email verified</dt><dd>{selected.emailVerified ? 'Verified' : 'Not verified'}</dd></div><div><dt>Phone verified</dt><dd>{selected.phoneVerified ? 'Verified' : 'Not verified'}</dd></div><div><dt>Status reason</dt><dd>{selected.accountStatusReason || '—'}</dd></div></dl><h3>Ride information</h3><div className="passenger-ride-summary"><b>{rideStats(selected).total}</b><span>Total rides from currently loaded ride records</span><b>{rideStats(selected).completed}</b><span>Completed</span><b>{rideStats(selected).cancelled}</b><span>Cancelled</span></div><div className="passenger-recent-rides">{rideStats(selected).recent.map(ride => <div key={ride._id}><span>{ride.pickup?.address || 'Pickup'} → {ride.destination?.address || 'Destination'}</span><small>{ride.status} · {dateLabel(ride.createdAt)}</small></div>)}{!rideStats(selected).recent.length && <p>No matching ride records are available.</p>}</div><p className="passenger-limitation"><ShieldCheck size={15}/> Last activity and spending are not provided by the existing admin API.</p></section></div>}
    {action && <div className="passenger-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setAction(null); }}><section className="passenger-dialog passenger-confirm" role="alertdialog" aria-modal="true" aria-labelledby="passenger-action-title"><button className="passenger-close" onClick={() => setAction(null)} disabled={busy} aria-label="Close"><X/></button><span className="passenger-confirm-icon"><AlertTriangle/></span><h2 id="passenger-action-title">{actionText}</h2><p>{action.type === 'delete' ? `Permanently delete ${action.person.name} and remove access to this account? Historical rides and incidents are retained.` : `Confirm changing ${action.person.name}’s account to ${statusLabel(action.status).toLowerCase()}.`}</p>{action.type === 'status' && action.status !== 'active' && <label>Reason<textarea value={reason} onChange={event => setReason(event.target.value.slice(0, 500))} maxLength={500} rows={3} placeholder="Provide the reason for this account action" required/></label>}<div className="passenger-confirm-actions"><button className="passenger-cancel" onClick={() => setAction(null)} disabled={busy}>Cancel</button><button className={action.type === 'delete' || action.status === 'banned' ? 'passenger-danger-button' : 'passenger-primary-button'} onClick={submitAction} disabled={busy}>{busy ? 'Saving…' : actionText}</button></div></section></div>}
  </div>;
}
