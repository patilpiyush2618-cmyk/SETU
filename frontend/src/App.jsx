import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import {
  FiActivity, FiAlertCircle, FiArrowRight, FiBell,
  FiChevronDown, FiClock, FiHeart, FiHome, FiLock, FiMenu,
  FiMic, FiMoreVertical, FiPaperclip, FiPhone, FiSearch,
  FiSend, FiShield, FiTrash2, FiUsers, FiX
} from 'react-icons/fi'
import './App.css'

const resources = [
  { icon: '🏠', category: 'Relocation', title: 'Posting & Relocation Guide', text: 'Transfer planning, family housing, ration card and travel support.', meta: 'Indian Army welfare guides', sourceUrl: 'https://ksb.gov.in/', contactUrl: 'https://desw.gov.in/' },
  { icon: '🎓', category: 'Education', title: 'School & Education', text: 'Army schools, PM scholarship, admissions and education assistance.', meta: 'Verified schemes', sourceUrl: 'https://www.education.gov.in/scholarships-education-loan-0', contactUrl: 'https://aps-csb.in/' },
  { icon: '💚', category: 'Wellness', title: 'Mental Health Support', text: 'Tele-MANAS counselling and mental wellness resources across India.', meta: 'Government support', sourceUrl: 'https://telemanas.mohfw.gov.in/', contactUrl: 'tel:14416' },
]

const API_URL = import.meta.env.VITE_API_URL ||
  (window.location.hostname.endsWith('github.io') ? 'https://setu-pw5w.onrender.com' : 'http://127.0.0.1:5000')
const initialGroups = [
  { key: 'deployment-support', title: 'Deployment Support', location: 'Pan-India', memberCount: 0, tone: 'sage', icon: '✦' },
  { key: 'pcs-moving', title: 'Posting & Relocation Circle', location: 'Delhi Cantonment', memberCount: 0, tone: 'gold', icon: '⌂' },
  { key: 'military-spouse', title: 'Armed Forces Family Circle', location: 'Pune Cantonment', memberCount: 0, tone: 'blue', icon: '♡' },
]

function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`}>
      <div className="brand-mark"><FiShield /></div>
      <div>
        <strong>SETU</strong>
        {!compact && <span>Indian Armed Forces Family Network</span>}
      </div>
    </div>
  )
}

const hashTrialPassword = async (password) => {
  const bytes = new TextEncoder().encode(password)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

const getTrialAccounts = () => {
  try {
    return JSON.parse(localStorage.getItem('setu-trial-accounts') || '[]')
  } catch {
    return []
  }
}

function AuthModal({ mode, onClose, onSuccess }) {
  const [role, setRole] = useState('Spouse')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = form.get('email')
    const password = form.get('password')
    const name = form.get('name')
    const city = form.get('city')
    setLoading(true)
    setError('')

    if (window.location.hostname.endsWith('github.io')) {
      const accounts = getTrialAccounts()
      const normalizedEmail = String(email).toLowerCase().trim()

      if (mode === 'signup') {
        if (accounts.some((account) => account.email === normalizedEmail)) {
          setError('This email already has a trial account on this device.')
          setLoading(false)
          return
        }

        const profile = {
          id: `trial-${Date.now()}`,
          name: String(name),
          email: normalizedEmail,
          role: role.toLowerCase(),
          city: String(city),
          verificationStatus: 'trial',
          passwordHash: await hashTrialPassword(String(password)),
        }
        localStorage.setItem('setu-trial-accounts', JSON.stringify([...accounts, profile]))
        localStorage.setItem('setu-user', JSON.stringify(profile))
        localStorage.setItem('setu-token', `trial-${profile.id}`)
        onSuccess(profile)
        setLoading(false)
        return
      }

      const account = accounts.find((item) => item.email === normalizedEmail)
      if (account && account.passwordHash === await hashTrialPassword(String(password))) {
        localStorage.setItem('setu-user', JSON.stringify(account))
        localStorage.setItem('setu-token', `trial-${account.id}`)
        onSuccess(account)
      } else {
        setError('No trial account was found for this email and password on this device.')
      }
      setLoading(false)
      return
    }

    try {
      const controller = new AbortController()
      const timeoutId = window.setTimeout(() => controller.abort(), 15000)
      const response = await fetch(`${API_URL}/api/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          name: name || 'Alex Morgan',
          email,
          password,
          role: role.toLowerCase(),
          city,
        }),
      })
      window.clearTimeout(timeoutId)
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Unable to continue')
      localStorage.setItem('setu-token', data.token)
      onSuccess({ name: data.name, role: data.role, id: data._id, verificationStatus: data.verificationStatus })
    } catch (authError) {
      const isNetworkError = authError.name === 'AbortError' ||
        authError.message === 'Failed to fetch'

      if (isNetworkError) {
        const accounts = getTrialAccounts()
        if (mode === 'signup') {
          const normalizedEmail = String(email).toLowerCase().trim()
          if (accounts.some((account) => account.email === normalizedEmail)) {
            setError('This email already has a trial account on this device.')
          } else {
            const profile = {
              id: `trial-${Date.now()}`,
              name: String(name),
              email: normalizedEmail,
              role: role.toLowerCase(),
              city: String(city),
              verificationStatus: 'trial',
              passwordHash: await hashTrialPassword(String(password)),
            }
            localStorage.setItem('setu-trial-accounts', JSON.stringify([...accounts, profile]))
            localStorage.setItem('setu-user', JSON.stringify(profile))
            localStorage.setItem('setu-token', `trial-${Date.now()}`)
            onSuccess(profile)
            setLoading(false)
            return
          }
        } else {
          const normalizedEmail = String(email).toLowerCase().trim()
          const account = accounts.find((item) => item.email === normalizedEmail)
          if (account && account.passwordHash === await hashTrialPassword(String(password))) {
            localStorage.setItem('setu-user', JSON.stringify(account))
            localStorage.setItem('setu-token', `trial-${Date.now()}`)
            onSuccess(account)
            setLoading(false)
            return
          }
          setError('Unable to reach the server, or the trial account details are incorrect.')
        }
      } else {
        setError(authError.message || 'Unable to continue')
      }
      setLoading(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="auth-modal" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><FiX /></button>
        <Brand compact />
        <h2>{mode === 'login' ? 'Welcome back' : 'Join the network'}</h2>
        <p className="modal-lead">{mode === 'login' ? 'Sign in to connect with your community.' : 'Create a verified family support account.'}</p>
        <form onSubmit={submit}>
          {mode === 'signup' && (
            <>
              <label>Full name<input name="name" required placeholder="Your name" /></label>
              <label>I am a<select value={role} onChange={(e) => setRole(e.target.value)}><option>Spouse</option><option>Parent</option><option>Sibling</option><option>NGO</option></select></label>
            </>
          )}
          <label>Email address<input name="email" required type="email" placeholder="name@example.com" /></label>
          <label>Password<input name="password" required type="password" minLength="6" placeholder="At least 6 characters" /></label>
          {mode === 'signup' && (
            <>
              <label>City or state<input name="city" required placeholder="City or state" /></label>
            </>
          )}
          {error && <p className="auth-error">{error}</p>}
          <button className="primary auth-submit" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <FiArrowRight /></button>
        </form>
        <p className="privacy-note"><FiLock /> Your information stays private and secure.</p>
      </div>
    </div>
  )
}

function App() {
  const [authMode, setAuthMode] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [user, setUser] = useState(null)
  const [active, setActive] = useState('Home')
  const [alertSent, setAlertSent] = useState(false)
  const [groups, setGroups] = useState(initialGroups)
  const [selectedCommunity, setSelectedCommunity] = useState(initialGroups[0])
  const [chatMessage, setChatMessage] = useState('')
  const [chatMessages, setChatMessages] = useState({})
  const [joinedCommunities, setJoinedCommunities] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('setu-trial-communities') || '[]')
    } catch {
      return []
    }
  })
  const [attachment, setAttachment] = useState(null)
  const [recording, setRecording] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [communityMembers, setCommunityMembers] = useState([])
  const [chatError, setChatError] = useState('')
  const [messageMenu, setMessageMenu] = useState(null)
  const [liveResources, setLiveResources] = useState([])
  const [liveEvents, setLiveEvents] = useState([])
  const [adminData, setAdminData] = useState(null)
  const mediaRecorderRef = useRef(null)
  const voiceChunksRef = useRef([])

  useEffect(() => {
    const saved = localStorage.getItem('setu-user') || localStorage.getItem('homefront-user')
    if (saved) setUser(JSON.parse(saved))
  }, [])

  useEffect(() => {
    try {
      const savedMessages = JSON.parse(localStorage.getItem('setu-trial-messages') || '{}')
      setChatMessages((current) => ({ ...savedMessages, ...current }))
    } catch {}
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('setu-token')
    if (token?.startsWith('trial-')) return
    fetch(`${API_URL}/api/communities`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
      .then((response) => response.json())
      .then((data) => {
        if (data.communities) setGroups(data.communities)
        if (data.joinedKeys) setJoinedCommunities(data.joinedKeys)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    Promise.all([
      fetch(`${API_URL}/api/support/resources`).then((response) => response.json()),
      fetch(`${API_URL}/api/support/events`).then((response) => response.json())
    ]).then(([resourceData, eventData]) => {
      if (resourceData.resources) setLiveResources(resourceData.resources)
      if (eventData.events) setLiveEvents(eventData.events)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (!user) return
    const token = localStorage.getItem('setu-token')
    if (!token || token.startsWith('trial-')) return
    const socket = io(API_URL, { auth: { token } })
    socket.on('community-message', (message) => {
      setChatMessages((current) => {
        const key = selectedCommunity.key
        const existing = current[key] || []
        if (existing.some((item) => item.id === message.id)) return current
        return { ...current, [key]: [...existing, { ...message, mine: message.name === user.name }] }
      })
    })
    socket.on('community-message-deleted', (messageId) => {
      setChatMessages((current) => ({
        ...current,
        [selectedCommunity.key]: (current[selectedCommunity.key] || []).filter((message) => message.id !== messageId)
      }))
    })
    socket.emit('join-community', selectedCommunity.key)
    return () => socket.disconnect()
  }, [user, selectedCommunity.key])

  useEffect(() => {
    if (!user || !selectedCommunity) return
    const token = localStorage.getItem('setu-token')
    if (!token || token.startsWith('trial-')) return
    fetch(`${API_URL}/api/communities/${selectedCommunity.key}/messages`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (data?.messages) setChatMessages((current) => ({ ...current, [selectedCommunity.key]: data.messages }))
      })
      .catch(() => {})
  }, [user, selectedCommunity.key])

  const loginSuccess = (profile) => {
    setUser(profile)
    localStorage.setItem('setu-user', JSON.stringify(profile))
    localStorage.removeItem('homefront-user')
    setAuthMode(null)
  }

  const logout = () => {
    setUser(null)
    localStorage.removeItem('setu-user')
    localStorage.removeItem('setu-token')
    localStorage.removeItem('homefront-user')
    localStorage.removeItem('homefront-token')
    setActive('Home')
  }

  const joinCommunity = async (community) => {
    if (!user) {
      setAuthMode('signup')
      return
    }
    const token = localStorage.getItem('setu-token')
    setChatError('')
    if (!token) {
      setChatError('Your session expired. Please sign in again.')
      setAuthMode('login')
      return
    }
    if (joinedCommunities.includes(community.key)) {
      setSelectedCommunity(community)
      setActive('Community')
      return
    }
    if (token.startsWith('trial-')) {
      const nextJoined = [...new Set([...joinedCommunities, community.key])]
      setJoinedCommunities(nextJoined)
      localStorage.setItem('setu-trial-communities', JSON.stringify(nextJoined))
      setGroups((current) => current.map((item) => item.key === community.key
        ? { ...item, memberCount: Math.max(1, (item.memberCount || 0) + 1), isAdmin: true }
        : item))
      setSelectedCommunity({ ...community, memberCount: Math.max(1, (community.memberCount || 0) + 1), isAdmin: true })
      setActive('Community')
      return
    }
    try {
      const response = await fetch(`${API_URL}/api/communities/${community.key}/join`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await response.json()
      if (response.ok) {
        setJoinedCommunities((current) => [...new Set([...current, community.key])])
        setSelectedCommunity({ ...community, ...data.community })
        setActive('Community')
      } else {
        setChatError(data.message || 'Unable to join this community')
      }
    } catch {
      setJoinedCommunities((current) => [...new Set([...current, community.key])])
      setSelectedCommunity(community)
      setActive('Community')
    }
  }

  const sendChatMessage = async (event) => {
    event.preventDefault()
    const text = chatMessage.trim()
    if (!text && !attachment) return
    if (!user) {
      setAuthMode('signup')
      return
    }
    if (!joinedCommunities.includes(selectedCommunity.key)) return
    const token = localStorage.getItem('setu-token')
    if (token?.startsWith('trial-')) {
      let trialUrl = ''
      if (attachment) {
        trialUrl = await new Promise((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.readAsDataURL(attachment)
        })
      }

      const message = {
        id: `trial-${Date.now()}`,
        name: user.name,
        text,
        time: new Date().toISOString(),
        mine: true,
        attachment: attachment ? {
          name: attachment.name,
          url: trialUrl,
          mimeType: attachment.type,
          size: attachment.size,
          kind: attachment.type.startsWith('audio/') ? 'audio' : 'file',
        } : null,
      }

      setChatMessages((current) => {
        const key = selectedCommunity.key
        const localMessages = [...(current[key] || []), message]
        try {
          const saved = JSON.parse(localStorage.getItem('setu-trial-messages') || '{}')
          localStorage.setItem('setu-trial-messages', JSON.stringify({ ...saved, [key]: localMessages }))
        } catch {
          setChatError('This attachment is too large for browser storage.')
        }
        return { ...current, [key]: localMessages }
      })
      setAttachment(null)
      setChatMessage('')
      return
    }
    if (attachment) {
      if (token?.startsWith('trial-')) {
        const url = URL.createObjectURL(attachment)
        const message = {
          id: `trial-${Date.now()}`,
          name: user.name,
          text: chatMessage.trim(),
          time: new Date().toISOString(),
          mine: true,
          attachment: {
            name: attachment.name,
            url,
            mimeType: attachment.type,
            size: attachment.size,
            kind: attachment.type.startsWith('audio/') ? 'audio' : 'file',
          },
        }
        setChatMessages((current) => {
          const key = selectedCommunity.key
          const localMessages = [...(current[key] || []), message]
          const saved = JSON.parse(localStorage.getItem('setu-trial-messages') || '{}')
          localStorage.setItem('setu-trial-messages', JSON.stringify({
            ...saved,
            [key]: localMessages.map((item) => item.attachment?.url?.startsWith('blob:')
              ? { ...item, attachment: { ...item.attachment, url: '' } }
              : item)
          }))
          return { ...current, [key]: localMessages }
        })
        setAttachment(null)
        setChatMessage('')
        return
      }
      const form = new FormData()
      form.append('attachment', attachment)
      form.append('text', text)
      const response = await fetch(`${API_URL}/api/communities/${selectedCommunity.key}/attachments`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form
      })
      const data = await response.json()
      if (!response.ok) {
        setChatError(data.message || 'Your attachment could not be sent')
      } else {
        setChatMessages((current) => {
          const key = selectedCommunity.key
          const existing = current[key] || []
          if (existing.some((item) => item.id === data.message.id)) return current
          return { ...current, [key]: [...existing, data.message] }
        })
      }
      setAttachment(null)
    } else {
      try {
        const response = await fetch(`${API_URL}/api/communities/${selectedCommunity.key}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ text })
        })
        const data = await response.json()
        if (!response.ok) {
          setChatError(data.message || 'Your message could not be sent')
        } else {
          setChatMessages((current) => {
            const key = selectedCommunity.key
            const existing = current[key] || []
            if (existing.some((item) => item.id === data.message.id)) return current
            return { ...current, [key]: [...existing, data.message] }
          })
        }
      } catch {
        const message = {
          id: `trial-${Date.now()}`,
          name: user.name,
          text,
          time: new Date().toISOString(),
          mine: true,
        }
        setChatMessages((current) => {
          const key = selectedCommunity.key
          const localMessages = [...(current[key] || []), message]
          const saved = JSON.parse(localStorage.getItem('setu-trial-messages') || '{}')
          localStorage.setItem('setu-trial-messages', JSON.stringify({ ...saved, [key]: localMessages }))
          return { ...current, [key]: localMessages }
        })
      }
    }
    setChatMessage('')
  }

  const startRecording = async () => {
    if (!joinedCommunities.includes(selectedCommunity.key)) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      voiceChunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size) voiceChunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(voiceChunksRef.current, { type: 'audio/webm' })
        setAttachment(new File([blob], `voice-message-${Date.now()}.webm`, { type: 'audio/webm' }))
        stream.getTracks().forEach((track) => track.stop())
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setRecording(true)
    } catch {
      setRecording(false)
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop()
    setRecording(false)
  }

  const loadCommunityAdmin = async (community) => {
    const token = localStorage.getItem('setu-token')
    if (token?.startsWith('trial-')) {
      setCommunityMembers([{
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'Trial community admin',
        isAdmin: true
      }])
      setAdminOpen(true)
      return
    }
    const response = await fetch(`${API_URL}/api/communities/${community.key}/admin`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (response.ok) {
      const data = await response.json()
      setCommunityMembers(data.members)
      setAdminOpen(true)
    }
  }

  const runAdminAction = async (action, memberId) => {
    const token = localStorage.getItem('setu-token')
    if (token?.startsWith('trial-')) {
      setChatError(action === 'promote'
        ? 'Trial mode: member promotion is available after the backend is deployed.'
        : 'Trial mode: community member removal is local-only.')
      return
    }
    const url = action === 'promote'
      ? `${API_URL}/api/communities/${selectedCommunity.key}/admin/promote/${memberId}`
      : `${API_URL}/api/communities/${selectedCommunity.key}/admin/remove/${memberId}`
    await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
    await loadCommunityAdmin(selectedCommunity)
  }

  const deleteCommunityMessage = async (messageId) => {
    const token = localStorage.getItem('setu-token')
    if (token?.startsWith('trial-')) {
      setChatMessages((current) => {
        const nextMessages = (current[selectedCommunity.key] || []).filter((message) => message.id !== messageId)
        const saved = JSON.parse(localStorage.getItem('setu-trial-messages') || '{}')
        localStorage.setItem('setu-trial-messages', JSON.stringify({
          ...saved,
          [selectedCommunity.key]: nextMessages
        }))
        return { ...current, [selectedCommunity.key]: nextMessages }
      })
      setMessageMenu(null)
      return
    }
    await fetch(`${API_URL}/api/communities/${selectedCommunity.key}/messages/${messageId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    })
  }

  const loadAdminDashboard = async () => {
    const token = localStorage.getItem('setu-token')
    const [dashboardResponse, usersResponse] = await Promise.all([
      fetch(`${API_URL}/api/admin/dashboard`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`${API_URL}/api/admin/users`, { headers: { Authorization: `Bearer ${token}` } })
    ])
    if (dashboardResponse.ok && usersResponse.ok) {
      const dashboard = await dashboardResponse.json()
      const users = await usersResponse.json()
      setAdminData({ ...dashboard, users: users.users })
      setActive('Admin')
    }
  }

  const updateUserStatus = async (id, status) => {
    const token = localStorage.getItem('setu-token')
    await fetch(`${API_URL}/api/admin/users/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status })
    })
    await loadAdminDashboard()
  }

  const navItems = user?.role === 'admin'
    ? ['Home', 'Community', 'Resources', 'Events', 'Admin']
    : ['Home', 'Community', 'Resources', 'Events']

  return (
    <div className="app-shell">
      <header className="topbar">
        <Brand />
        <nav className={mobileOpen ? 'nav nav--open' : 'nav'} aria-label="Main navigation">
          {navItems.map((item) => (
            <button key={item} className={active === item ? 'active' : ''} onClick={() => {
              if (item === 'Admin') loadAdminDashboard()
              else setActive(item)
              setMobileOpen(false)
            }}>{item}</button>
          ))}
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <button className="icon-button" aria-label="Notifications"><FiBell /><span className="notice-dot" /></button>
              <button className="profile-button" onClick={logout}><span>{user.name.split(' ').map(n => n[0]).join('')}</span><div><strong>{user.name}</strong><small>{user.role}</small></div><FiChevronDown /></button>
            </>
          ) : (
            <>
              <button className="text-button" onClick={() => setAuthMode('login')}>Sign in</button>
              <button className="primary" onClick={() => setAuthMode('signup')}>Join network <FiArrowRight /></button>
            </>
          )}
          <button className="menu-button" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Menu">{mobileOpen ? <FiX /> : <FiMenu />}</button>
        </div>
      </header>

      {active === 'Home' ? (
        <main>
          <section className="hero-section">
            <div className="hero-copy">
              <div className="eyebrow"><span />Built for Indian armed forces families</div>
              <h1>You are not alone.<br /><em>We’re here together.</em></h1>
              <p>A trusted community for connection, practical support and guidance through every posting, deployment and transition in India.</p>
              <div className="hero-actions">
                <button className="primary large" onClick={() => user ? setActive('Community') : setAuthMode('signup')}>Find your community <FiArrowRight /></button>
                <button className="secondary large" onClick={() => setActive('Resources')}><FiHeart /> Explore resources</button>
              </div>
              <div className="trust-row">
                <div className="avatars"><span>A</span><span>M</span><span>J</span><span>+</span></div>
                <div><strong>Growing Indian family network</strong><small>Real members joining each cantonment community</small></div>
              </div>
            </div>
            <div className="hero-visual">
              <div className="photo-card">
                <div className="family-illustration" aria-label="Indian armed forces family illustration">
                  <div className="sun" />
                  <div className="hill hill-back" />
                  <div className="hill hill-front" />
                  <div className="person person-one"><i /></div>
                  <div className="person person-two"><i /></div>
                  <div className="child"><i /></div>
                </div>
              </div>
              <div className="verified-card"><span><FiShield /></span><div><strong>Verified community</strong><small>Members are personally reviewed</small></div></div>
              <div className="support-card"><span><FiHeart /></span><div><strong>24/7 support</strong><small>Help when you need it</small></div></div>
            </div>
          </section>

          <section className="support-strip">
            <div className="support-intro"><span className="support-icon"><FiActivity /></span><div><small>Immediate support</small><strong>Need help right now?</strong></div></div>
            <button onClick={() => {
              setAlertSent(true)
              window.location.href = 'tel:112'
            }} className={alertSent ? 'crisis-button crisis-button--sent' : 'crisis-button'}>
              {alertSent ? <><FiShield /> Alert sent</> : <><FiPhone /> Get crisis support</>}
            </button>
            <a href="tel:112" className="helpline">112 <span>National emergency helpline</span></a>
            <a href="tel:181" className="helpline">181 <span>Women helpline</span></a>
            <a href="tel:14416" className="helpline">14416 <span>Tele-MANAS mental health</span></a>
          </section>

          <section className="community-section">
            <div className="section-heading">
              <div><span className="section-kicker">Find your people</span><h2>Community spaces</h2></div>
              <button className="link-button" onClick={() => setActive('Community')}>View all communities <FiArrowRight /></button>
            </div>
            <div className="card-grid">
              {groups.map((group) => (
                <article className="community-card" key={group.title}>
                  <div className={`group-art ${group.tone}`}><span>{group.icon}</span></div>
                  <div className="community-card-body">
                    <div className="location"><FiHome /> {group.location}</div>
                    <h3>{group.title}</h3>
                    <div className="group-meta"><span><FiUsers /> {group.memberCount || 0} members</span><button onClick={() => joinCommunity(group)}>{joinedCommunities.includes(group.key) ? 'Open' : 'Join'} <FiArrowRight /></button></div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="resources-section">
            <div className="section-heading">
              <div><span className="section-kicker">Practical guidance</span><h2>Support resources</h2></div>
              <button className="link-button" onClick={() => setActive('Resources')}>Explore library <FiArrowRight /></button>
            </div>
            <div className="resource-grid">
              {(liveResources.length ? liveResources : resources).slice(0, 3).map((item) => (
                <article className="resource-card" key={item.title} onClick={() => {
                  const url = item.sourceUrl || item.contactUrl
                  if (url) window.open(url, url.startsWith('tel:') ? '_self' : '_blank', 'noopener,noreferrer')
                }}>
                  <div className="resource-icon">{item.icon || '◆'}</div>
                  <small>{item.category}</small>
                  <h3>{item.title}</h3>
                  <p>{item.description || item.text}</p>
                  <div className="resource-footer"><span>{item.sourceName || item.meta || 'Verified resource'}</span>{item.sourceUrl || item.contactUrl ? <a aria-label={`Open ${item.title}`} href={item.sourceUrl || item.contactUrl} target="_blank" rel="noreferrer"><FiArrowRight /></a> : <button aria-label={`Open ${item.title}`}><FiArrowRight /></button>}</div>
                </article>
              ))}
            </div>
          </section>
        </main>
      ) : (
        <main className="page-view">
          <div className="page-heading">
            <span className="section-kicker">{active === 'Community' ? 'Connect & share' : active === 'Resources' ? 'Verified information' : 'Upcoming together'}</span>
            <h1>{active}</h1>
          </div>
          {active === 'Community' && (
            <div className="community-chat-layout">
              <aside className="community-sidebar">
                <div className="search-panel chat-search"><FiSearch /><input placeholder="Search communities" /></div>
                {groups.map((group) => (
                  <button
                    key={group.title}
                    className={`community-room ${selectedCommunity.title === group.title ? 'community-room--active' : ''}`}
                    onClick={() => joinCommunity(group)}
                  >
                    <span className={`room-icon ${group.tone}`}>{group.icon}</span>
                    <span><strong>{group.title}</strong><small>{group.location} · {group.memberCount || 0} members</small></span>
                  </button>
                ))}
              </aside>
              <section className="chat-window">
                <header className="chat-header">
                  <div><span className={`room-icon ${selectedCommunity.tone}`}>{selectedCommunity.icon}</span><div><h2>{selectedCommunity.title}</h2><small>{selectedCommunity.memberCount || 0} members · Community chat</small></div></div>
                  {joinedCommunities.includes(selectedCommunity.key)
                    ? <button className="chat-info" aria-label="Community options" onClick={() => selectedCommunity.isAdmin ? loadCommunityAdmin(selectedCommunity) : setAdminOpen(true)}><FiMoreVertical /></button>
                    : <button className="join-chat-button" onClick={() => joinCommunity(selectedCommunity)}>Join community</button>}
                </header>
                {adminOpen && (
                  <div className="community-admin-panel">
                    <div className="admin-panel-heading"><strong>{selectedCommunity.isAdmin ? 'Community admin' : 'Community options'}</strong><button onClick={() => setAdminOpen(false)} aria-label="Close options"><FiX /></button></div>
                    {selectedCommunity.isAdmin ? communityMembers.map((member) => (
                      <div className="admin-member" key={member.id}>
                        <span className="member-avatar">{member.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span>
                        <div><strong>{member.name}</strong><small>{member.isAdmin ? 'Community admin' : member.role}</small></div>
                        {!member.isAdmin && <button onClick={() => runAdminAction('promote', member.id)}>Make admin</button>}
                        {!member.isAdmin && <button className="remove-member" onClick={() => runAdminAction('remove', member.id)}><FiTrash2 /></button>}
                      </div>
                    )) : <button className="leave-community" onClick={async () => {
                      const token = localStorage.getItem('setu-token')
                      if (token?.startsWith('trial-')) {
                        const nextJoined = joinedCommunities.filter((key) => key !== selectedCommunity.key)
                        setJoinedCommunities(nextJoined)
                        localStorage.setItem('setu-trial-communities', JSON.stringify(nextJoined))
                        setAdminOpen(false)
                        return
                      }
                      await fetch(`${API_URL}/api/communities/${selectedCommunity.key}/leave`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
                      setJoinedCommunities((current) => current.filter((key) => key !== selectedCommunity.key))
                      setAdminOpen(false)
                    }}>Leave community</button>}
                  </div>
                )}
                {chatError && <div className="chat-error"><FiAlertCircle /><span>{chatError}</span><button onClick={() => setChatError('')} aria-label="Dismiss"><FiX /></button></div>}
                <div className="chat-messages" aria-live="polite">
                  {(chatMessages[selectedCommunity.key] || []).map((message) => (
                    <article
                      className={`chat-message ${message.mine ? 'chat-message--mine' : ''}`}
                      key={message.id}
                      onContextMenu={(event) => {
                        if (!message.mine && !selectedCommunity.isAdmin) return
                        event.preventDefault()
                        setMessageMenu({ id: message.id, x: event.clientX, y: event.clientY })
                      }}
                    >
                      <div className="message-avatar">{message.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div>
                      <div className="message-body">
                        <div><strong>{message.name}</strong><time>{message.time}</time></div>
                        {message.text && <p>{message.text}</p>}
                        {message.attachment && (
                          <div className="chat-attachment">
                          {message.attachment.kind === 'audio'
                            ? <audio controls src={message.attachment.url}>Your browser does not support audio playback.</audio>
                            : message.attachment.mimeType?.startsWith('image/')
                              ? <a href={message.attachment.url} target="_blank" rel="noreferrer"><img src={message.attachment.url} alt={message.attachment.name} /></a>
                              : <a href={message.attachment.url} target="_blank" rel="noreferrer"><FiPaperclip /> {message.attachment.name}</a>}
                          </div>
                        )}
                      </div>
                      {(message.mine || selectedCommunity.isAdmin) && (
                        <button
                          className="delete-message"
                          onClick={(event) => setMessageMenu({ id: message.id, x: event.clientX, y: event.clientY })}
                          aria-label="Message options"
                        ><FiMoreVertical /></button>
                      )}
                    </article>
                  ))}
                </div>
                {messageMenu && (
                  <div className="message-delete-menu" style={{ left: messageMenu.x, top: messageMenu.y }}>
                    <button onClick={() => deleteCommunityMessage(messageMenu.id)}><FiTrash2 /> Delete message</button>
                  </div>
                )}
                <form className="chat-compose" onSubmit={sendChatMessage}>
                  {attachment && <div className="attachment-preview"><FiPaperclip /><span>{attachment.name}</span><button type="button" onClick={() => setAttachment(null)} aria-label="Remove attachment"><FiX /></button></div>}
                  <input
                    value={chatMessage}
                    onChange={(event) => setChatMessage(event.target.value)}
                    placeholder={user ? 'Write a message to the community…' : 'Sign in to join the conversation…'}
                    aria-label="Community message"
                  />
                  <label className="attachment-button" aria-label="Attach file"><FiPaperclip /><input type="file" accept="image/*,.pdf,.doc,.docx,.txt,audio/*" onChange={(event) => setAttachment(event.target.files?.[0] || null)} /></label>
                  <button type="button" className={recording ? 'record-button recording' : 'record-button'} onClick={recording ? stopRecording : startRecording} aria-label={recording ? 'Stop recording' : 'Record voice message'}><FiMic /></button>
                  <button type="submit" aria-label="Send message"><FiSend /></button>
                </form>
              </section>
            </div>
          )}
          {active === 'Resources' && <div className="resource-grid page-grid">{(liveResources.length ? liveResources : resources).map(r => <article className="resource-card" key={r.title}><div className="resource-icon">{r.icon || '◆'}</div><small>{r.category}</small><h3>{r.title}</h3><p>{r.description || r.text}</p>{r.sourceUrl || r.contactUrl ? <a className="join-wide resource-link" href={r.sourceUrl || r.contactUrl} target={String(r.sourceUrl || r.contactUrl).startsWith('tel:') ? undefined : '_blank'} rel="noreferrer">Open official resource</a> : null}</article>)}</div>}
          {active === 'Events' && <div className="event-list">{liveEvents.length ? liveEvents.map(event => {
            const date = new Date(event.startsAt)
            return <article key={event._id}><div className="date"><b>{date.getDate()}</b><span>{date.toLocaleString('en', { month: 'short' }).toUpperCase()}</span></div><div><small>{event.location}</small><h3>{event.title}</h3><p><FiClock /> {date.toLocaleString()}</p></div>{event.registrationUrl ? <a className="event-button" href={event.registrationUrl} target="_blank" rel="noreferrer">Reserve spot</a> : <button onClick={async () => {
              const token = localStorage.getItem('setu-token')
              await fetch(`${API_URL}/api/support/events/${event._id}/register`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
            }}>Reserve spot</button>}</article>
          }) : <p className="empty-state">No upcoming events have been published yet.</p>}</div>}
          {active === 'Admin' && adminData && <div className="admin-dashboard">
            <div className="metric-grid">{Object.entries(adminData.metrics).map(([key, value]) => <article key={key}><small>{key.replace(/([A-Z])/g, ' $1')}</small><strong>{value}</strong></article>)}</div>
            <div className="admin-table"><div className="admin-table-heading"><strong>User verification</strong></div>{adminData.users.map(member => <div className="admin-user-row" key={member._id}><div><strong>{member.name}</strong><small>{member.email} · {member.role}</small></div><span className={`status status-${member.verificationStatus}`}>{member.verificationStatus}</span><div><button onClick={() => updateUserStatus(member._id, 'approved')}>Approve</button><button onClick={() => updateUserStatus(member._id, 'rejected')}>Reject</button></div></div>)}</div>
          </div>}
        </main>
      )}

      <footer>
        <Brand compact />
        <p>SETU - PROJECT BY AURAVERSE WEB STUDIO (PIYUSH PATIL)<br />One network. Every stage of armed forces family life in India.</p>
        <div><a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy</a><a href={`${import.meta.env.BASE_URL}terms.html`}>Terms</a><a href="tel:112">Emergency</a></div>
      </footer>

      {authMode && <AuthModal mode={authMode} onClose={() => setAuthMode(null)} onSuccess={loginSuccess} />}
    </div>
  )
}

export default App
