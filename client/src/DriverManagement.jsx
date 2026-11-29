import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, CarFront, Check, ChevronLeft, ChevronRight, Clock3, Download, Eye, FileCheck2, MapPin, MoreHorizontal, Search, ShieldCheck, UserRound, X } from 'lucide-react';
import OpsMap from './OpsMap.jsx';
import DriverApprovals from './DriverApprovals.jsx';

const PAGE_SIZE = 5;
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const fresh = driver => driver.currentLocation?.updatedAt && Date.now() - new Date(driver.currentLocation.updatedAt).getTime() < 120000;
const live = driver => Boolean(driver.onlineStateKnown && driver.driverOnline && fresh(driver));
const initials = name => String(name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

export default function DriverManagement({ drivers = [], users = [], rides = [], stats = {}, apiBase, token, api, onChanged, notify }) {
  const platformStats = stats || {};
  const [section, setSection] = useState('fleet');
  const [search, setSearch] = useState('');
  const [approval, setApproval] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [joined, setJoined] = useState('all');
  const [page, setPage] = useState(1);
  const [profile, setProfile] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [docPreview, setDocPreview] = useState(null);

  const onlineById = useMemo(() => new Map(users.filter(user => user.role === 'driver').map(user => [String(user._id), Boolean(user.driverOnline)])), [users]);
  const accountById = useMemo(() => new Map(users.filter(user => user.role === 'driver').map(user => [String(user._id), user])), [users]);
  const fleet = useMemo(() => drivers.map(driver => ({ ...driver, driverOnline: onlineById.has(String(driver._id)) ? onlineById.get(String(driver._id)) : driver.driverOnline, onlineStateKnown: onlineById.has(String(driver._id)) || typeof driver.driverOnline === 'boolean' })), [drivers, onlineById]);
  const driverAccounts = useMemo(() => users.filter(user => user.role === 'driver'), [users]);
  const totalLoaded = fleet.length;
  const pendingCount = Number(platformStats.driversPending ?? driverAccounts.filter(driver => driver.driverStatus === 'pending').length);
  const approvedCount = Number(platformStats.driversApproved ?? driverAccounts.filter(driver => driver.driverStatus === 'approved').length);
  const rejectedCount = fleet.filter(driver => driver.driverStatus === 'rejected').length;
  const onlineInLoaded = fleet.filter(live).length;
  const offlineInLoaded = fleet.filter(driver => driver.onlineStateKnown && !live(driver)).length;
  const approvedLoaded = fleet.filter(driver => driver.driverStatus === 'approved').length;
  const pendingLoaded = fleet.filter(driver => driver.driverStatus === 'pending').length;
  const approvalPercent = totalLoaded ? Math.round(approvedLoaded / totalLoaded * 100) : 0;
  const suspendedInLoaded = fleet.filter(driver => accountById.get(String(driver._id))?.accountStatus === 'suspended').length;
  const visible = useMemo(() => fleet.filter(driver => {
    const q = search.trim().toLowerCase();
    const haystack = [driver.name, driver.email, driver.phone, driver.vehicle?.plateNumber].join(' ').toLowerCase();
    const isOnline = live(driver);
    const accountStatus = accountById.get(String(driver._id))?.accountStatus || 'active';
    const created = driver.createdAt ? new Date(driver.createdAt) : null;
    const age = created ? (Date.now() - created.getTime()) / 86400000 : Infinity;
    return (!q || haystack.includes(q)) && (approval === 'all' || driver.driverStatus === approval) &&
      (availability === 'all' || (availability === 'online' ? isOnline : driver.onlineStateKnown && !isOnline)) &&
      (accountFilter === 'all' || accountStatus === accountFilter) &&
      (joined === 'all' || (joined === '30' ? age <= 30 : joined === '365' ? age <= 365 : age > 365));
  }), [fleet, accountById, search, approval, availability, accountFilter, joined]);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageRows = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const rideStats = driver => {
    const own = rides.filter(ride => String(ride.driver?._id || ride.driver) === String(driver._id));
    return { total: own.length, completed: own.filter(ride => ride.status === 'completed').length, cancelled: own.filter(ride => ride.status === 'cancelled').length, recent: own.slice(0, 6) };
  };
  const exportCsv = () => {
    const fields = ['name', 'email', 'phone', '_id', 'driverStatus', 'createdAt'];
    const rows = visible.map(driver => fields.map(key => {
      const raw = key === '_id' ? driver._id : driver[key];
      const value = String(raw ?? '').replaceAll('"', '""');
      return `"${/^[=+\-@\t\r]/.test(value) ? `'${value}` : value}"`;
    }).join(','));
    const link = window.document.createElement('a');
    link.href = URL.createObjectURL(new Blob([[fields.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    link.download = 'civicride-drivers-loaded.csv'; link.click(); URL.revokeObjectURL(link.href);
  };
  const openAction = (type, driver) => { setAction({ type, driver }); setReason(''); setMenuFor(null); };
  async function submitAction() {
    if (!action || busy) return;
    if (action.type === 'suspend' && reason.trim().length < 3) { notify('Enter a reason of at least 3 characters.'); return; }
    setBusy(true);
    try {
      if (action.type === 'suspend' || action.type === 'reactivate') {
        const result = await api(`/admin/users/${action.driver._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: action.type === 'suspend' ? 'suspended' : 'active', reason: action.type === 'suspend' ? reason.trim() : '' }) });
        notify(result.message || 'Driver account updated.');
      }
      setAction(null); setReason(''); await onChanged?.();
    } catch (error) { notify(error.message || 'Could not update driver.'); }
    finally { setBusy(false); }
  }
  async function previewDocument(driver, doc) {
    setDocPreview({ driver, doc, loading: true, error: '', url: '', mime: '' });
    try {
      const response = await fetch(`${apiBase}/admin/drivers/${driver._id}/documents/${doc._id}/file`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.message || `Could not load document (${response.status})`); }
      const blob = await response.blob();
      setDocPreview(current => current?.doc._id === doc._id ? { ...current, loading: false, url: URL.createObjectURL(blob), mime: blob.type } : current);
    } catch (error) { setDocPreview(current => current?.doc._id === doc._id ? { ...current, loading: false, error: error.message } : current); }
  }
  function closeDocument() { setDocPreview(current => { if (current?.url) URL.revokeObjectURL(current.url); return null; }); }

  if (section === 'applications') return <div className="driver-management"><div className="driver-section-switch"><button onClick={() => setSection('fleet')}>Driver List</button><button className="selected" onClick={() => setSection('applications')}>Applications & Documents</button></div><DriverApprovals drivers={fleet} apiBase={apiBase} token={token} api={api} onChanged={onChanged} notify={notify}/></div>;

  const listMenu = <div className="driver-section-switch"><button className="selected" onClick={() => setSection('fleet')}>Driver List</button><button onClick={() => setSection('applications')}>Applications & Documents <span>{pendingCount}</span></button></div>;
  return <div className="driver-management">
    <div className="driver-title-row"><div className="driver-title-icon"><CarFront size={24}/></div><div><h1>Drivers</h1><p>Review, manage and monitor driver accounts</p></div><div className="driver-title-actions"><button onClick={exportCsv}><Download size={15}/> Export Report</button></div></div>
    <div className="driver-stats-grid">
      <article><span className="driver-stat-icon blue"><UserRound size={18}/></span><div><small>Drivers Loaded</small><b>{totalLoaded.toLocaleString()}</b><em>Latest 300 from driver endpoint</em></div></article>
      <article><span className="driver-stat-icon green"><Check size={18}/></span><div><small>Approved</small><b>{approvedCount.toLocaleString()}</b><em>Platform total</em></div></article>
      <article><span className="driver-stat-icon amber"><Clock3 size={18}/></span><div><small>Pending Review</small><b>{pendingCount.toLocaleString()}</b><em>Platform total</em></div></article>
      <article><span className="driver-stat-icon red"><X size={18}/></span><div><small>Rejected</small><b>{rejectedCount.toLocaleString()}</b><em>In loaded drivers</em></div></article>
    </div>
    <div className="driver-insight-grid">
      <section className="driver-card driver-map-card"><header><h2><MapPin size={16}/> Live Driver Locations</h2><span className="driver-live-dot">{Number(platformStats.driversOnline || 0).toLocaleString()} live</span></header><OpsMap drivers={fleet}/></section>
      <section className="driver-card driver-status-card"><header><h2><Activity size={16}/> Driver Status</h2></header><div className="driver-status-content"><div className="driver-donut" style={{ '--approved-pct': `${approvalPercent}%` }}><div><b>{approvalPercent}%</b><small>Approved</small></div></div><ul><li><i className="green"/><span>Approved<small>{approvedLoaded.toLocaleString()} · loaded records</small></span></li><li><i className="amber"/><span>Pending<small>{pendingLoaded.toLocaleString()} · loaded records</small></span></li><li><i className="red"/><span>Rejected<small>{rejectedCount.toLocaleString()} · loaded records</small></span></li><li><i className="amber"/><span>Suspended<small>{suspendedInLoaded.toLocaleString()} · loaded records</small></span></li><li><i className="gray"/><span>Offline<small>{offlineInLoaded.toLocaleString()} · known loaded records</small></span></li></ul></div></section>
      <section className="driver-card driver-quick-card"><header><h2><CarFront size={16}/> Quick Actions</h2></header><div className="driver-quick-actions"><button onClick={() => setSection('applications')}><UserRound size={16}/> Review Pending Drivers <b>{pendingCount}</b></button><button onClick={() => setSection('applications')}><ShieldCheck size={16}/> Verify Documents</button><button onClick={() => { setAccountFilter('suspended'); setPage(1); }}><AlertTriangle size={16}/> Manage Suspensions</button><button onClick={() => window.document.querySelector('.driver-list-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><FileCheck2 size={16}/> Browse Driver List</button></div></section>
    </div>
    <section className="driver-card driver-list-card"><header><h2><UserRound size={17}/> Driver List</h2><div className="driver-filters"><label><Search size={15}/><input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Search drivers..."/></label><select aria-label="Approval status" value={approval} onChange={event => { setApproval(event.target.value); setPage(1); }}><option value="all">All Statuses</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select><select aria-label="Online status" value={availability} onChange={event => { setAvailability(event.target.value); setPage(1); }}><option value="all">All Availability</option><option value="online">Online</option><option value="offline">Offline</option></select><select aria-label="Registration date" value={joined} onChange={event => { setJoined(event.target.value); setPage(1); }}><option value="all">Any joined date</option><option value="30">Last 30 days</option><option value="365">Last year</option><option value="older">Over a year</option></select></div></header>
      <div className="driver-list-switch-filter">{listMenu}<select aria-label="Account status" value={accountFilter} onChange={event => { setAccountFilter(event.target.value); setPage(1); }}><option value="all">All Accounts</option><option value="active">Active</option><option value="suspended">Suspended</option></select></div>
      <div className="driver-table-wrap"><table className="driver-table"><thead><tr><th>Driver</th><th>Contact</th><th>Vehicle</th><th>Status</th><th>Online</th><th>Rating</th><th>Joined</th><th>Actions</th></tr></thead><tbody>{pageRows.map(driver => {
        const online = live(driver);
        const vehicle = driver.vehicle || {};
        const account = accountById.get(String(driver._id));
        const rating = Number(driver.rating);
        return <tr key={driver._id}><td><div className="driver-person"><span>{initials(driver.name)}</span><div><b>{driver.name || 'Unnamed driver'}</b><small>#{String(driver._id).slice(-8)}</small></div></div></td><td><b>{driver.phone || '—'}</b><small>{driver.email || '—'}</small></td><td><b>{[vehicle.make, vehicle.model].filter(Boolean).join(' ') || 'Not provided'}</b><small>{vehicle.plateNumber || 'No registration'}</small></td><td><span className={`driver-badge ${driver.driverStatus || 'pending'}`}>{driver.driverStatus || 'pending'}</span></td><td><span className={`driver-online ${online ? 'is-online' : ''}`}><i/>{online ? 'Online' : driver.onlineStateKnown ? 'Offline' : 'Unknown'}</span></td><td>{Number.isFinite(rating) && rating > 0 ? `★ ${rating.toFixed(1)}` : '—'}</td><td>{dateLabel(driver.createdAt)}</td><td><div className="driver-row-actions"><button aria-label={`View ${driver.name}`} title="View driver" onClick={() => setProfile(driver)}><Eye size={15}/></button><button aria-label={`More actions for ${driver.name}`} title="More actions" onClick={() => setMenuFor(menuFor === driver._id ? null : driver._id)}><MoreHorizontal size={16}/></button>{menuFor === driver._id && <div className="driver-action-menu">{account?.accountStatus === 'suspended' ? <button onClick={() => openAction('reactivate', driver)}>Reactivate</button> : <button onClick={() => openAction('suspend', driver)}>Suspend</button>}<button onClick={() => { setProfile(driver); setMenuFor(null); }}>View profile</button></div>}</div></td></tr>;
      })}</tbody></table>{!pageRows.length && <div className="driver-empty">{fleet.length ? 'No drivers match these filters.' : 'No driver records are available.'}</div>}</div>
      <div className="driver-pagination"><span>Showing {visible.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, visible.length)} of {visible.length} loaded drivers</span><div><button disabled={page <= 1} onClick={() => setPage(n => n - 1)} aria-label="Previous page"><ChevronLeft size={16}/></button><b>{page}</b><span>of {pages}</span><button disabled={page >= pages} onClick={() => setPage(n => n + 1)} aria-label="Next page"><ChevronRight size={16}/></button></div></div>
    </section>

    {profile && <div className="driver-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setProfile(null); }}><section className="driver-modal driver-profile-modal" role="dialog" aria-modal="true" aria-labelledby="driver-profile-name"><button className="driver-modal-close" onClick={() => setProfile(null)} aria-label="Close"><X/></button><div className="driver-profile-heading"><span className="driver-avatar-large">{initials(profile.name)}</span><div><h2 id="driver-profile-name">{profile.name}</h2><span className={`driver-badge ${profile.driverStatus}`}>{profile.driverStatus}</span></div></div><h3>Personal information</h3><dl><div><dt>Email</dt><dd>{profile.email || '—'}</dd></div><div><dt>Phone</dt><dd>{profile.phone || '—'}</dd></div><div><dt>Driver ID</dt><dd>{profile._id}</dd></div><div><dt>Joined</dt><dd>{dateLabel(profile.createdAt)}</dd></div><div><dt>Approval reviewed</dt><dd>{dateLabel(profile.driverReviewedAt)}</dd></div><div><dt>Online state</dt><dd>{profile.driverOnline && fresh(profile) ? 'Online, recent GPS' : 'Offline or no recent GPS'}</dd></div><div><dt>Review note</dt><dd>{profile.driverReviewNote || '—'}</dd></div></dl><h3>Vehicle information</h3><dl><div><dt>Vehicle</dt><dd>{[profile.vehicle?.year, profile.vehicle?.make, profile.vehicle?.model].filter(Boolean).join(' ') || 'Not provided'}</dd></div><div><dt>Registration</dt><dd>{profile.vehicle?.plateNumber || '—'}</dd></div><div><dt>Type / color</dt><dd>{[profile.vehicle?.vehicleType, profile.vehicle?.color].filter(Boolean).join(' · ') || '—'}</dd></div></dl><h3>Verification documents</h3><div className="driver-doc-list">{(profile.driverDocuments || []).length ? profile.driverDocuments.map(doc => <div key={doc._id}><span><b>{doc.kind.replaceAll('_', ' ')}</b><small>{doc.status} · {dateLabel(doc.uploadedAt)}</small></span><button onClick={() => previewDocument(profile, doc)}><Eye size={14}/> Preview</button></div>) : <p>No document submissions found.</p>}</div><h3>Driver performance</h3><div className="driver-performance"><span><b>{rideStats(profile).total}</b><small>Rides in loaded history</small></span><span><b>{rideStats(profile).completed}</b><small>Completed</small></span><span><b>{rideStats(profile).cancelled}</b><small>Cancelled</small></span><span><b>{Number(profile.rating) > 0 ? Number(profile.rating).toFixed(1) : '—'}</b><small>Rating</small></span></div><p className="driver-profile-note">Rides reflect the latest records returned by the existing dashboard. Earnings, passenger feedback and suspension history are not included in the available admin data.</p></section></div>}
    {docPreview && <div className="driver-overlay" onMouseDown={event => { if (event.target === event.currentTarget) closeDocument(); }}><section className="driver-modal driver-document-modal" role="dialog" aria-modal="true" aria-label="Driver document preview"><button className="driver-modal-close" onClick={closeDocument} aria-label="Close"><X/></button><h2>{docPreview.doc.kind.replaceAll('_', ' ')}</h2><p>{docPreview.driver.name} · {docPreview.doc.originalName || 'Uploaded file'} · {dateLabel(docPreview.doc.uploadedAt)} · {docPreview.doc.status}</p>{docPreview.loading ? <div className="driver-document-placeholder">Loading securely…</div> : docPreview.error ? <div className="driver-document-placeholder">{docPreview.error}</div> : docPreview.mime === 'application/pdf' ? <iframe title="Driver document preview" src={docPreview.url}/> : <img src={docPreview.url} alt={`${docPreview.doc.kind} for ${docPreview.driver.name}`}/>}</section></div>}
    {action && <div className="driver-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setAction(null); }}><section className="driver-modal driver-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="driver-action-title"><button className="driver-modal-close" onClick={() => setAction(null)} disabled={busy} aria-label="Close"><X/></button><span className="driver-confirm-icon"><AlertTriangle/></span><h2 id="driver-action-title">{action.type === 'suspend' ? 'Suspend driver account?' : 'Reactivate driver account?'}</h2><p>{action.type === 'suspend' ? `This prevents ${action.driver.name} from using the driver account until it is reactivated.` : `Restore driver account access for ${action.driver.name}?`}</p>{action.type === 'suspend' && <label>Reason<textarea value={reason} onChange={event => setReason(event.target.value.slice(0, 500))} rows={3} maxLength={500} placeholder="Provide a reason for this action" required/></label>}<div><button onClick={() => setAction(null)} disabled={busy}>Cancel</button><button className={action.type === 'suspend' ? 'danger' : 'primary'} onClick={submitAction} disabled={busy}>{busy ? 'Saving…' : action.type === 'suspend' ? 'Suspend Driver' : 'Reactivate Driver'}</button></div></section></div>}
  </div>;
}
