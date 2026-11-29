import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, CarFront, ChartNoAxesColumnIncreasing, Check, ChevronRight, CircleDollarSign, Clock3, Download, FileBarChart, RefreshCw, ShieldAlert, Star, Users } from 'lucide-react';

const REPORTS = [
  { id: 'rides', title: 'Ride Report', description: 'Ride activity, status and fare records', icon: CarFront },
  { id: 'payments', title: 'Payment Report', description: 'Payment method, status and fare on rides', icon: CircleDollarSign },
  { id: 'users', title: 'User Report', description: 'Account role and creation date', icon: Users },
  { id: 'drivers', title: 'Driver Report', description: 'Driver approval and online status', icon: CarFront },
  { id: 'incidents', title: 'Incident Report', description: 'SOS and safety incident status', icon: ShieldAlert },
  { id: 'ratings', title: 'Ratings Report', description: 'Ratings attached to loaded ride records', icon: Star },
  { id: 'activity', title: 'Activity Report', description: 'Recent platform activity events', icon: Activity },
];
const dateValue = item => item?.requestedAt || item?.createdAt || item?.updatedAt || null;
const displayDate = value => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const money = value => value == null || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(Number(value));
const idText = value => String(value?._id || value?.id || '');

function rowsFor(report, { rides, users, drivers, incidents, activity }) {
  if (report === 'rides') return rides.map(item => ({ id: idText(item), name: `Ride ${idText(item).slice(-8).toUpperCase()}`, type: item.category || '—', status: item.status || 'Unknown', date: dateValue(item), value: money(item.finalFare ?? item.estimatedFare), search: [idText(item), item.status, item.category, item.paymentStatus, item.paymentMethod, item.pickup?.address, item.destination?.address].join(' ') }));
  if (report === 'payments') return rides.map(item => ({ id: idText(item), name: `Ride ${idText(item).slice(-8).toUpperCase()}`, type: item.paymentMethod || '—', status: item.paymentStatus || 'Unknown', date: dateValue(item), value: money(item.finalFare ?? item.estimatedFare), search: [idText(item), item.paymentStatus, item.paymentMethod, item.paymentTxRef, item.paymentTransactionId].join(' ') }));
  if (report === 'users') return users.map(item => ({ id: idText(item), name: item.name || 'Account', type: item.role || 'Unknown role', status: item.accountStatus || 'active', date: dateValue(item), value: '—', search: [idText(item), item.name, item.role, item.accountStatus].join(' ') }));
  if (report === 'drivers') return drivers.map(item => ({ id: idText(item), name: item.name || 'Driver', type: item.driverStatus || 'Unknown review status', status: item.driverOnline ? 'Online' : 'Offline', date: dateValue(item), value: item.rating == null ? '—' : `${Number(item.rating).toFixed(1)} rating`, search: [idText(item), item.name, item.driverStatus, item.driverOnline ? 'online' : 'offline'].join(' ') }));
  if (report === 'incidents') return incidents.map(item => ({ id: idText(item), name: `Incident ${idText(item).slice(-8).toUpperCase()}`, type: item.kind || 'Incident', status: item.status || 'Unknown', date: dateValue(item), value: '—', search: [idText(item), item.kind, item.status].join(' ') }));
  if (report === 'ratings') return rides.filter(item => item.rating != null).map(item => ({ id: idText(item), name: `Ride ${idText(item).slice(-8).toUpperCase()}`, type: item.category || '—', status: `${Number(item.rating).toFixed(1)} / 5`, date: dateValue(item), value: `${Number(item.rating).toFixed(1)} / 5`, search: [idText(item), item.category, item.rating, item.review].join(' ') }));
  if (report === 'activity') return activity.map(item => ({ id: idText(item), name: String(item.action || 'Platform activity').replaceAll('_', ' '), type: item.entityType || 'Activity', status: item.actorRole || 'System', date: dateValue(item), value: '—', search: [idText(item), item.action, item.entityType, item.actorName, item.actorRole, item.details].join(' ') }));
  return [];
}

function ActivityChart({ rows, range }) {
  const points = useMemo(() => {
    const end = new Date(); end.setHours(23, 59, 59, 999);
    const start = new Date(end); start.setDate(end.getDate() - range + 1); start.setHours(0, 0, 0, 0);
    const count = range === 7 ? 7 : range === 30 ? 10 : 12;
    return Array.from({ length: count }, (_, i) => {
      const from = new Date(start); from.setDate(start.getDate() + Math.floor(i * range / count));
      const to = new Date(start); to.setDate(start.getDate() + Math.floor((i + 1) * range / count));
      const items = rows.filter(row => { const date = new Date(row.date || 0); return date >= from && date < to; });
      return { label: range === 7 ? from.toLocaleDateString(undefined, { weekday: 'short' }) : from.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }), value: items.length };
    });
  }, [rows, range]);
  const max = Math.max(1, ...points.map(point => point.value));
  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${28 + index * (464 / Math.max(1, points.length - 1))} ${125 - point.value / max * 102}`).join(' ');
  return <div className="rm-chart-wrap"><svg className="rm-chart" viewBox="0 0 510 158" preserveAspectRatio="none" role="img" aria-label={`Loaded ${rows.length} report records over the selected ${range} day range`}>
    {[23, 57, 91, 125].map((y, index) => <g key={y}><line x1="28" x2="498" y1={y} y2={y}/><text x="2" y={y + 3}>{Math.round((3 - index) / 3 * max)}</text></g>)}
    <path className="rm-chart-area" d={`${path} L 492 125 L 28 125 Z`}/><path className="rm-chart-line" d={path}/>
    {points.map((point, index) => <g key={index}><circle cx={28 + index * (464 / Math.max(1, points.length - 1))} cy={125 - point.value / max * 102} r="2.8"><title>{point.label}: {point.value} records</title></circle></g>)}
    {points.map((point, index) => <text className="rm-chart-label" key={`label-${index}`} x={28 + index * (464 / Math.max(1, points.length - 1))} y="149" textAnchor="middle">{point.label}</text>)}
  </svg></div>;
}

export default function ReportManagement({ stats: providedStats, rides = [], users = [], drivers = [], incidents = [], activity = [], lastUpdated, onRefresh }) {
  const stats = providedStats || {};
  const [reportType, setReportType] = useState('rides');
  const [range, setRange] = useState(30);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [exportedCount, setExportedCount] = useState(0);
  const pageSize = 5;
  const effectiveType = reportType === 'overview' ? 'rides' : reportType;
  const sources = { rides, users, drivers, incidents, activity };
  const loadedRows = useMemo(() => rowsFor(effectiveType, sources), [effectiveType, rides, users, drivers, incidents, activity]);
  const statusOptions = [...new Set(loadedRows.map(row => row.status).filter(Boolean))].sort();
  const filtered = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - range + 1);
    const q = query.trim().toLowerCase();
    return loadedRows.filter(row => {
      const time = new Date(row.date || 0).getTime();
      return Number.isFinite(time) && time >= start.getTime() && (!q || row.search.toLowerCase().includes(q)) && (status === 'all' || row.status === status);
    }).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [loadedRows, range, query, status]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const selectedReport = REPORTS.find(item => item.id === effectiveType) || REPORTS[0];
  const ratings = rides.filter(ride => ride.rating != null).map(ride => Number(ride.rating)).filter(Number.isFinite);
  const averageRating = ratings.length ? (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1) : '—';
  const rideCategories = ['economy', 'comfort', 'xl'].map(category => ({ category, count: rides.filter(ride => ride.category === category).length })).filter(item => item.count);
  const categoryTotal = Math.max(1, rideCategories.reduce((sum, item) => sum + item.count, 0));
  const completedLoaded = rides.filter(ride => ride.status === 'completed').length;
  const canceledLoaded = rides.filter(ride => ride.status === 'cancelled').length;
  const rangeStart = new Date(); rangeStart.setHours(0, 0, 0, 0); rangeStart.setDate(rangeStart.getDate() - range + 1);

  function chooseType(type) { setReportType(type); setStatus('all'); setQuery(''); setPage(1); setGeneratedAt(null); }
  function exportCsv(type = reportType) {
    const exportType = type === 'overview' ? 'rides' : type;
    const source = rowsFor(exportType, sources);
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - range + 1);
    const isCurrent = exportType === effectiveType;
    const q = isCurrent ? query.trim().toLowerCase() : '';
    const data = source.filter(row => {
      const time = new Date(row.date || 0).getTime();
      return Number.isFinite(time) && time >= start.getTime() && (!q || !isCurrent || row.search.toLowerCase().includes(q)) && (!isCurrent || status === 'all' || row.status === status);
    }).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    if (!data.length) return;
    const safe = value => { const text = String(value ?? ''); const protectedText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text; return `"${protectedText.replaceAll('"', '""')}"`; };
    const headers = ['Record ID', 'Name', 'Type', 'Status', 'Date', 'Value'];
    const csv = [headers.map(safe).join(','), ...data.map(row => [row.id, row.name, row.type, row.status, row.date ? new Date(row.date).toISOString() : '', row.value].map(safe).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a');
    link.href = url; link.download = `civicride-${exportType}-report-last-${range}-days.csv`; link.click(); URL.revokeObjectURL(url);
    setExportedCount(data.length); setGeneratedAt(new Date());
  }

  return <div className="report-management">
    <div className="rm-heading"><span><FileBarChart size={25}/></span><div><h1>Reports Management</h1><p>Review platform metrics and export reports from available admin data</p></div><div className="rm-heading-actions"><select value={range} onChange={event => { setRange(Number(event.target.value)); setPage(1); setGeneratedAt(null); }} aria-label="Report date range"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select><button onClick={() => exportCsv()} disabled={!filtered.length}><Download size={14}/> Export CSV</button><button onClick={onRefresh}><RefreshCw size={13}/> Refresh</button></div></div>
    <div className="rm-notice"><Activity size={16}/><p>{!lastUpdated && stats.rides == null ? 'Waiting for admin dashboard data. ' : ''}Summary cards use global admin totals where available. Charts and CSV exports use records loaded by the admin API: up to 500 rides, users and incidents, 300 drivers, and 200 activity events. Historical report storage and scheduling are not supported.</p></div>
    <div className="rm-stats-grid">
      <article><span className="rm-icon blue"><CarFront size={18}/></span><div><small>Total Rides</small><b>{stats.rides == null ? '—' : Number(stats.rides).toLocaleString()}</b><em>Global admin total</em></div></article>
      <article><span className="rm-icon green"><CircleDollarSign size={18}/></span><div><small>Completed Ride Fare</small><b>{stats.grossCompletedFare == null ? '—' : money(stats.grossCompletedFare)}</b><em>Global completed-fare aggregate</em></div></article>
      <article><span className="rm-icon purple"><Users size={18}/></span><div><small>Total Accounts</small><b>{stats.users == null ? '—' : Number(stats.users).toLocaleString()}</b><em>Global admin total</em></div></article>
      <article><span className="rm-icon amber"><Star size={18}/></span><div><small>Avg Ride Rating</small><b>{averageRating}{averageRating !== '—' && <small> / 5</small>}</b><em>{ratings.length ? `${ratings.length} rated loaded rides` : 'No rated rides loaded'}</em></div></article>
    </div>
    <div className="rm-tabs" role="tablist" aria-label="Report categories">{[['overview', 'Overview'], ...REPORTS.filter(report => report.id !== 'ratings' || rides.some(ride => ride.rating != null)).map(report => [report.id, report.title.replace(' Report', '')])].map(([id, label]) => <button key={id} className={reportType === id ? 'active' : ''} role="tab" aria-selected={reportType === id} onClick={() => chooseType(id)}>{label}</button>)}</div>
    <div className="rm-analytics-grid">
      <section className="rm-card rm-chart-card"><header><h2><ChartNoAxesColumnIncreasing size={16}/> {reportType === 'overview' ? 'Ride Activity' : `${selectedReport.title} Activity`}</h2><span>Last {range} days · loaded records</span></header><ActivityChart rows={reportType === 'overview' ? rowsFor('rides', sources) : filtered} range={range}/><div className="rm-chart-foot">{reportType === 'overview' ? `${rides.length} recent rides available; trend reflects records returned by the dashboard.` : `${filtered.length} matching ${selectedReport.title.toLowerCase()} records in the selected date range.`}</div></section>
      <section className="rm-card rm-insights"><header><h2><Activity size={16}/> Platform Insights</h2></header><div className="rm-insight-row"><span className="blue"><CarFront size={16}/></span><div><b>Completed Rides</b><small>{stats.completedRides == null ? 'Unavailable' : `${Number(stats.completedRides).toLocaleString()} global total`}</small></div><strong>{stats.completedRides == null ? '—' : Number(stats.completedRides).toLocaleString()}</strong></div><div className="rm-insight-row"><span className="green"><CircleDollarSign size={16}/></span><div><b>Completed Fare</b><small>Global aggregate</small></div><strong>{stats.grossCompletedFare == null ? '—' : money(stats.grossCompletedFare)}</strong></div><div className="rm-insight-row"><span className="purple"><Users size={16}/></span><div><b>Drivers Online</b><small>Recent GPS heartbeat</small></div><strong>{stats.driversOnline == null ? '—' : Number(stats.driversOnline).toLocaleString()}</strong></div><div className="rm-insight-row"><span className="red"><AlertTriangle size={16}/></span><div><b>Safety Reports</b><small>Loaded records only</small></div><strong>{incidents.length.toLocaleString()}</strong></div></section>
      <section className="rm-card rm-categories"><header><h2><Activity size={16}/> Ride Categories</h2><span>Latest {rides.length}</span></header>{rideCategories.length ? <><div className="rm-donut" style={{ background: `conic-gradient(${rideCategories.map((item, index) => { const start = rideCategories.slice(0, index).reduce((sum, category) => sum + category.count, 0) / categoryTotal * 100; const end = start + item.count / categoryTotal * 100; return `${['#246ef2', '#13aa67', '#f59e0b'][index]} ${start}% ${end}%`; }).join(', ')})` }}><div><b>{rides.length.toLocaleString()}</b><small>Rides</small></div></div><ul>{rideCategories.map((item, index) => <li key={item.category}><i style={{ background: ['#246ef2', '#13aa67', '#f59e0b'][index] }}/><span>{item.category}<small>{item.count} · {(item.count / categoryTotal * 100).toFixed(1)}%</small></span></li>)}</ul></> : <p className="rm-empty">No ride category data loaded.</p>}<small className="rm-caption">Status counts in loaded records: {completedLoaded} completed · {canceledLoaded} cancelled</small></section>
    </div>
    <div className="rm-content-grid">
      <section className="rm-list-card"><div className="rm-list-heading"><h2><FileBarChart size={16}/> Detailed Reports</h2><label className="rm-search"><input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder={`Search ${reportType === 'overview' ? 'rides' : selectedReport.title.toLowerCase()}...`} aria-label="Search report records"/></label><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} aria-label="Filter report status"><option value="all">All Statuses</option>{statusOptions.map(option => <option key={option} value={option}>{option}</option>)}</select></div>
        {REPORTS.filter(report => report.id !== 'ratings' || rides.some(ride => ride.rating != null)).map(report => { const Icon = report.icon; const reportRows = rowsFor(report.id, sources); const hasRowsInRange = report.id === effectiveType ? filtered.length > 0 : reportRows.some(row => row.date && new Date(row.date) >= rangeStart); return <div className="rm-report-type" key={report.id}><span className="rm-report-icon"><Icon size={15}/></span><div><b>{report.title}</b><small>{report.description} · {reportRows.length.toLocaleString()} available</small></div><button onClick={() => chooseType(report.id)}><span>Preview</span><ChevronRight size={13}/></button><button className="rm-export-small" aria-label={`Export ${report.title} CSV`} title={`Export ${report.title} CSV`} disabled={!hasRowsInRange} onClick={() => exportCsv(report.id)}><Download size={14}/></button></div>; })}
        <div className="rm-preview-heading"><b>{selectedReport.title} Preview</b><span>{filtered.length} matching records</span></div>
        <div className="rm-table-wrap"><table className="rm-table"><thead><tr><th>Record</th><th>Type</th><th>{effectiveType === 'activity' ? 'Actor Role' : effectiveType === 'ratings' ? 'Rating' : 'Status'}</th><th>Date</th><th>Value</th></tr></thead><tbody>{pageRows.map(row => <tr key={row.id}><td><b>{row.name}</b><small>#{row.id.slice(-8).toUpperCase()}</small></td><td>{row.type}</td><td><span className="rm-status">{row.status}</span></td><td>{displayDate(row.date)}</td><td>{row.value}</td></tr>)}</tbody></table>{!pageRows.length && <p className="rm-empty">No records match this report, date range, and filter.</p>}</div>
        <div className="rm-pagination"><span>Showing {filtered.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</span><div><button disabled={page <= 1} aria-label="Previous page" onClick={() => setPage(value => value - 1)}>‹</button><b>{page}</b><span>of {pages}</span><button disabled={page >= pages} aria-label="Next page" onClick={() => setPage(value => value + 1)}>›</button></div></div>
        {generatedAt && <p className="rm-generated" role="status">CSV downloaded from {exportedCount} matching records at {generatedAt.toLocaleTimeString()}.</p>}
      </section>
      <aside className="rm-history-card"><header><h2><ClockNoIcon/> Report History</h2></header><div className="rm-history-empty"><Clock3 size={22}/><b>Saved report history unavailable</b><p>The backend does not store generated reports or scheduled jobs. CSV files are generated locally from the current dashboard data.</p></div><div className="rm-export-limits"><b>Export formats</b><span><Check size={13}/> CSV · generated from loaded records</span><span>PDF and Excel export are not configured</span><span>Report scheduling is not supported</span></div></aside>
    </div>
  </div>;
}

function ClockNoIcon() { return <Clock3 size={16}/>; }
