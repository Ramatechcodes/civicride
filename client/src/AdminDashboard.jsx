import { useMemo, useState  } from 'react';
import {
  Activity, Bell, CarFront, ChartNoAxesColumnIncreasing, Check, ChevronDown, LogOut,
  CircleHelp, CreditCard, LayoutDashboard, MapPin, Menu, Navigation, Search,
  Settings, ShieldAlert, Tag, Users, Wallet, X, Zap, Clock3, FileText,
 } from 'lucide-react';
import OpsMap from './OpsMap.jsx';
import PassengerManagement from './PassengerManagement.jsx';
import DriverManagement from './DriverManagement.jsx';
import RideManagement from './RideManagement.jsx';
import PaymentManagement from './PaymentManagement.jsx';
import ComplaintManagement from './ComplaintManagement.jsx';
import PromotionManagement from './PromotionManagement.jsx';
import NotificationManagement from './NotificationManagement.jsx';
import ReportManagement from './ReportManagement.jsx';
import SettingsManagement from './SettingsManagement.jsx';

const navItems = [
  ['overview', 'Dashboard', LayoutDashboard], ['users', 'Passengers', Users],
  ['drivers', 'Drivers', CarFront], ['rides', 'Rides', Activity],
  ['payments', 'Payments', CreditCard], ['incidents', 'Complaints', ShieldAlert],
  ['promotions', 'Promotions', Tag], ['notifications', 'Notifications', Bell],
  ['activity', 'Reports', ChartNoAxesColumnIncreasing], ['settings', 'Settings', Settings],
];
const money = value => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0  }).format(Number(value) || 0);
const shortNumber = value => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1  }).format(Number(value) || 0);
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric'  }) : '';

function Chart({ rides, days  }) {
  const series = useMemo(() => {
    const end = new Date();
    const start = new Date(end); start.setDate(start.getDate() - days + 1); start.setHours(0, 0, 0, 0);
    const buckets = Array.from({ length: days  }, (_, i) => { const date = new Date(start); date.setDate(start.getDate() + i); return { date, rides: 0, completed: 0, fare: 0  };  });
    rides.forEach(ride => {
      const date = new Date(ride.createdAt || ride.updatedAt || 0); const index = Math.floor((date - start) / 86400000);
      if (index >= 0 && index < buckets.length) { buckets[index].rides += 1; if (ride.status === 'completed') { buckets[index].completed += 1; buckets[index].fare += Number(ride.finalFare ?? ride.estimatedFare ?? 0);  }  }
     });
    const groups = 12;
    return Array.from({ length: groups  }, (_, i) => {
      const from = Math.floor(i * days / groups), to = Math.max(from + 1, Math.floor((i + 1) * days / groups));
      const points = buckets.slice(from, to);
      return { date: points[0]?.date, rides: points.reduce((n, p) => n + p.rides, 0), completed: points.reduce((n, p) => n + p.completed, 0), fare: points.reduce((n, p) => n + p.fare, 0)  };
     });
   }, [rides, days]);
  const max = Math.max(1, ...series.flatMap(p => [p.rides, p.completed, p.fare / 10000]));
  const path = key => series.map((p, i) => `${i ? 'L' : 'M' } ${38 + i * 44 } ${147 - (p[key] / max) * 122 }`).join(' ');
  return <svg className="cr-chart" viewBox="0 0 540 180" role="img" aria-label={`Ride activity over the last ${days } days` }>
    {[25, 65, 105, 145].map(y => <g key={y }><line x1="36" x2="520" y1={y } y2={y } /><text x="2" y={y + 4 }>{Math.round((145 - y) / 40 * max) }</text></g>) }
    <path className="chart-area" d={`${path('rides') } L 522 147 L 38 147 Z` } />
    <path className="chart-rides" d={path('rides') } /><path className="chart-completed" d={path('completed') } />
    {series.map((p, i) => <circle key={i } cx={38 + i * 44 } cy={147 - p.rides / max * 122 } r="2.8" />) }
    {[series[0], series[3], series[6], series[9], series.at(-1)].map((p, i) => <text className="chart-date" key={i } x={[38,170,302,434,522][i] } y="171" textAnchor={i === 4 ? 'end' : 'middle' }>{dateLabel(p?.date) }</text>) }
  </svg>;
 }

export default function AdminDashboard({ user, stats, drivers, users, rides, incidents, activity, tab, setTab, lastUpdated, onRefresh, onLoadUsers, api, token, apiBase, onChanged, notify, reviewDriver, reviewIncident, setUserStatus, deleteUser, darkMode, setDarkMode, logout  }) {
  const [range, setRange] = useState(30);
  const [mobileNav, setMobileNav] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const recent = [...activity].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 4);
  const topLocations = useMemo(() => {
    const counts = new Map();
    rides.forEach(ride => { const place = String(ride.pickup?.address || '').split(',').slice(-2).join(',').trim(); if (place) counts.set(place, (counts.get(place) || 0) + 1);  });
    const sorted = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4); const total = sorted.reduce((n, [, count]) => n + count, 0) || 1;
    return sorted.map(([name, count]) => ({ name, percent: Math.round(count / total * 100)  }));
   }, [rides]);
  const passengerCount = users.filter(item => item.role === 'passenger').length;
  const setSection = key => { if (settingsDirty && key !== 'settings' && !window.confirm('Discard the unsaved security form?')) return; if (key !== 'settings') setSettingsDirty(false); setTab(key); setMobileNav(false); if (key === 'users') onLoadUsers?.();  };
  const content = tab === 'overview' ? <>
    <div className="cr-welcome"><div><h1>Welcome back, {user?.name?.split(' ')[0] || 'Admin' }! <span>👋</span></h1><p>Here’s what’s happening on your CivicRide platform today.</p></div><button className="cr-date"><Clock3 size={16 }/>{new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric'  }) }</button></div>
    <div className="cr-kpis">
      {[
        ['Total Rides', shortNumber(stats?.rides), '+ Live platform total', CarFront, 'blue'],
        ['Total Passengers', shortNumber(passengerCount), `${shortNumber(stats?.users) } total accounts`, Users, 'green'],
        ['Total Drivers', shortNumber(drivers.length), `${shortNumber(stats?.driversOnline) } online now`, CarFront, 'purple'],
        ['Completed Revenue', money(stats?.grossCompletedFare), `${shortNumber(stats?.completedRides) } completed rides`, Wallet, 'amber'],
      ].map(([label, value, detail, Icon, color]) => <article className="cr-kpi" key={label }><span className={`cr-kpi-icon ${color }` }><Icon size={24 }/></span><div className="cr-kpi-copy"><small>{label }</small><b>{value ?? '—' }</b><span><i>↗</i> {detail }</span></div></article>) }
    </div>
    <div className="cr-main-grid">
      <section className="cr-card cr-analytics"><div className="cr-card-head"><h2><ChartNoAxesColumnIncreasing/> Platform Analytics</h2><div className="cr-range">{[7, 30, 90].map(days => <button key={days } className={range === days ? 'selected' : '' } onClick={() => setRange(days) }>{days }D</button>) }</div></div><div className="cr-legend"><span><i className="blue-dot"/>Rides</span><span><i className="green-dot"/>Completed</span></div><Chart rides={rides } days={range }/></section>
      <section className="cr-card cr-map"><div className="cr-card-head"><h2><MapPin/> Live Driver Map</h2><span className="cr-live"><i/> Live</span><button className="cr-link" onClick={() => setSection('drivers') }>View all →</button></div><OpsMap drivers={drivers }/></section>
      <section className="cr-card cr-activities"><div className="cr-card-head"><h2><Activity/> Recent Activities</h2><button className="cr-link" onClick={() => setSection('activity') }>View all →</button></div>{recent.length ? recent.map(item => <div className="cr-activity" key={item._id }><span className="cr-activity-icon"><Activity size={16 }/></span><div><b>{String(item.action || 'Platform update').replaceAll('_', ' ') }</b><small>{item.actorName || 'CivicRide' } · {item.details || item.entityType || 'Activity recorded' }</small></div><time>{dateLabel(item.createdAt) }</time></div>) : <p className="cr-empty">New platform activity will appear here.</p> }</section>
      <section className="cr-card cr-locations"><div className="cr-card-head"><h2><MapPin/> Top Locations</h2><button className="cr-link" onClick={() => setSection('rides') }>View report →</button></div>{topLocations.length ? topLocations.map((loc, i) => <div className="cr-location" key={loc.name }><span>{loc.name }</span><div><i className={`loc-${i }` } style={{ width: `${loc.percent }%`  } }/></div><b>{loc.percent }%</b></div>) : <p className="cr-empty">Ride pickup locations will appear here.</p> }</section>
      <section className="cr-card cr-actions"><div className="cr-card-head"><h2><Zap/> Quick Actions</h2></div><div className="cr-action-grid">{[['users', Users, 'Manage Passengers'], ['drivers', CarFront, 'Manage Drivers'], ['rides', Navigation, 'View Rides'], ['payments', CreditCard, 'Check Payments'], ['notifications', Bell, 'Send Notification'], ['activity', FileText, 'View Reports']].map(([key, Icon, label]) => <button key={key } onClick={() => setSection(key) }><Icon/><span>{label }</span></button>) }</div></section>
    </div>
  </> : <section className={`cr-card cr-admin-content ${tab === 'users' ? 'cr-passenger-content' : '' }` }>{!['users', 'drivers', 'rides', 'payments', 'incidents', 'promotions', 'notifications', 'activity', 'settings'].includes(tab) && <div className="cr-card-head"><h2>{navItems.find(item => item[0] === tab)?.[1] || 'Admin' }</h2><button className="cr-link" onClick={onRefresh }>Refresh ↻</button></div> }
    {tab === 'drivers' ? <DriverManagement drivers={drivers } users={users } rides={rides } stats={stats } apiBase={apiBase } token={token } api={api } onChanged={onChanged } notify={notify } /> : null }
    {tab === 'rides' ? <RideManagement rides={rides } drivers={drivers } stats={stats } api={api } notify={notify } onRefresh={onRefresh } /> : null }
    {tab === 'payments' ? <PaymentManagement rides={rides } onRefresh={onRefresh } /> : null }
    {tab === 'incidents' ? <ComplaintManagement incidents={incidents} api={api} onRefresh={onRefresh} notify={notify} /> : null}
    {tab === 'promotions' ? <PromotionManagement /> : null}
    {tab === 'notifications' ? <NotificationManagement token={token} /> : null}
    {tab === 'activity' ? <ReportManagement stats={stats} rides={rides} users={users} drivers={drivers} incidents={incidents} activity={activity} lastUpdated={lastUpdated} onRefresh={onRefresh} /> : null}
    {tab === 'users' ? <PassengerManagement users={users } rides={rides } api={api } onRefresh={onLoadUsers } notify={notify } /> : null }
    {tab === 'settings' ? <SettingsManagement user={user} api={api} token={token} darkMode={darkMode} setDarkMode={setDarkMode} notify={notify} onDirtyChange={setSettingsDirty} /> : null}
  </section>;
  return <div className="cr-admin-shell">
    <aside className={`cr-sidebar ${mobileNav ? 'open' : '' }` }><a className="cr-brand" href="#dashboard" onClick={event => { event.preventDefault(); setSection('overview');  } }><span className="cr-brand-mark"><CarFront/></span><span>CivicRide<small>Admin Dashboard</small></span></a><nav>{navItems.map(([key, label, Icon]) => <button key={key } className={tab === key ? 'active' : '' } onClick={() => setSection(key) }><Icon size={18 }/>{label }</button>) }</nav><div className="cr-sidebar-bottom"><div className="cr-pro"><b>♛ CivicRide Pro</b><small>Premium admin features<br/>for better control.</small><button onClick={() => notify('Plan upgrades are not connected to an admin API yet.') }>Upgrade Plan</button></div><div className="cr-help"><CircleHelp size={18 }/><span>Need Help?<small>support@civicride.com</small></span></div></div></aside>
    <div className="cr-admin-main"><header className="cr-topbar"><button className="cr-menu" onClick={() => setMobileNav(v => !v) } aria-label="Toggle navigation">{mobileNav ? <X/> : <Menu/> }</button><label className="cr-search"><Search size={17 }/><input placeholder="Search users, rides, or transactions…" onKeyDown={event => { if (event.key === 'Enter') setSection('users');  } }/><kbd>Ctrl + K</kbd></label><span className="cr-online"><i/> Online</span><button className="cr-bell" onClick={() => setSection('incidents') } aria-label="Notifications"><Bell/><b>{incidents.filter(item => item.status !== 'resolved').length }</b></button><div className="cr-profile-wrap"><button className="cr-user" onClick={() => setProfileOpen(value => !value) } aria-expanded={profileOpen }><span>{user?.name?.split(' ').map(part => part[0]).slice(0, 2).join('') || 'CR' }</span><b>{user?.name }<small>Super Admin</small></b><ChevronDown size={15 }/></button>{profileOpen && <div className="cr-profile-menu"><b>{user?.email }</b><button onClick={logout }><LogOut size={14 }/> Sign out</button></div> }</div></header>
      <main className="cr-content">{content }<footer className="cr-updated">{lastUpdated ? `Last updated ${new Date(lastUpdated).toLocaleTimeString() }` : 'Loading live dashboard data' } <button onClick={onRefresh }><Check size={13 }/> Refresh</button></footer></main>
    </div>
  </div>;
 }
