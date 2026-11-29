import { useEffect, useState } from 'react';
import { Bell, Check, CreditCard, Globe2, KeyRound, MonitorCog, Palette, ShieldCheck, SlidersHorizontal, UserCog, UserRound, Wrench } from 'lucide-react';
import PushNotifications from './PushNotifications.jsx';

const TABS = [
  ['general', 'General Settings', UserRound],
  ['platform', 'Platform Configuration', Wrench],
  ['payments', 'Payment Settings', CreditCard],
  ['notifications', 'Notifications', Bell],
  ['security', 'Security Settings', ShieldCheck],
  ['appearance', 'Appearance', Palette],
  ['admin', 'Admin Management', UserCog],
];

export default function SettingsManagement({ user, api, token, darkMode, setDarkMode, notify, onDirtyChange }) {
  const [section, setSection] = useState('general');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dirty = Boolean(currentPassword || newPassword || confirmPassword);
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => {
    const warn = event => { if (!dirty) return; event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function chooseSection(next) {
    if (next === section) return;
    if (dirty && !window.confirm('Discard the unsaved password form?')) return;
    if (dirty) clearPasswordForm();
    setSection(next);
  }
  function clearPasswordForm() {
    setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setError('');
  }
  function cancelPassword() {
    if (dirty && !window.confirm('Discard the unsaved password form?')) return;
    clearPasswordForm();
  }
  async function submitPassword(event) {
    event.preventDefault(); setError('');
    if (newPassword.length < 10) { setError('Use a new password with at least 10 characters.'); return; }
    if (newPassword === currentPassword) { setError('Your new password must differ from your current password.'); return; }
    if (newPassword !== confirmPassword) { setError('The new password and confirmation do not match.'); return; }
    setSaving(true);
    try {
      const result = await api('/auth/change-password', { method: 'PATCH', body: JSON.stringify({ currentPassword, newPassword }) });
      clearPasswordForm(); notify?.(result?.message || 'Password updated successfully.');
    } catch (err) { setError(err?.message || 'Could not update your password.'); }
    finally { setSaving(false); }
  }

  return <div className="settings-management">
    <div className="sm-heading"><span><SlidersHorizontal size={24}/></span><div><h1>Settings Management</h1><p>Manage supported administrator preferences and review platform configuration</p></div></div>
    <div className="sm-tabs" role="tablist" aria-label="Settings categories">{TABS.map(([id, label, Icon]) => <button key={id} className={section === id ? 'active' : ''} role="tab" aria-selected={section === id} onClick={() => chooseSection(id)}><Icon size={14}/>{label}</button>)}</div>
    <div className="sm-content">
      {section === 'general' && <>
        <section className="sm-card"><header><h2><Globe2 size={16}/> General Information</h2><span className="sm-readonly">Read only</span></header><div className="sm-grid"><div className="sm-field"><small>Application</small><b>CivicRide</b><em>Application branding is defined by the frontend.</em></div><div className="sm-field"><small>Signed-in administrator</small><b>{user?.name || 'Name unavailable'}</b><em>{user?.email || 'Email unavailable'}</em></div><div className="sm-field"><small>Administrator role</small><b>{user?.role || 'Role unavailable'}</b><em>Loaded from the authenticated account.</em></div><div className="sm-field"><small>Platform contact information</small><b>Not configurable here</b><em>No admin settings API returns a saved support email or phone.</em></div></div></section>
        <section className="sm-card"><header><h2><MonitorCog size={16}/> Platform Preferences</h2><span className="sm-readonly">Unavailable</span></header><div className="sm-unavailable-grid"><p><b>Language and currency</b><span>No administrator preference or platform configuration endpoint is available.</span></p><p><b>Timezone and service area</b><span>These values cannot be read or changed from the existing admin API.</span></p><p><b>Platform / maintenance mode</b><span>No supported switch exists; this dashboard does not simulate one.</span></p></div></section>
      </>}
      {section === 'platform' && <section className="sm-card sm-single"><header><h2><Wrench size={16}/> Platform Configuration</h2><span className="sm-readonly">Unavailable</span></header><div className="sm-empty"><Wrench size={24}/><b>Platform configuration is not exposed</b><p>The existing backend has no settings endpoint or configuration model for platform name, contact details, regions, operating hours, maintenance mode, or defaults. No editable controls are shown.</p></div></section>}
      {section === 'payments' && <section className="sm-card"><header><h2><CreditCard size={16}/> Payment Settings</h2><span className="sm-readonly">Read only</span></header><div className="sm-grid"><div className="sm-field"><small>Payment methods represented on ride records</small><b>Cash</b><em>Accepted payment method value.</em></div><div className="sm-field"><small>Payment methods represented on ride records</small><b>Flutterwave</b><em>Accepted payment method value. Provider configuration is not exposed here.</em></div><div className="sm-secret-note"><ShieldCheck size={17}/><span>Payment credentials and secret keys are not displayed in the dashboard.</span></div><div className="sm-field"><small>Payment administration</small><b>Not configurable here</b><em>No admin API supports changing payment methods or provider settings.</em></div></div></section>}
      {section === 'notifications' && <section className="sm-card"><header><h2><Bell size={16}/> Notification Preferences</h2><span className="sm-readonly">This device</span></header><p className="sm-intro">Register or test browser push for the signed-in administrator’s own device. This does not change notification preferences for other users.</p><PushNotifications token={token}/><div className="sm-unavailable-grid"><p><b>Email and SMS broadcasts</b><span>No administrator channel preference or broadcast setting is available.</span></p><p><b>Notification frequency and sound</b><span>No settings API stores these preferences.</span></p></div></section>}
      {section === 'security' && <>
        <section className="sm-card"><header><h2><KeyRound size={16}/> Change Password</h2><span className="sm-supported">Supported</span></header><p className="sm-intro">Uses the existing authenticated password-change endpoint. Your current password is required; externally authenticated accounts may not have a password to change.</p><form className="sm-password-form" onSubmit={submitPassword}><label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required disabled={saving}/></label><label>New password<input type="password" autoComplete="new-password" minLength={10} value={newPassword} onChange={event => setNewPassword(event.target.value)} required disabled={saving}/><small>At least 10 characters.</small></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={10} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required disabled={saving}/></label>{error && <p className="sm-error" role="alert">{error}</p>}<div className="sm-form-actions"><button type="button" className="sm-secondary" onClick={cancelPassword} disabled={saving || !dirty}>Cancel</button><button type="submit" className="sm-primary" disabled={saving || !dirty}>{saving ? 'Updating…' : 'Update Password'}</button></div></form></section>
        <section className="sm-card"><header><h2><ShieldCheck size={16}/> Security Controls</h2><span className="sm-readonly">Unavailable</span></header><div className="sm-unavailable-grid"><p><b>Two-factor authentication</b><span>No 2FA configuration endpoint is available.</span></p><p><b>Session timeout and rate limits</b><span>These are server-side controls; no admin preference API exists.</span></p></div></section>
      </>}
      {section === 'appearance' && <section className="sm-card"><header><h2><Palette size={16}/> Appearance</h2><span className="sm-supported">Saved in this browser</span></header><p className="sm-intro">This uses CivicRide’s existing appearance preference stored in this browser. It is not a platform-wide setting.</p><label className="sm-theme-setting"><span><b>Color theme</b><small>Applied immediately and saved locally.</small></span><select value={darkMode ? 'dark' : 'light'} onChange={event => setDarkMode?.(event.target.value === 'dark')}><option value="dark">Dark</option><option value="light">Light</option></select></label><div className="sm-info-line"><Check size={14}/> Theme preference is saved automatically; no separate Save Changes action is needed.</div></section>}
      {section === 'admin' && <section className="sm-card"><header><h2><UserCog size={16}/> Administrator Management</h2><span className="sm-readonly">Read only</span></header><div className="sm-profile"><span><UserRound size={22}/></span><div><b>{user?.name || 'Name unavailable'}</b><small>{user?.email || 'Email unavailable'}</small></div><strong>{user?.role || 'Role unavailable'}</strong></div><div className="sm-empty"><UserCog size={24}/><b>Role and permission changes are unavailable</b><p>The backend does not provide administrator-role or permission management endpoints. Your current authenticated role is shown above.</p></div></section>}
    </div>
  </div>;
}
