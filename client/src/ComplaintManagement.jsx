import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Eye, MapPin, MessageSquareWarning, Search, ShieldAlert, X } from 'lucide-react';

const PAGE_SIZE = 5;
const statusLabel = status => ({ open: 'Open', acknowledged: 'Acknowledged', resolved: 'Resolved' }[status] || 'Unknown');
const kindLabel = kind => ({ sos: 'SOS Alert', safety_report: 'Safety Report' }[kind] || 'Incident');
const dateLabel = value => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

function IncidentTrend({ incidents, days }) {
  const points = useMemo(() => {
    const today = new Date(); today.setHours(23, 59, 59, 999);
    const start = new Date(today); start.setDate(today.getDate() - days + 1); start.setHours(0, 0, 0, 0);
    const groups = days === 7 ? 7 : days === 30 ? 10 : 12;
    return Array.from({ length: groups }, (_, index) => {
      const from = new Date(start); from.setDate(start.getDate() + Math.floor(index * days / groups));
      const to = new Date(start); to.setDate(start.getDate() + Math.floor((index + 1) * days / groups));
      const rows = incidents.filter(item => { const date = new Date(item.createdAt || 0); return date >= from && date < to; });
      return { label: days === 7 ? from.toLocaleDateString(undefined, { weekday: 'short' }) : from.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }), total: rows.length, resolved: rows.filter(item => item.status === 'resolved').length, open: rows.filter(item => item.status === 'open').length };
    });
  }, [incidents, days]);
  const max = Math.max(1, ...points.map(point => point.total));
  return <div className="cm-trend" aria-label={`Incident reports from loaded records over the last ${days} days`}><div className="cm-trend-grid"><span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span></div><div className="cm-trend-bars" style={{ '--cm-bars': points.length }}>{points.map((point, index) => <div key={`${point.label}-${index}`} title={`${point.label}: ${point.total} incidents, ${point.resolved} resolved`}><span className="cm-bar" style={{ height: `${Math.max(point.total ? 5 : 0, point.total / max * 100)}%` }}><i style={{ height: `${point.total ? point.resolved / point.total * 100 : 0}%` }}/></span><small>{point.label}</small></div>)}</div></div>;
}

export default function ComplaintManagement({ incidents = [], api, onRefresh, notify }) {
  const [period, setPeriod] = useState(30);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(incidents[0]?._id || '');
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');
  const selected = incidents.find(item => String(item._id) === String(selectedId));
  useEffect(() => { if (!selectedId && incidents.length) setSelectedId(String(incidents[0]._id)); }, [incidents, selectedId]);
  const openCount = incidents.filter(item => item.status === 'open').length;
  const acknowledgedCount = incidents.filter(item => item.status === 'acknowledged').length;
  const resolvedCount = incidents.filter(item => item.status === 'resolved').length;
  const kinds = [...new Set(incidents.map(item => item.kind).filter(Boolean))];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase(); const now = Date.now();
    return incidents.filter(item => {
      const text = [item._id, item.kind, item.note, item.reporter?.name, item.reporter?.email, item.reporter?.phone, item.ride?._id, item.ride?.pickup?.address, item.ride?.destination?.address].join(' ').toLowerCase();
      const date = item.createdAt ? new Date(item.createdAt).getTime() : NaN; const age = (now - date) / 86400000;
      return (!q || text.includes(q)) && (kind === 'all' || item.kind === kind) && (status === 'all' || item.status === status) && (dateRange === 'all' || (Number.isFinite(date) && (dateRange === '7' ? age <= 7 : dateRange === '30' ? age <= 30 : age > 30)));
    }).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }, [incidents, query, kind, status, dateRange]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const categories = kinds.map(value => ({ value, label: kindLabel(value), count: incidents.filter(item => item.kind === value).length }));
  const denominator = Math.max(1, incidents.length);
  const setFilter = setter => event => { setter(event.target.value); setPage(1); };

  async function updateStatus(item, next) {
    if (updatingId) return;
    if (next === 'resolved' && !window.confirm(`Resolve this ${kindLabel(item.kind).toLowerCase()}?`)) return;
    setUpdatingId(String(item._id)); setError('');
    try {
      const result = await api(`/admin/incidents/${encodeURIComponent(item._id)}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      notify?.(result?.message || `Incident marked ${statusLabel(next).toLowerCase()}.`);
      await onRefresh?.();
    } catch (err) {
      setError(err?.message || 'Could not update this incident.');
    } finally { setUpdatingId(''); }
  }

  return <div className="complaint-management">
    <div className="cm-heading"><span><MessageSquareWarning size={25}/></span><div><h1>Complaints Management</h1><p>Review and resolve customer and safety reports</p></div><div className="cm-heading-actions"><select value={period} onChange={event => setPeriod(Number(event.target.value))} aria-label="Incident trend range"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select><button onClick={onRefresh}><Check size={14}/> Refresh</button></div></div>
    <div className="cm-stats-grid">
      <article><span className="cm-stat-icon blue"><MessageSquareWarning size={18}/></span><div><small>Incidents Loaded</small><b>{incidents.length.toLocaleString()}</b><em>Latest records from admin API</em></div></article>
      <article><span className="cm-stat-icon green"><Check size={18}/></span><div><small>Resolved</small><b>{resolvedCount.toLocaleString()}</b><em>{incidents.length ? `${(resolvedCount / denominator * 100).toFixed(1)}% of loaded records` : 'No incident records loaded'}</em></div></article>
      <article><span className="cm-stat-icon amber"><Clock3 size={18}/></span><div><small>Acknowledged</small><b>{acknowledgedCount.toLocaleString()}</b><em>Awaiting further action</em></div></article>
      <article><span className="cm-stat-icon red"><AlertCircle size={18}/></span><div><small>Open</small><b>{openCount.toLocaleString()}</b><em>Requires review</em></div></article>
    </div>
    <div className="cm-insight-grid">
      <section className="cm-card cm-chart-card"><header><h2><ShieldAlert size={16}/> Incident Trends</h2><div className="cm-legend"><span><i className="total"/>Total</span><span><i className="resolved"/>Resolved</span><span><i className="open"/>Open</span></div></header><IncidentTrend incidents={incidents} days={period}/><p className="cm-caption">Daily report counts from available incident records</p></section>
      <section className="cm-card cm-category-card"><header><h2><AlertCircle size={16}/> Report Types</h2></header><div className="cm-category-body"><div className="cm-donut" style={{ background: categories.length ? `conic-gradient(${categories.map((item, index) => { const start = categories.slice(0, index).reduce((sum, cat) => sum + cat.count, 0) / denominator * 100; const end = start + item.count / denominator * 100; return `${['#246ef2', '#13aa67', '#f59e0b', '#9b4de0'][index % 4]} ${start}% ${end}%`; }).join(', ')})` : '#e7ebf1' }}><div><b>{incidents.length}</b><small>Loaded</small></div></div><ul>{categories.length ? categories.map((item, index) => <li key={item.value}><i style={{ background: ['#246ef2', '#13aa67', '#f59e0b', '#9b4de0'][index % 4] }}/><span>{item.label}<small>{item.count} · {(item.count / denominator * 100).toFixed(1)}%</small></span></li>) : <li>No report types returned</li>}</ul></div><p className="cm-caption">Categories use incident kinds supplied by the API</p></section>
      <section className="cm-card cm-recent-card"><header><h2><MessageSquareWarning size={16}/> Recent Reports</h2><span>Latest {Math.min(4, incidents.length)}</span></header>{incidents.slice(0, 4).map(item => <button className="cm-recent-row" key={item._id} onClick={() => setSelectedId(String(item._id))}><span className="cm-avatar">{(item.reporter?.name || '?').trim().charAt(0).toUpperCase()}</span><span className="cm-recent-copy"><b>{item.reporter?.name || 'Reporter'}</b><small>{item.note || kindLabel(item.kind)}</small></span><span className={`cm-status ${item.status || 'unknown'}`}>{statusLabel(item.status)}</span><time>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</time></button>)}{!incidents.length && <p className="cm-empty">No incident reports have been submitted.</p>}</section>
    </div>
    <div className="cm-workspace">
      <section className="cm-list-card"><div className="cm-toolbar"><label className="cm-search"><Search size={15}/><input value={query} onChange={setFilter(setQuery)} placeholder="Search by ID, reporter, or description..."/></label><select value={kind} onChange={setFilter(setKind)} aria-label="Filter report type"><option value="all">All Report Types</option>{kinds.map(item => <option key={item} value={item}>{kindLabel(item)}</option>)}</select><select value={status} onChange={setFilter(setStatus)} aria-label="Filter incident status"><option value="all">All Statuses</option><option value="open">Open</option><option value="acknowledged">Acknowledged</option><option value="resolved">Resolved</option></select><label className="cm-date"><CalendarDays size={14}/><select value={dateRange} onChange={setFilter(setDateRange)} aria-label="Filter date"><option value="all">Any Date</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="older">Older</option></select></label></div>
        {error && <p className="cm-error" role="alert">{error}</p>}
        <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Incident</th><th>Reporter</th><th>Type</th><th>Status</th><th>Submitted</th><th>Actions</th></tr></thead><tbody>{pageRows.map(item => <tr key={item._id} className={String(item._id) === String(selectedId) ? 'selected' : ''}><td><b>#{String(item._id).slice(-8).toUpperCase()}</b></td><td><b>{item.reporter?.name || 'Reporter'}</b><small>{item.reporter?.phone || item.reporter?.email || 'No contact returned'}</small></td><td>{kindLabel(item.kind)}</td><td><span className={`cm-status ${item.status || 'unknown'}`}>{statusLabel(item.status)}</span></td><td>{dateLabel(item.createdAt)}</td><td><button className="cm-view" aria-label={`View incident ${item._id}`} title="View incident" onClick={() => setSelectedId(String(item._id))}><Eye size={14}/></button></td></tr>)}</tbody></table>{!pageRows.length && <p className="cm-empty">No incident reports match these filters.</p>}</div>
        <div className="cm-pagination"><span>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} loaded reports</span><div><button disabled={page <= 1} aria-label="Previous page" onClick={() => setPage(value => value - 1)}><ChevronLeft size={15}/></button><b>{page}</b><span>of {pages}</span><button disabled={page >= pages} aria-label="Next page" onClick={() => setPage(value => value + 1)}><ChevronRight size={15}/></button></div></div>
      </section>
      <aside className="cm-detail-card"><header><h2><ShieldAlert size={16}/> Incident Details</h2>{selected && <button onClick={() => setSelectedId('')} aria-label="Clear selected incident"><X size={15}/></button>}</header>{selected ? <><div className="cm-detail-id"><span className={`cm-status ${selected.status || 'unknown'}`}>{statusLabel(selected.status)}</span><b>#{String(selected._id).slice(-8).toUpperCase()}</b></div><div className="cm-reporter"><span className="cm-avatar large">{(selected.reporter?.name || '?').trim().charAt(0).toUpperCase()}</span><div><b>{selected.reporter?.name || 'Reporter'}</b><small>{selected.reporter?.phone || 'Phone not provided'}</small><small>{selected.reporter?.email || 'Email not provided'}</small></div></div><dl className="cm-detail-list"><div><dt><AlertCircle size={13}/> Report type</dt><dd>{kindLabel(selected.kind)}</dd></div><div><dt><MapPin size={13}/> Related ride</dt><dd>{selected.ride ? `#${String(selected.ride._id).slice(-8).toUpperCase()} · ${selected.ride.status || 'Unknown status'}` : 'No ride details returned'}</dd></div><div><dt><CalendarDays size={13}/> Submitted</dt><dd>{dateLabel(selected.createdAt)}</dd></div><div><dt><Check size={13}/> Current status</dt><dd>{statusLabel(selected.status)}</dd></div>{selected.resolvedAt && <div><dt><Check size={13}/> Resolved</dt><dd>{dateLabel(selected.resolvedAt)}</dd></div>}{Number.isFinite(selected.location?.lat) && Number.isFinite(selected.location?.lng) && <div><dt><MapPin size={13}/> Reported location</dt><dd><a href={`https://www.google.com/maps?q=${selected.location.lat},${selected.location.lng}`} target="_blank" rel="noreferrer">Open map location</a></dd></div>}</dl><div className="cm-message"><b>Report details</b><p>{selected.note || 'No description was provided.'}</p></div><div className="cm-actions">{selected.status === 'open' && <button className="cm-secondary" disabled={Boolean(updatingId)} onClick={() => updateStatus(selected, 'acknowledged')}>{updatingId === String(selected._id) ? 'Updating…' : 'Acknowledge'}</button>}{selected.status !== 'resolved' && <button className="cm-primary" disabled={Boolean(updatingId)} onClick={() => updateStatus(selected, 'resolved')}>{updatingId === String(selected._id) ? 'Updating…' : 'Resolve Incident'}</button>}</div></> : <div className="cm-empty cm-detail-empty">Select a report to review its available details.</div>}</aside>
    </div>
    <p className="cm-limitation">The API returns up to 500 SOS and safety reports. Priority, assignment, investigation notes, and a separate complaint workflow are not available.</p>
  </div>;
}
