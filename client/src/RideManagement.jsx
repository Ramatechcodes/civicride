import { useEffect, useMemo, useState } from 'react';
import { Activity, CalendarDays, CarFront, Check, ChevronLeft, ChevronRight, Clock3, CreditCard, Download, Eye, MapPin, Search, X } from 'lucide-react';
import RideMap from './RideMap.jsx';

const PAGE_SIZE = 5;
const ACTIVE = ['requested', 'accepted', 'arriving', 'in_progress'];
const STATUS_LABEL = { requested: 'Requested', accepted: 'Accepted', arriving: 'Driver Approaching', in_progress: 'In Progress', active: 'Active', completed: 'Completed', cancelled: 'Cancelled' };
const statusLabel = status => STATUS_LABEL[status] || status || 'Unknown';
const dateLabel = (value, withTime = false) => value ? new Date(value).toLocaleString(undefined, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }) : '—';
const money = value => value == null ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(Number(value) || 0);
const identity = value => String(value?._id || value || '');
const hasValidPoint = point => Number.isFinite(Number(point?.lat)) && Number.isFinite(Number(point?.lng)) && Math.abs(Number(point.lat)) <= 90 && Math.abs(Number(point.lng)) <= 180;
const isFresh = driver => Boolean(driver?.currentLocation?.updatedAt && Date.now() - new Date(driver.currentLocation.updatedAt).getTime() < 120000 && hasValidPoint(driver.currentLocation));
const csvCell = input => { const value = String(input ?? '').replaceAll('"', '""'); return `"${/^[=+\-@\t\r]/.test(value) ? `'${value}` : value}"`; };

function RideTrend({ rides, days }) {
  const points = useMemo(() => {
    const end = new Date(); end.setHours(23, 59, 59, 999);
    const start = new Date(end); start.setDate(end.getDate() - days + 1); start.setHours(0, 0, 0, 0);
    const groups = days === 7 ? 7 : days === 30 ? 10 : 12;
    return Array.from({ length: groups }, (_, index) => {
      const from = new Date(start); from.setDate(start.getDate() + Math.floor(index * days / groups));
      const to = new Date(start); to.setDate(start.getDate() + Math.floor((index + 1) * days / groups));
      const items = rides.filter(ride => { const created = new Date(ride.requestedAt || ride.createdAt || 0); return created >= from && created < to; });
      return { label: days === 7 ? from.toLocaleDateString(undefined, { weekday: 'short' }) : from.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }), rides: items.length, completed: items.filter(ride => ride.status === 'completed').length };
    });
  }, [rides, days]);
  const max = Math.max(1, ...points.map(point => point.rides));
  return <div className="ride-trend" aria-label={`Ride requests over the last ${days} days`}>
    <div className="ride-trend-grid"><span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span></div>
    <div className="ride-trend-bars" style={{ '--ride-bars': points.length }}>{points.map((point, index) => <div key={`${point.label}-${index}`} title={`${point.label}: ${point.rides} rides, ${point.completed} completed`}><span className="ride-bar-total" style={{ height: `${Math.max(point.rides ? 5 : 0, point.rides / max * 100)}%` }}><i style={{ height: `${point.rides ? point.completed / point.rides * 100 : 0}%` }}/></span><small>{point.label}</small></div>)}</div>
  </div>;
}

export default function RideManagement({ rides = [], drivers = [], stats = {}, api, notify, onRefresh }) {
  const platformStats = stats || {};
  const [period, setPeriod] = useState(30);
  const [status, setStatus] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [category, setCategory] = useState('all');
  const [datePreset, setDatePreset] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [liveRideId, setLiveRideId] = useState('');
  const [statusRides, setStatusRides] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    if (status === 'all') { setStatusRides(null); setStatusError(''); setStatusLoading(false); return undefined; }
    let cancelled = false;
    setStatusRides(null); setStatusLoading(true); setStatusError('');
    api(`/admin/rides?status=${encodeURIComponent(status)}`)
      .then(result => { if (!cancelled) setStatusRides(result.rides || []); })
      .catch(error => { if (!cancelled) { setStatusError(error.message || 'Could not load rides for this status.'); setStatusRides([]); } })
      .finally(() => { if (!cancelled) setStatusLoading(false); });
    return () => { cancelled = true; };
  }, [status]);

  const records = status === 'all' ? rides : (statusRides ?? rides.filter(ride => ride.status === status));
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    return records.filter(ride => {
      const text = [ride._id, ride.passenger?.name, ride.passenger?.email, ride.passenger?.phone, ride.driver?.name, ride.driver?.email, ride.driver?.phone, ride.pickup?.address, ride.destination?.address].join(' ').toLowerCase();
      const created = ride.requestedAt || ride.createdAt ? new Date(ride.requestedAt || ride.createdAt).getTime() : NaN;
      const age = (now - created) / 86400000;
      return (!q || text.includes(q)) && (status === 'all' || ride.status === status) &&
        (paymentStatus === 'all' || ride.paymentStatus === paymentStatus) &&
        (paymentMethod === 'all' || ride.paymentMethod === paymentMethod) &&
        (category === 'all' || ride.category === category) &&
        (datePreset === 'all' || (Number.isFinite(created) && (datePreset === '7' ? age <= 7 : datePreset === '30' ? age <= 30 : age > 30)));
    });
  }, [records, query, status, paymentStatus, paymentMethod, category, datePreset]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeRides = useMemo(() => rides.filter(ride => ACTIVE.includes(ride.status)), [rides]);
  const liveRide = activeRides.find(ride => identity(ride) === liveRideId) || activeRides[0];
  const liveDriver = liveRide?.driver ? drivers.find(driver => identity(driver) === identity(liveRide.driver)) : null;
  const validLiveDriver = isFresh(liveDriver) ? liveDriver : null;
  const cancelledLoaded = rides.filter(ride => ride.status === 'cancelled').length;
  const requestedLoaded = rides.filter(ride => ride.status === 'requested').length;
  const activeLoaded = rides.filter(ride => ACTIVE.includes(ride.status) && ride.status !== 'requested').length;
  const statusCounts = [{ key: 'completed', count: rides.filter(ride => ride.status === 'completed').length }, { key: 'active', count: rides.filter(ride => ACTIVE.includes(ride.status)).length }, { key: 'cancelled', count: rides.filter(ride => ride.status === 'cancelled').length }];
  const statusTotal = statusCounts.reduce((sum, item) => sum + item.count, 0);
  const completePct = statusTotal ? statusCounts[0].count / statusTotal * 100 : 0;
  const activePct = statusTotal ? statusCounts[1].count / statusTotal * 100 : 0;
  const statusGradient = statusTotal ? `conic-gradient(#2472ea 0 ${completePct}%, #f2a318 ${completePct}% ${completePct + activePct}%, #dc4b50 ${completePct + activePct}% 100%)` : 'conic-gradient(#e4e7ec 0 100%)';

  const exportCsv = () => {
    const fields = ['_id', 'requestedAt', 'status', 'category', 'paymentMethod', 'paymentStatus', 'estimatedFare', 'finalFare'];
    const rows = filtered.map(ride => fields.map(field => {
      const raw = field === '_id' ? ride._id : ride[field];
      return csvCell(raw);
    }).concat([ride.passenger?.name, ride.driver?.name, ride.pickup?.address, ride.destination?.address].map(csvCell)).join(','));
    const headings = [...fields, 'passenger', 'driver', 'pickup', 'destination'];
    const link = window.document.createElement('a');
    link.href = URL.createObjectURL(new Blob([[headings.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    link.download = 'civicride-rides-loaded.csv'; link.click(); URL.revokeObjectURL(link.href);
  };

  return <div className="ride-management">
    <div className="ride-page-heading"><span><CarFront size={25}/></span><div><h1>Rides Management</h1><p>Monitor and manage rides on the platform</p></div><div className="ride-heading-actions"><select value={period} onChange={event => setPeriod(Number(event.target.value))} aria-label="Ride trend time range"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select><button onClick={exportCsv}><Download size={14}/> Export Report</button></div></div>
    <div className="ride-stats-grid">
      <article><span className="ride-stat-icon blue"><CarFront size={19}/></span><div><small>Total Rides</small><b>{Number(platformStats.rides || 0).toLocaleString()}</b><em>All platform records</em></div></article>
      <article><span className="ride-stat-icon green"><Check size={18}/></span><div><small>Completed</small><b>{Number(platformStats.completedRides || 0).toLocaleString()}</b><em>All platform records</em></div></article>
      <article><span className="ride-stat-icon amber"><Clock3 size={18}/></span><div><small>In Progress</small><b>{Number(platformStats.activeRides || 0).toLocaleString()}</b><em>Accepted, approaching or on trip</em></div></article>
      <article><span className="ride-stat-icon red"><X size={19}/></span><div><small>Cancelled</small><b>{cancelledLoaded.toLocaleString()}</b><em>Latest {rides.length} loaded</em></div></article>
    </div>
    <div className="ride-insight-grid">
      <section className="ride-card ride-trend-card"><header><h2><Activity size={16}/> Ride Trends</h2><div><span><i className="ride-legend-total"/>Rides</span><span><i className="ride-legend-completed"/>Completed</span></div></header><RideTrend rides={rides} days={period}/><p className="ride-chart-caption">Daily counts from the loaded ride records</p></section>
      <section className="ride-card ride-live-card"><header><h2><MapPin size={16}/> Live Rides</h2><span className={activeRides.length ? 'ride-live-label' : 'ride-no-live'}>{activeRides.length ? `${activeRides.length} active in loaded records` : 'No active rides loaded'}</span></header>{liveRide ? <><div className="ride-live-select-row"><select value={liveRide._id} onChange={event => setLiveRideId(event.target.value)} aria-label="Select active ride">{activeRides.map(ride => <option key={ride._id} value={ride._id}>{ride.passenger?.name || 'Passenger'} · {statusLabel(ride.status)}</option>)}</select><span className={`ride-status-pill ${liveRide.status}`}>{statusLabel(liveRide.status)}</span></div>{hasValidPoint(liveRide.pickup) && hasValidPoint(liveRide.destination) ? <RideMap pickup={liveRide.pickup} destination={liveRide.destination} liveDriverLocation={validLiveDriver?.currentLocation} center={validLiveDriver?.currentLocation || liveRide.pickup} height={168}/> : <div className="ride-live-empty">Pickup or destination coordinates are unavailable for this ride.</div>}<div className="ride-live-summary"><b>{liveRide.passenger?.name || 'Passenger'} · {liveRide.driver?.name || 'Driver unassigned'}</b><small>{validLiveDriver ? 'Recent driver GPS available' : liveRide.driver ? 'No recent driver GPS location' : 'Waiting for driver assignment'}</small></div></> : <div className="ride-live-empty">Live ride details are unavailable until an active ride is returned by the admin API.</div>}</section>
      <section className="ride-card ride-status-card"><header><h2><Activity size={16}/> Ride Status Distribution</h2></header><div className="ride-status-content"><div className="ride-donut" style={{ background: statusGradient }}><div><b>{rides.length.toLocaleString()}</b><small>Loaded</small></div></div><ul>{statusCounts.map(item => <li key={item.key}><i className={item.key}/><span>{statusLabel(item.key)}<small>{item.count.toLocaleString()} · {(statusTotal ? (item.count / statusTotal * 100).toFixed(1) : '0.0')}%</small></span></li>)}</ul></div><small className="ride-loaded-caption">Latest {rides.length} of platform records</small></section>
    </div>
    <section className="ride-list-card">
      <div className="ride-list-toolbar"><label><Search size={15}/><input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Search by ride ID, passenger, or driver..."/></label><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} aria-label="Filter by ride status"><option value="all">All Statuses</option><option value="requested">Requested</option><option value="accepted">Accepted</option><option value="arriving">Driver Approaching</option><option value="in_progress">In Progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select><select value={paymentStatus} onChange={event => { setPaymentStatus(event.target.value); setPage(1); }} aria-label="Filter by payment status"><option value="all">All Payment Statuses</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="unpaid">Unpaid</option><option value="failed">Failed</option></select><select value={paymentMethod} onChange={event => { setPaymentMethod(event.target.value); setPage(1); }} aria-label="Filter by payment method"><option value="all">All Payment Methods</option><option value="cash">Cash</option><option value="flutterwave">Online</option></select><select value={category} onChange={event => { setCategory(event.target.value); setPage(1); }} aria-label="Filter by ride category"><option value="all">All Categories</option><option value="economy">Economy</option><option value="comfort">Comfort</option><option value="xl">XL</option></select><label className="ride-date-select"><CalendarDays size={14}/><select value={datePreset} onChange={event => { setDatePreset(event.target.value); setPage(1); }} aria-label="Filter by date"><option value="all">Any Date</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="older">Older</option></select></label><button onClick={() => setPage(1)}>Search</button></div>
      <div className="ride-table-wrap"><table className="ride-table"><thead><tr><th>Ride ID</th><th>Passenger</th><th>Driver</th><th>Pickup → Destination</th><th>Category</th><th>Status</th><th>Payment</th><th>Fare</th><th>Requested</th><th>Actions</th></tr></thead><tbody>{pageRows.map(ride => <tr key={ride._id}><td><b>#{String(ride._id).slice(-8).toUpperCase()}</b></td><td><b>{ride.passenger?.name || '—'}</b><small>{ride.passenger?.phone || ride.passenger?.email || ''}</small></td><td><b>{ride.driver?.name || 'Unassigned'}</b><small>{ride.driver?.phone || ''}</small></td><td><span>{ride.pickup?.address || '—'} → {ride.destination?.address || '—'}</span></td><td>{ride.category || '—'}</td><td><span className={`ride-status-pill ${ride.status}`}>{statusLabel(ride.status)}</span></td><td><b>{ride.paymentMethod === 'flutterwave' ? 'Online' : ride.paymentMethod || '—'}</b><small>{ride.paymentStatus || '—'}</small></td><td>{money(ride.finalFare ?? ride.estimatedFare)}</td><td>{dateLabel(ride.requestedAt || ride.createdAt, true)}</td><td><button className="ride-view-button" title="View ride details" aria-label="View ride details" onClick={() => setSelected(ride)}><Eye size={15}/></button></td></tr>)}</tbody></table>{statusLoading && <div className="ride-table-message">Loading rides for this status…</div>}{statusError && <div className="ride-table-message ride-table-error">{statusError}</div>}{!statusLoading && !pageRows.length && <div className="ride-table-message">No rides match these filters.</div>}</div>
      <div className="ride-pagination"><span>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} rides in the available records</span><div><button disabled={page <= 1} aria-label="Previous page" onClick={() => setPage(value => value - 1)}><ChevronLeft size={16}/></button><b>{page}</b><span>of {pages}</span><button disabled={page >= pages} aria-label="Next page" onClick={() => setPage(value => value + 1)}><ChevronRight size={16}/></button></div></div>
      <div className="ride-context-counts"><span>{requestedLoaded.toLocaleString()} requested</span><span>{activeLoaded.toLocaleString()} accepted or underway</span></div>
    </section>
    {selected && <div className="ride-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setSelected(null); }}><section className="ride-modal" role="dialog" aria-modal="true" aria-labelledby="ride-detail-title"><button className="ride-modal-close" aria-label="Close ride details" onClick={() => setSelected(null)}><X/></button><header><span><CarFront/></span><div><h2 id="ride-detail-title">Ride #{String(selected._id).slice(-8).toUpperCase()}</h2><span className={`ride-status-pill ${selected.status}`}>{statusLabel(selected.status)}</span></div></header><h3>Ride information</h3><dl><div><dt>Category</dt><dd>{selected.category || '—'}</dd></div><div><dt>Requested</dt><dd>{dateLabel(selected.requestedAt || selected.createdAt, true)}</dd></div><div><dt>Accepted</dt><dd>{dateLabel(selected.acceptedAt, true)}</dd></div><div><dt>Started</dt><dd>{dateLabel(selected.startedAt, true)}</dd></div><div><dt>Completed</dt><dd>{dateLabel(selected.completedAt, true)}</dd></div><div><dt>Distance</dt><dd>{Number.isFinite(Number(selected.distanceKm)) && selected.distanceKm != null ? `${selected.distanceKm} km` : '—'}</dd></div><div><dt>Estimated duration</dt><dd>{selected.durationMin != null ? `${selected.durationMin} min` : '—'}</dd></div><div><dt>Actual duration</dt><dd>{selected.startedAt && selected.completedAt ? `${Math.max(0, Math.round((new Date(selected.completedAt) - new Date(selected.startedAt)) / 60000))} min` : '—'}</dd></div></dl><h3>Passenger and driver</h3><dl><div><dt>Passenger</dt><dd>{selected.passenger?.name || '—'} · {selected.passenger?.phone || selected.passenger?.email || 'No contact returned'} · ID {identity(selected.passenger) || '—'}</dd></div><div><dt>Driver</dt><dd>{selected.driver?.name || 'Unassigned'} · {selected.driver?.phone || selected.driver?.email || 'No contact returned'} · ID {identity(selected.driver) || '—'}</dd></div><div><dt>Vehicle</dt><dd>{(() => { const item = drivers.find(driver => identity(driver) === identity(selected.driver)); return item ? `${item.vehicle?.make || ''} ${item.vehicle?.model || ''} · ${item.vehicle?.plateNumber || 'No plate'}` : 'Vehicle details unavailable'; })()}</dd></div></dl><h3>Route and payment</h3><p className="ride-route-text">{selected.pickup?.address || '—'} → {selected.destination?.address || '—'}</p>{hasValidPoint(selected.pickup) && hasValidPoint(selected.destination) && <RideMap pickup={selected.pickup} destination={selected.destination} height={190}/>}<dl><div><dt>Fare</dt><dd>{money(selected.finalFare ?? selected.estimatedFare)}</dd></div><div><dt>Payment</dt><dd>{selected.paymentMethod || '—'} · {selected.paymentStatus || '—'}</dd></div><div><dt>Transaction reference</dt><dd>{selected.paymentTxRef || selected.paymentTransactionId || '—'}</dd></div></dl><h3>Ride timeline</h3><div className="ride-timeline">{(selected.activity || []).slice().sort((a, b) => new Date(a.at || 0) - new Date(b.at || 0)).map((event, index) => <div key={`${event.at}-${index}`}><i/><span><b>{String(event.action || 'Ride activity').replaceAll('_', ' ')}</b><small>{dateLabel(event.at, true)}{event.note ? ` · ${event.note}` : ''}</small></span></div>)}{!selected.activity?.length && <p>No ride activity timeline was returned for this ride.</p>}</div>{selected.status === 'cancelled' && <p className="ride-detail-note">The ride record does not include a cancellation reason.</p>}</section></div>}
  </div>;
}
