import { Bell, BellRing, ChartNoAxesColumnIncreasing, CircleAlert, Clock3, Mail, MessageSquare, Send, Users } from 'lucide-react';
import PushNotifications from './PushNotifications.jsx';

export default function NotificationManagement({ token }) {
  return <div className="notification-management">
    <div className="nm-heading"><span><Bell size={25}/></span><div><h1>Notifications Management</h1><p>Review notification capabilities and test push on your admin device</p></div></div>
    <div className="nm-notice" role="status"><CircleAlert size={17}/><p><b>Admin campaign notifications are not available.</b> The existing backend can register a browser device and send a fixed test push to the signed-in user. It does not provide campaign composition, broadcast audiences, history, or delivery analytics.</p></div>
    <div className="nm-stats-grid">
      <article><span className="nm-icon blue"><Send size={18}/></span><div><small>Notifications</small><b>—</b><em>No notification history API</em></div></article>
      <article><span className="nm-icon green"><BellRing size={18}/></span><div><small>Delivered</small><b>—</b><em>No campaign delivery results</em></div></article>
      <article><span className="nm-icon amber"><Users size={18}/></span><div><small>Read</small><b>—</b><em>Read status is not tracked</em></div></article>
      <article><span className="nm-icon red"><CircleAlert size={18}/></span><div><small>Delivery Rate</small><b>—</b><em>No delivery analytics API</em></div></article>
    </div>
    <div className="nm-insight-grid">
      <section className="nm-card"><header><h2><ChartNoAxesColumnIncreasing size={16}/> Notification Trends</h2></header><div className="nm-empty-chart"><ChartNoAxesColumnIncreasing size={26}/><b>Notification analytics unavailable</b><p>The backend does not return notification history or delivery events.</p></div></section>
      <section className="nm-card"><header><h2><BellRing size={16}/> Available Channel</h2></header><div className="nm-channel-row"><span><BellRing size={17}/></span><div><b>Browser push</b><small>Register and test this signed-in device</small></div><i>Device test</i></div><div className="nm-channel-note">Push delivery depends on server configuration, device registration, browser permission, and device settings.</div></section>
      <section className="nm-card nm-recent"><header><h2><Clock3 size={16}/> Recent Notifications</h2></header><div className="nm-empty-recent"><MessageSquare size={21}/><b>No notification history endpoint</b><p>Past sends cannot be listed or verified in this dashboard.</p></div></section>
    </div>
    <div className="nm-workspace">
      <section className="nm-list-card"><header><h2><Bell size={16}/> Notification History</h2><span>Unavailable from current API</span></header><div className="nm-table-wrap"><table className="nm-table"><thead><tr><th>Title</th><th>Type</th><th>Channel</th><th>Audience</th><th>Sent At</th><th>Status</th><th>Actions</th></tr></thead><tbody><tr><td colSpan="7"><div className="nm-empty-table"><Bell size={20}/><b>No notification records available</b><span>The backend exposes push subscription and self-test endpoints only; it does not store campaign history.</span></div></td></tr></tbody></table></div><p className="nm-limitation">Email and SMS are not available as administrator broadcast channels. The existing email service is for account OTPs; SMS provider delivery is not implemented.</p></section>
      <aside className="nm-compose"><header><h2><Send size={16}/> Test Push on This Device</h2></header><p className="nm-compose-copy">The existing push API only sends a fixed test message to the signed-in account’s registered devices. It cannot send a custom notification to other users.</p><PushNotifications token={token}/><div className="nm-no-compose"><span><Mail size={16}/><MessageSquare size={16}/></span><b>Campaign composer unavailable</b><small>Custom title/message, audience selection, scheduling, email, and SMS sends are not supported by an admin API.</small></div></aside>
    </div>
  </div>;
}
