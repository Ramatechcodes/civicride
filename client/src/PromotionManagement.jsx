import { CalendarDays, ChartNoAxesColumnIncreasing, Megaphone, Tag, Users, CircleAlert } from 'lucide-react';

const unavailable = 'Unavailable';

export default function PromotionManagement() {
  return <div className="promotion-management">
    <div className="pm-heading"><span><Megaphone size={25}/></span><div><h1>Promotions Management</h1><p>Campaign data and management are not connected to this application</p></div></div>
    <div className="pm-notice" role="status"><CircleAlert size={17}/><p><b>Promotion management is unavailable.</b> The current backend has no promotion campaign model, admin endpoints, or campaign data in its dashboard response. This page does not create sample campaigns or report invented results.</p></div>
    <div className="pm-stats-grid">
      <article><span className="pm-icon blue"><Tag size={18}/></span><div><small>Total Promotions</small><b>—</b><em>{unavailable} from current API</em></div></article>
      <article><span className="pm-icon green"><CalendarDays size={18}/></span><div><small>Active Promotions</small><b>—</b><em>No campaign statuses returned</em></div></article>
      <article><span className="pm-icon amber"><CalendarDays size={18}/></span><div><small>Expired Promotions</small><b>—</b><em>No validity dates returned</em></div></article>
      <article><span className="pm-icon purple"><Users size={18}/></span><div><small>Users Benefited</small><b>—</b><em>No redemption data returned</em></div></article>
    </div>
    <div className="pm-insight-grid">
      <section className="pm-card pm-performance"><header><h2><ChartNoAxesColumnIncreasing size={16}/> Promotion Performance</h2></header><div className="pm-unavailable-chart"><ChartNoAxesColumnIncreasing size={27}/><b>Performance analytics unavailable</b><p>There are no campaign or redemption records to chart.</p></div></section>
      <section className="pm-card pm-featured"><header><h2><Tag size={16}/> Top Performing Promotion</h2></header><div className="pm-featured-empty"><span><Megaphone size={24}/></span><b>No promotion records available</b><p>Performance and redemption totals will appear here when the backend provides campaign data.</p></div><div className="pm-featured-metrics"><span>Users <b>—</b></span><span>Revenue <b>—</b></span><span>Redemptions <b>—</b></span></div></section>
      <section className="pm-card pm-create"><header><h2><Tag size={16}/> Create Promotion</h2></header><div className="pm-create-empty"><span><CircleAlert size={21}/></span><b>Campaign creation is not supported</b><p>No create or update endpoint exists. A campaign cannot be saved or managed from this dashboard.</p></div></section>
    </div>
    <section className="pm-list-card"><div className="pm-list-heading"><h2><Tag size={16}/> All Promotions</h2><span>Campaign listing unavailable</span></div><div className="pm-table-wrap"><table className="pm-table"><thead><tr><th>#</th><th>Promotion</th><th>Type</th><th>Value</th><th>Applies To</th><th>Validity</th><th>Status</th><th>Performance</th><th>Actions</th></tr></thead><tbody><tr><td colSpan="9"><div className="pm-empty"><Tag size={20}/><b>No campaign data available</b><span>The backend does not expose a promotion listing API. No sample records are shown.</span></div></td></tr></tbody></table></div><p className="pm-limit">Promotion types, discount rules, eligibility, redemption limits, campaign actions, and redemption analytics are not supported by the existing backend.</p></section>
  </div>;
}
