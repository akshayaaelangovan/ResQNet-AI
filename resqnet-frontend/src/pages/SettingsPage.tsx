import { useState, useId } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Settings, User, Bell, Shield, Monitor,
  Save, RefreshCw, Moon, Sun, Volume2, VolumeX, ChevronRight, ExternalLink, Waves
} from 'lucide-react'
import { useToast } from '../components/ui/Toast'
import { useAuth } from '../hooks/useAuth'
import AudioControls from '../components/ui/AudioControls'

function getRoleFromEmail(email: string): string {
  if (email.includes('fire'))     return 'fire'
  if (email.includes('forest'))   return 'forest'
  if (email.includes('disaster')) return 'disaster'
  if (email.includes('citizen'))  return 'citizen'
  return 'demo'
}

const sections = [
  { id: 'profile',       label: 'Profile',       icon: User    },
  { id: 'notifications', label: 'Notifications', icon: Bell    },
  { id: 'audio',         label: 'Audio & Alerts',icon: Waves   },
  { id: 'security',      label: 'Security',      icon: Shield  },
  { id: 'display',       label: 'Display',       icon: Monitor },
]

export default function SettingsPage() {
  const { success, info } = useToast()
  const navigate = useNavigate()
  const { user } = useAuth()
  const nameId  = useId()
  const emailId = useId()
  const phoneId = useId()

  const [activeSection, setActiveSection] = useState('profile')
  const [saving, setSaving] = useState(false)

  /* Profile — seeded from auth user */
  const authRole = user?.provider === 'google' ? 'google' : getRoleFromEmail(user?.email ?? '')
  const [profile, setProfile] = useState({
    name:  user?.displayName ?? 'Incident Commander',
    email: user?.email       ?? 'ic@resqnet.in',
    phone: '+91 98765 43210',
    role:  authRole === 'google' ? 'fire' : (authRole === 'demo' ? 'fire' : authRole),
  })

  /* Notifications */
  const [notifs, setNotifs] = useState({
    criticalAlerts: true, weatherUpdates: true, resourceStatus: false,
    evacuationAlerts: true, sosRequests: true, sound: true,
  })

  /* Display */
  const [display, setDisplay] = useState({ darkMode: true, compactView: false, animations: true })

  const handleSave = async () => {
    setSaving(true)
    await new Promise(r => setTimeout(r, 900))
    setSaving(false)
    success('Settings saved', 'Your preferences have been updated.')
  }

  const handleReset = () => {
    setNotifs({ criticalAlerts: true, weatherUpdates: true, resourceStatus: false, evacuationAlerts: true, sosRequests: true, sound: true })
    setDisplay({ darkMode: true, compactView: false, animations: true })
    info('Settings reset', 'Defaults restored.')
  }

  return (
    <motion.div
      className="h-full overflow-y-auto p-5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex items-center gap-3 mb-5">
        <Settings className="w-5 h-5 text-brand-orange" aria-hidden="true" />
        <h1 className="font-display font-bold text-sm tracking-[0.1em] uppercase text-text-primary">
          Settings
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 max-w-4xl">
        {/* Sidebar nav */}
        <nav className="lg:col-span-1" aria-label="Settings sections">
          <div className="panel-card p-2 flex flex-row overflow-x-auto lg:flex-col gap-2 lg:gap-0.5 custom-scrollbar">
            {sections.map(s => (
              <button
                key={s.id}
                onClick={() => setActiveSection(s.id)}
                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap flex-shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60 ${
                  activeSection === s.id
                    ? 'bg-brand-orange/10 text-brand-orange font-semibold'
                    : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                }`}
                aria-current={activeSection === s.id ? 'page' : undefined}
              >
                <div className="flex items-center gap-2.5">
                  <s.icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                  <span>{s.label}</span>
                </div>
                <ChevronRight className="w-3 h-3 opacity-50" aria-hidden="true" />
              </button>
            ))}
          </div>
        </nav>

        {/* Content */}
        <div className="lg:col-span-3 space-y-4 min-w-0">
          {/* Profile */}
          {activeSection === 'profile' && (
            <motion.div className="panel-card" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }}>
              <div className="flex items-center justify-between mb-4">
                <p className="section-label">Profile Information</p>
                <button
                  className="flex items-center gap-1.5 text-[11px] text-brand-orange hover:underline"
                  onClick={() => navigate('/app/profile')}
                  aria-label="Open full profile page"
                >
                  <ExternalLink className="w-3 h-3" />
                  Full Profile
                </button>
              </div>
              <div className="flex items-center gap-4 mb-5">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover border-2 border-brand-orange/30 flex-shrink-0"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-xl flex-shrink-0 border-2 border-brand-orange/30"
                    style={{ background: 'linear-gradient(135deg, #c4501f, #e8622a)' }}
                    aria-label="User avatar"
                  >
                    {(profile.name).split(' ').map(w => w[0]).join('').toUpperCase().slice(0,2)}
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-text-primary">{profile.name}</p>
                  <p className="text-[11px] text-text-muted">
                    {profile.role === 'fire' ? 'Fire Department' : profile.role === 'forest' ? 'Forest Department' : profile.role === 'disaster' ? 'Disaster Mgmt' : 'Citizen'} · Level 3 Auth
                  </p>
                  <p className="text-[10px] text-text-muted mt-0.5">{user?.provider === 'google' ? 'Google OAuth' : 'Demo Session'}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { id: nameId,  label: 'Full Name',   key: 'name',  type: 'text',  autoComplete: 'name'  },
                  { id: emailId, label: 'Email',        key: 'email', type: 'email', autoComplete: 'email' },
                  { id: phoneId, label: 'Phone Number', key: 'phone', type: 'tel',   autoComplete: 'tel'   },
                ].map(f => (
                  <div key={f.key}>
                    <label htmlFor={f.id} className="text-[11px] text-text-muted font-medium block mb-1">{f.label}</label>
                    <input
                      id={f.id}
                      type={f.type}
                      value={profile[f.key as keyof typeof profile]}
                      onChange={e => setProfile(p => ({ ...p, [f.key]: e.target.value }))}
                      className="input-field"
                      autoComplete={f.autoComplete}
                    />
                  </div>
                ))}
                <div>
                  <label className="text-[11px] text-text-muted font-medium block mb-1">Role</label>
                  <select
                    value={profile.role}
                    onChange={e => setProfile(p => ({ ...p, role: e.target.value }))}
                    className="input-field"
                  >
                    <option value="fire">Fire Department</option>
                    <option value="forest">Forest Department</option>
                    <option value="disaster">Disaster Management</option>
                    <option value="citizen">Citizen</option>
                  </select>
                </div>
              </div>
            </motion.div>
          )}

          {/* Notifications */}
          {activeSection === 'notifications' && (
            <motion.div className="panel-card" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }}>
              <p className="section-label mb-4">Notification Preferences</p>
              <div className="space-y-3" role="group" aria-label="Notification settings">
                {[
                  { key: 'criticalAlerts',    label: 'Critical Fire Alerts',     desc: 'Immediate alerts for new fire incidents' },
                  { key: 'weatherUpdates',    label: 'Weather Updates',          desc: 'Wind, humidity, and temperature changes' },
                  { key: 'resourceStatus',    label: 'Resource Status Changes',  desc: 'Truck, personnel, and equipment updates' },
                  { key: 'evacuationAlerts',  label: 'Evacuation Alerts',        desc: 'Route changes and zone updates' },
                  { key: 'sosRequests',       label: 'SOS Requests',             desc: 'Community emergency requests' },
                  { key: 'sound',             label: 'Alert Sound',              desc: 'Play audio on critical notifications', extraIcon: true },
                ].map(item => (
                  <div key={item.key} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface border border-surface-border">
                    <div className="flex items-center gap-2.5">
                      {item.extraIcon && (
                        notifs.sound
                          ? <Volume2 className="w-4 h-4 text-text-muted flex-shrink-0" aria-hidden="true" />
                          : <VolumeX className="w-4 h-4 text-text-muted flex-shrink-0" aria-hidden="true" />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-text-primary">{item.label}</p>
                        <p className="text-[10px] text-text-muted">{item.desc}</p>
                      </div>
                    </div>
                    <button
                      role="switch"
                      aria-checked={notifs[item.key as keyof typeof notifs]}
                      aria-label={`Toggle ${item.label}`}
                      className={`relative w-10 h-5 rounded-full transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/60 ${
                        notifs[item.key as keyof typeof notifs] ? 'bg-brand-orange' : 'bg-surface-border'
                      }`}
                      onClick={() => setNotifs(n => ({ ...n, [item.key]: !n[item.key as keyof typeof notifs] }))}
                    >
                      <motion.span
                        layout
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow"
                        style={{ left: notifs[item.key as keyof typeof notifs] ? 'calc(100% - 18px)' : '2px' }}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Audio & Alerts */}
          {activeSection === 'audio' && (
            <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }}>
              <AudioControls />
            </motion.div>
          )}

          {/* Security */}
          {activeSection === 'security' && (
            <motion.div className="panel-card" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }}>
              <p className="section-label mb-4">Security Settings</p>
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-surface border border-surface-border">
                  <p className="text-xs font-semibold text-text-primary mb-0.5">Two-Factor Authentication</p>
                  <p className="text-[10px] text-text-muted mb-3">Secure your account with TOTP or SMS verification</p>
                  <button
                    className="px-3 py-1.5 rounded-lg bg-brand-orange/20 border border-brand-orange/30 text-[11px] text-brand-orange font-semibold hover:bg-brand-orange/30 transition-colors"
                    onClick={() => info('2FA Setup', 'Coming soon — contact your system administrator.')}
                  >
                    Enable 2FA
                  </button>
                </div>
                <div className="p-3 rounded-lg bg-surface border border-surface-border">
                  <p className="text-xs font-semibold text-text-primary mb-0.5">Change Password</p>
                  <p className="text-[10px] text-text-muted mb-3">Last changed 30 days ago</p>
                  <button
                    className="px-3 py-1.5 rounded-lg border border-surface-border text-[11px] text-text-secondary hover:bg-surface-hover transition-colors"
                    onClick={() => info('Password Change', 'Feature coming soon.')}
                  >
                    Update Password
                  </button>
                </div>
                <div className="p-3 rounded-lg bg-surface border border-surface-border">
                  <p className="text-xs font-semibold text-text-primary mb-0.5">Active Sessions</p>
                  <p className="text-[10px] text-text-muted">1 active session · Chrome, Windows · Uttarakhand, IN</p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Display */}
          {activeSection === 'display' && (
            <motion.div className="panel-card" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }}>
              <p className="section-label mb-4">Display Preferences</p>
              <div className="space-y-3" role="group" aria-label="Display settings">
                {[
                  { key: 'darkMode',     label: 'Dark Mode',       desc: 'Use dark color scheme',     icon: display.darkMode ? Moon : Sun },
                  { key: 'compactView',  label: 'Compact View',    desc: 'Reduce spacing and density', icon: Monitor },
                  { key: 'animations',   label: 'Animations',      desc: 'Enable UI motion effects',   icon: Settings },
                ].map(item => (
                  <div key={item.key} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface border border-surface-border">
                    <div className="flex items-center gap-2.5">
                      <item.icon className="w-4 h-4 text-text-muted flex-shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-text-primary">{item.label}</p>
                        <p className="text-[10px] text-text-muted">{item.desc}</p>
                      </div>
                    </div>
                    <button
                      role="switch"
                      aria-checked={display[item.key as keyof typeof display]}
                      aria-label={`Toggle ${item.label}`}
                      className={`relative w-10 h-5 rounded-full transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/60 ${
                        display[item.key as keyof typeof display] ? 'bg-brand-orange' : 'bg-surface-border'
                      }`}
                      onClick={() => setDisplay(d => ({ ...d, [item.key]: !d[item.key as keyof typeof display] }))}
                    >
                      <motion.span
                        layout
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow"
                        style={{ left: display[item.key as keyof typeof display] ? 'calc(100% - 18px)' : '2px' }}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Save / Reset buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
            <motion.button
              className="btn-primary w-full sm:w-auto sm:px-8 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              onClick={handleSave}
              disabled={saving}
              whileHover={!saving ? { scale: 1.01 } : {}}
              whileTap={!saving ? { scale: 0.97 } : {}}
              aria-busy={saving}
              aria-label="Save settings"
            >
              {saving ? (
                <>
                  <motion.div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} />
                  Saving...
                </>
              ) : (
                <><Save className="w-4 h-4" /> Save Changes</>
              )}
            </motion.button>
            <button
              className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg border border-surface-border text-sm text-text-secondary hover:bg-surface-hover hover:text-text-primary transition-colors w-full sm:w-auto"
              onClick={handleReset}
              aria-label="Reset settings to defaults"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset to Defaults
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
