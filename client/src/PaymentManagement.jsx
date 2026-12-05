import { useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, CircleDollarSign, CreditCard, Download, Eye, Search, X, Clock3, AlertCircle } from 'lucide-react';

const PAGE_SIZE = 5;
const statusText = value => ({ paid: 'Successful', pending: 'Pending', unpaid: 'Unpaid', failed: 'Failed' }[value] || 'Unknown');
const dateText = value => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const money = value => value == null || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(Number(value));
const rideId = ride => String(ride?._id || '');

function PaymentTrend({ records, days }) {
  const points = useMemo(() => {
    const end = new Date(); end.setHours(23, 59, 59, 999);
    const start = new Date(end); start.setDate(end.getDate() - days + 1); start.setHours(0, 0, 0, 0);
    const groups = days === 7 ? 7 : days === 30 ? 10 : 12;
    return Array.from({ length: groups }, (_, index) => {
      const from = new Date(start); from.setDate(start.getDate() + Math.floor(index * days / groups));
      const to = new Date(start); to.setDate(start.getDate() + Math.floor((index + 1) * days / groups));
      const items = records.filter(ride => { const date = new Date(ride.requestedAt || ride.createdAt || 0); return date >= from && date < to; });
      return { label: days === 7 ? from.toLocaleDateString(undefined, { weekday: 'short' }) : from.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }), success: items.filter(ride => ride.paymentStatus === 'paid').length, pending: items.filter(ride => ['pending', 'unpaid'].includes(ride.paymentStatus)).length, failed: items.filter(ride => ride.paymentStatus === 'failed').length };
    });
  }, [records, days]);
  const max = Math.max(1, ...points.map(point => point.success + point.pending + point.failed));
  return <div className="pay-trend" aria-label={`Payment activity for loaded rides in the last ${days} days`}>
    <div className="pay-trend-grid"><span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span></div>
    <div className="pay-trend-bars" style={{ '--pay-bars': points.length }}>{points.map((point, index) => <div key={`${point.label}-${index}`} title={`${point.label}: ${point.success} successful, ${point.pending} pending or unpaid, ${point.failed} failed`}><span className="pay-bar-stack" style={{ height: `${Math.max(point.success + point.pending + point.failed ? 5 : 0, (point.success + point.pending + point.failed) / max * 100)}%` }}><i className="pay-bar-success" style={{ height: `${(point.success / Math.max(1, point.success + point.pending + point.failed)) * 100}%` }}/><i className="pay-bar-pending" style={{ height: `${(point.pending / Math.max(1, point.success + point.pending + point.failed)) * 100}%` }}/><i className="pay-bar-failed" style={{ height: `${(point.failed / Math.max(1, point.success + point.pending + point.failed)) * 100}%` }}/></span><small>{point.label}</small></div>)}</div>
  </div>;
}

export default function PaymentManagement({ rides = [], onRefresh }) {
  const [period, setPeriod] = useState(30);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [method, setMethod] = useState('all');
  const [category, setCategory] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const paid = rides.filter(ride => ride.paymentStatus === 'paid');
  const pending = rides.filter(ride => ['pending', 'unpaid'].includes(ride.paymentStatus));
  const failed = rides.filter(ride => ride.paymentStatus === 'failed');
  const settled = paid.reduce((sum, ride) => sum + Number(ride.finalFare ?? ride.estimatedFare ?? 0), 0);
  const methods = [...new Set(rides.map(ride => ride.paymentMethod).filter(Boolean))];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase(); const now = Date.now();
    return rides.filter(ride => {
      const text = [ride._id, ride.paymentTxRef, ride.paymentTransactionId, ride.passenger?.name, ride.passenger?.email, ride.passenger?.phone, ride.driver?.name].join(' ').toLowerCase();
      const date = ride.requestedAt || ride.createdAt ? new Date(ride.requestedAt || ride.createdAt).getTime() : NaN;
      const age = (now - date) / 86400000;
      return (!q || text.includes(q)) && (status === 'all' || ride.paymentStatus === status) && (method === 'all' || ride.paymentMethod === method) && (category === 'all' || ride.category === category) && (dateRange === 'all' || (Number.isFinite(date) && (dateRange === '7' ? age <= 7 : dateRange === '30' ? age <= 30 : age > 30)));
    }).sort((a, b) => new Date(b.requestedAt || b.createdAt || 0) - new Date(a.requestedAt || a.createdAt || 0));
  }, [rides, query, status, method, category, dateRange]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const statusItems = [
    { key: 'paid', label: 'Successful', count: paid.length, color: '#13aa67' },
    { key: 'pending', label: 'Pending / unpaid', count: pending.length, color: '#f59e0b' },
    { key: 'failed', label: 'Failed', count: failed.length, color: '#e0444b' },
  ];
  const total = Math.max(1, rides.length);
  const exportCsv = () => {
    const cell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const header = ['Ride ID', 'Date', 'Passenger', 'Payment Reference', 'Method', 'Status', 'Fare (NGN)'];
    const rows = filtered.map(ride => [rideId(ride), dateText(ride.requestedAt || ride.createdAt), ride.passenger?.name, ride.paymentTxRef || ride.paymentTransactionId, ride.paymentMethod, ride.paymentStatus, ride.finalFare ?? ride.estimatedFare].map(cell).join(','));
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([[header.map(cell).join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' })); link.download = 'civicride-payments-loaded-rides.csv'; link.click(); URL.revokeObjectURL(link.href);
  };
  const change = setter => event => { setter(event.target.value); setPage(1); };

  return <div className="payment-management">
    <div className="pay-heading"><span><CreditCard size={25}/></span><div><h1>Payments Management</h1><p>Monitor ride payments and payment issues</p></div><div className="pay-heading-actions"><select value={period} onChange={event => setPeriod(Number(event.target.value))} aria-label="Payment activity range"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select><button onClick={exportCsv}><Download size={14}/> Export Report</button><button onClick={onRefresh}><Check size={14}/> Refresh</button></div></div>
    <div className="pay-stats-grid">
      <article><span className="pay-stat-icon blue"><CreditCard size={19}/></span><div><small>Ride Records Loaded</small><b>{rides.length.toLocaleString()}</b><em>Current admin data set</em></div></article>
      <article><span className="pay-stat-icon green"><Check size={18}/></span><div><small>Successful Payments</small><b>{paid.length.toLocaleString()}</b><em>{money(settled)} recorded fare</em></div></article>
      <article><span className="pay-stat-icon amber"><Clock3 size={18}/></span><div><small>Pending / Unpaid</small><b>{pending.length.toLocaleString()}</b><em>Loaded ride records</em></div></article>
      <article><span className="pay-stat-icon red"><X size={19}/></span><div><small>Failed Payments</small><b>{failed.length.toLocaleString()}</b><em>Loaded ride records</em></div></article>
    </div>
    <div className="pay-insight-grid">
      <section className="pay-card pay-trend-card"><header><h2><CircleDollarSign size={16}/> Payment Overview</h2><div className="pay-legend"><span><i className="success"/>Successful</span><span><i className="pending"/>Pending</span><span><i className="failed"/>Failed</span></div></header><PaymentTrend records={rides} days={period}/><p className="pay-caption">Daily counts from available ride records</p></section>
      <section className="pay-card pay-method-card"><header><h2><CreditCard size={16}/> Payment Methods</h2></header><div className="pay-method-body"><div className="pay-donut" style={{ background: `conic-gradient(${methods.map((item, index) => { const count = rides.filter(ride => ride.paymentMethod === item).length; const start = methods.slice(0, index).reduce((sum, methodName) => sum + rides.filter(ride => ride.paymentMethod === methodName).length, 0) / total * 100; const end = start + count / total * 100; return `${item === 'flutterwave' ? '#246ef2' : '#13aa67'} ${start}% ${end}%`; }).join(', ') || '#e5e7eb 0% 100%'})` }}><div><b>{rides.length ? `${Math.round((rides.filter(ride => ride.paymentMethod === 'flutterwave').length / total) * 100)}%` : '—'}</b><small>Online</small></div></div><ul>{methods.length ? methods.map(item => <li key={item}><i className={item === 'flutterwave' ? 'online' : 'cash'}/><span>{item === 'flutterwave' ? 'Flutterwave' : item}<small>{rides.filter(ride => ride.paymentMethod === item).length} records ({Math.round(rides.filter(ride => ride.paymentMethod === item).length / total * 100)}%)</small></span></li>) : <li>No payment method data</li>}</ul></div></section>
      <section className="pay-card pay-status-card"><header><h2><AlertCircle size={16}/> Payment Status</h2></header><ul>{statusItems.map(item => <li key={item.key}><i style={{ background: item.color }}/><span>{item.label}<small>{item.count.toLocaleString()} ({(item.count / total * 100).toFixed(1)}%)</small></span></li>)}</ul><p className="pay-caption">Based on {rides.length.toLocaleString()} loaded records</p></section>
    </div>
    <section className="pay-list-card">
      <div className="pay-list-heading"><h2><CreditCard size={16}/> Ride Payments</h2><span>Refund tools are unavailable</span></div>
      <div className="pay-toolbar"><label className="pay-query"><Search size={15}/><input value={query} onChange={change(setQuery)} placeholder="Search ride ID, passenger, or transaction ref..."/></label><select value={status} onChange={change(setStatus)} aria-label="Filter payment status"><option value="all">All Statuses</option><option value="paid">Successful</option><option value="pending">Pending</option><option value="unpaid">Unpaid</option><option value="failed">Failed</option></select><select value={method} onChange={change(setMethod)} aria-label="Filter payment method"><option value="all">All Methods</option>{methods.map(item => <option key={item} value={item}>{item === 'flutterwave' ? 'Flutterwave' : item}</option>)}</select><select value={category} onChange={change(setCategory)} aria-label="Filter ride category"><option value="all">All Categories</option><option value="economy">Economy</option><option value="comfort">Comfort</option><option value="xl">XL</option></select><label className="pay-date"><CalendarDays size={14}/><select value={dateRange} onChange={change(setDateRange)} aria-label="Filter date"><option value="all">Any Date</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="older">Older</option></select></label></div>
      <div className="pay-table-wrap"><table className="pay-table"><thead><tr><th>Date &amp; Time</th><th>Passenger</th><th>Ride ID / Reference</th><th>Method</th><th>Amount</th><th>Status</th><th>Details</th><th>Actions</th></tr></thead><tbody>{pageRows.map(ride => <tr key={ride._id}><td>{dateText(ride.requestedAt || ride.createdAt)}</td><td><b>{ride.passenger?.name || '—'}</b><small>{ride.passenger?.phone || ride.passenger?.email || ''}</small></td><td><b>#{rideId(ride).slice(-8).toUpperCase()}</b><small>{ride.paymentTxRef || ride.paymentTransactionId || 'No provider reference'}</small></td><td>{ride.paymentMethod === 'flutterwave' ? 'Flutterwave' : ride.paymentMethod || '—'}</td><td>{money(ride.finalFare ?? ride.estimatedFare)}</td><td><span className={`pay-status-pill ${ride.paymentStatus || 'unknown'}`}>{statusText(ride.paymentStatus)}</span></td><td>Ride payment</td><td><button className="pay-view-button" title="View payment details" aria-label={`View payment details for ride ${rideId(ride)}`} onClick={() => setSelected(ride)}><Eye size={15}/></button></td></tr>)}</tbody></table>{!pageRows.length && <div className="pay-table-empty">No ride payments match these filters.</div>}</div>
      <div className="pay-pagination"><span>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} available records</span><div><button disabled={page <= 1} aria-label="Previous page" onClick={() => setPage(value => value - 1)}><ChevronLeft size={16}/></button><b>{page}</b><span>of {pages}</span><button disabled={page >= pages} aria-label="Next page" onClick={() => setPage(value => value + 1)}><ChevronRight size={16}/></button></div></div>
      <p className="pay-limitation">The admin API returns ride records, not a complete transaction ledger. Transaction totals, wallet transactions, refunds, and refund processing are not available here.</p>
    </section>
    {selected && <div className="pay-overlay" onMouseDown={event => { if (event.target === event.currentTarget) setSelected(null); }}><section className="pay-modal" role="dialog" aria-modal="true" aria-labelledby="payment-detail-title"><button className="pay-close" aria-label="Close payment details" onClick={() => setSelected(null)}><X/></button><header><span><CreditCard/></span><div><h2 id="payment-detail-title">Ride Payment</h2><span className={`pay-status-pill ${selected.paymentStatus || 'unknown'}`}>{statusText(selected.paymentStatus)}</span></div></header><h3>Payment information</h3><dl><div><dt>Ride ID</dt><dd>#{rideId(selected).toUpperCase()}</dd></div><div><dt>Amount</dt><dd>{money(selected.finalFare ?? selected.estimatedFare)}</dd></div><div><dt>Payment method</dt><dd>{selected.paymentMethod === 'flutterwave' ? 'Flutterwave' : selected.paymentMethod || '—'}</dd></div><div><dt>Payment status</dt><dd>{statusText(selected.paymentStatus)}</dd></div><div><dt>Provider reference</dt><dd>{selected.paymentTxRef || selected.paymentTransactionId || 'Not returned'}</dd></div><div><dt>Ride date</dt><dd>{dateText(selected.requestedAt || selected.createdAt)}</dd></div></dl><h3>Passenger and driver</h3><dl><div><dt>Passenger</dt><dd>{selected.passenger?.name || '—'} · {selected.passenger?.phone || selected.passenger?.email || 'No contact returned'}</dd></div><div><dt>Driver</dt><dd>{selected.driver?.name || 'Unassigned'} · {selected.driver?.phone || selected.driver?.email || 'No contact returned'}</dd></div></dl><p className="pay-detail-note">Refund actions are not supported by the available admin API.</p></section></div>}
  </div>;
}
