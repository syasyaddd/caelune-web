'use client';

import { useEffect, useMemo, useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Compass,
  Heart,
  Images,
  LogOut,
  LockKeyhole,
  MapPin,
  Menu,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  User,
  X,
} from 'lucide-react';

type Memory = {
  id: string;
  title: string;
  description: string;
  memory_date: string;
  created_at: string;
  created_by?: string;
  image_url?: string;
  location_name?: string;
};

type Journal = {
  id: string;
  title: string;
  body: string;
  entry_date: string;
  created_at: string;
  author_id?: string;
};

type GalleryPhoto = {
  id: string;
  photo_url: string;
  caption?: string;
  created_at: string;
  uploaded_by?: string;
};

type TimeCapsule = {
  id: string;
  title: string;
  content: string;
  unlock_at: string;
  created_at: string;
  created_by?: string;
};

type Space = {
  id: string;
  name: string;
};

type Tab =
  | 'overview'
  | 'timeline'
  | 'gallery'
  | 'journal'
  | 'calendar'
  | 'map'
  | 'capsule'
  | 'us';

const navItems: { id: Tab; label: string; icon: typeof Heart }[] = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'timeline', label: 'Timeline', icon: Clock3 },
  { id: 'gallery', label: 'Gallery', icon: Images },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'map', label: 'Memory map', icon: MapPin },
  { id: 'capsule', label: 'Time capsule', icon: LockKeyhole },
  { id: 'us', label: 'Our space', icon: Heart },
];

export default function Home() {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<'landing' | 'auth' | 'app'>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState<Tab>('overview');

  const [space, setSpace] = useState<Space | null>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [journals, setJournals] = useState<Journal[]>([]);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [capsules, setCapsules] = useState<TimeCapsule[]>([]);
  const [memberMap, setMemberMap] = useState<Record<string, string>>({});

  const [spaceName, setSpaceName] = useState('Our little world');
  const [inviteCode, setInviteCode] = useState('');
  const [generatedInvite, setGeneratedInvite] = useState('');

  // State Memory
  const [showMemoryForm, setShowMemoryForm] = useState(false);
  const [memoryTitle, setMemoryTitle] = useState('');
  const [memoryDescription, setMemoryDescription] = useState('');
  const [memoryDate, setMemoryDate] = useState(new Date().toISOString().slice(0, 10));
  const [memoryLocation, setMemoryLocation] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [editMemoryTitle, setEditMemoryTitle] = useState('');
  const [editMemoryDescription, setEditMemoryDescription] = useState('');
  const [editMemoryDate, setEditMemoryDate] = useState('');
  const [editMemoryLocation, setEditMemoryLocation] = useState('');
  const [editMemoryFile, setEditMemoryFile] = useState<File | null>(null);

  // State Journal
  const [journalTitle, setJournalTitle] = useState('');
  const [journalBody, setJournalBody] = useState('');
  const [journalDate, setJournalDate] = useState(new Date().toISOString().slice(0, 10));

  const [editingJournal, setEditingJournal] = useState<Journal | null>(null);
  const [editJournalTitle, setEditJournalTitle] = useState('');
  const [editJournalBody, setEditJournalBody] = useState('');
  const [editJournalDate, setEditJournalDate] = useState('');

  // State Gallery
  const [showPhotoForm, setShowPhotoForm] = useState(false);
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [galleryCaption, setGalleryCaption] = useState('');
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // State Calendar
  const [calMonthDate, setCalMonthDate] = useState(new Date());
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);

  // State Time Capsule
  const [showCapsuleForm, setShowCapsuleForm] = useState(false);
  const [capsuleTitle, setCapsuleTitle] = useState('');
  const [capsuleContent, setCapsuleContent] = useState('');
  const [capsuleUnlockDate, setCapsuleUnlockDate] = useState(
    new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10)
  );

  const [mobileNav, setMobileNav] = useState(false);

  const supabase = useMemo(() => {
    try {
      return getSupabase();
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthReady(true);
      if (data.session?.user) setView('app');
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        setView('app');
      } else {
        setSpace(null);
        setView('landing');
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (user && supabase) loadSpace();
  }, [user, supabase]);

  async function loadSpace() {
    if (!supabase || !user) return;
    const { data: membership, error } = await supabase
      .from('couple_members')
      .select('space_id, couple_spaces(id,name)')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      setMessage(error.message);
      return;
    }
    const joined = (membership as any)?.couple_spaces;
    if (!joined) {
      setSpace(null);
      setMemories([]);
      setJournals([]);
      setPhotos([]);
      setCapsules([]);
      return;
    }
    setSpace({ id: joined.id, name: joined.name });

    await supabase
      .from('couple_members')
      .update({ user_email: user.email })
      .eq('user_id', user.id)
      .eq('space_id', joined.id);

    const { data: membersData } = await supabase
      .from('couple_members')
      .select('user_id, user_email')
      .eq('space_id', joined.id);

    const map: Record<string, string> = {};
    membersData?.forEach((m) => {
      if (m.user_id && m.user_email) {
        map[m.user_id] = m.user_email.split('@')[0];
      }
    });
    setMemberMap(map);

    const [m, j, p, c] = await Promise.all([
      supabase
        .from('memories')
        .select('id,title,description,memory_date,created_at,created_by,image_url,location_name')
        .eq('space_id', joined.id)
        .order('memory_date', { ascending: false }),
      supabase
        .from('journal_entries')
        .select('id,title,body,entry_date,created_at,author_id')
        .eq('space_id', joined.id)
        .order('entry_date', { ascending: false }),
      supabase
        .from('gallery_photos')
        .select('id,photo_url,caption,created_at,uploaded_by')
        .eq('space_id', joined.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('time_capsules')
        .select('id,title,content,unlock_at,created_at,created_by')
        .eq('space_id', joined.id)
        .order('unlock_at', { ascending: true }),
    ]);

    if (!m.error) setMemories(m.data ?? []);
    if (!j.error) setJournals(j.data ?? []);
    if (!p.error) setPhotos(p.data ?? []);
    if (!c.error) setCapsules(c.data ?? []);
  }

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setMessage('Isi konfigurasi Supabase di .env.local terlebih dahulu.');
      return;
    }
    setBusy(true);
    setMessage('');
    const result =
      authMode === 'signup'
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);

    if (result.error) setMessage(result.error.message);
    else if (authMode === 'signup' && !result.data.session)
      setMessage('Akun berhasil dibuat. Periksa email untuk konfirmasi, lalu masuk kembali.');
    else {
      setUser(result.data.user);
      setView('app');
    }
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setSpace(null);
    setView('landing');
  }

  async function createSpace() {
    if (!supabase) return;
    setBusy(true);
    setMessage('');
    const { error } = await supabase.rpc('create_couple_space', { p_name: spaceName });
    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setMessage('Ruang Caelune berhasil dibuat.');
      await loadSpace();
    }
  }

  async function joinSpace() {
    if (!supabase) return;
    setBusy(true);
    setMessage('');
    const { error } = await supabase.rpc('accept_couple_invite', {
      p_code: inviteCode.trim().toUpperCase(),
    });
    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setMessage('Berhasil bergabung ke ruang pasangan.');
      await loadSpace();
    }
  }

  async function makeInvite() {
    if (!supabase || !space) return;
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase.rpc('create_couple_invite', { p_space_id: space.id });
    setBusy(false);
    if (error) setMessage(error.message);
    else setGeneratedInvite(data?.[0]?.invite_code ?? '');
  }

  // Memory Functions
  async function addMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !space || !user) return;
    setBusy(true);
    setMessage('');

    let uploadedImageUrl = '';
    if (selectedFile) {
      const fileExt = selectedFile.name.split('.').pop();
      const filePath = `${space.id}/memories/${Date.now()}.${fileExt}`;
      const { error: uploadErr } = await supabase.storage
        .from('couple-media')
        .upload(filePath, selectedFile);
      if (uploadErr) {
        setMessage('Gagal mengunggah foto: ' + uploadErr.message);
        setBusy(false);
        return;
      }
      const { data: urlData } = supabase.storage.from('couple-media').getPublicUrl(filePath);
      uploadedImageUrl = urlData.publicUrl;
    }

    const { error } = await supabase.from('memories').insert({
      space_id: space.id,
      created_by: user.id,
      title: memoryTitle,
      description: memoryDescription,
      memory_date: memoryDate,
      location_name: memoryLocation || null,
      image_url: uploadedImageUrl || null,
    });

    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setMemoryTitle('');
      setMemoryDescription('');
      setMemoryLocation('');
      setSelectedFile(null);
      setShowMemoryForm(false);
      await loadSpace();
    }
  }

  function startEditMemory(m: Memory) {
    setEditingMemory(m);
    setEditMemoryTitle(m.title);
    setEditMemoryDescription(m.description || '');
    setEditMemoryDate(m.memory_date);
    setEditMemoryLocation(m.location_name || '');
    setEditMemoryFile(null);
  }

  async function saveEditMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !space || !editingMemory) return;
    setBusy(true);
    setMessage('');

    let imageUrl = editingMemory.image_url || '';
    if (editMemoryFile) {
      const fileExt = editMemoryFile.name.split('.').pop();
      const filePath = `${space.id}/memories/${Date.now()}.${fileExt}`;
      const { error: uploadErr } = await supabase.storage
        .from('couple-media')
        .upload(filePath, editMemoryFile);
      if (uploadErr) {
        setMessage('Gagal mengunggah foto baru: ' + uploadErr.message);
        setBusy(false);
        return;
      }
      const { data: urlData } = supabase.storage.from('couple-media').getPublicUrl(filePath);
      imageUrl = urlData.publicUrl;
    }

    const { error } = await supabase
      .from('memories')
      .update({
        title: editMemoryTitle,
        description: editMemoryDescription,
        memory_date: editMemoryDate,
        location_name: editMemoryLocation || null,
        image_url: imageUrl || null,
      })
      .eq('id', editingMemory.id);

    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setEditingMemory(null);
      await loadSpace();
    }
  }

  // Journal Functions
  async function addJournal(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !space || !user) return;
    setBusy(true);
    const { error } = await supabase.from('journal_entries').insert({
      space_id: space.id,
      author_id: user.id,
      title: journalTitle,
      body: journalBody,
      entry_date: journalDate,
    });
    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setJournalTitle('');
      setJournalBody('');
      await loadSpace();
    }
  }

  function startEditJournal(j: Journal) {
    setEditingJournal(j);
    setEditJournalTitle(j.title || '');
    setEditJournalBody(j.body);
    setEditJournalDate(j.entry_date);
  }

  async function saveEditJournal(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !editingJournal) return;
    setBusy(true);
    setMessage('');
    const { error } = await supabase
      .from('journal_entries')
      .update({
        title: editJournalTitle,
        body: editJournalBody,
        entry_date: editJournalDate,
      })
      .eq('id', editingJournal.id);

    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setEditingJournal(null);
      await loadSpace();
    }
  }

  // Gallery Functions
  async function addGalleryPhoto(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !space || !user || !galleryFile) return;
    setBusy(true);
    setMessage('');
    const fileExt = galleryFile.name.split('.').pop();
    const filePath = `${space.id}/gallery/${Date.now()}.${fileExt}`;
    const { error: uploadErr } = await supabase.storage
      .from('couple-media')
      .upload(filePath, galleryFile);

    if (uploadErr) {
      setMessage('Gagal mengunggah foto galeri: ' + uploadErr.message);
      setBusy(false);
      return;
    }

    const { data: urlData } = supabase.storage.from('couple-media').getPublicUrl(filePath);
    const { error } = await supabase.from('gallery_photos').insert({
      space_id: space.id,
      uploaded_by: user.id,
      photo_url: urlData.publicUrl,
      caption: galleryCaption || null,
    });
    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setGalleryFile(null);
      setGalleryCaption('');
      setShowPhotoForm(false);
      await loadSpace();
    }
  }

  async function deleteGalleryPhoto(id: string) {
    if (!supabase || !confirm('Hapus foto ini dari galeri?')) return;
    setBusy(true);
    const { error } = await supabase.from('gallery_photos').delete().eq('id', id);
    setBusy(false);
    if (error) setMessage(error.message);
    else await loadSpace();
  }

  // Time Capsule Functions
  async function addTimeCapsule(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !space || !user) return;
    setBusy(true);
    setMessage('');

    const unlockIso = new Date(`${capsuleUnlockDate}T00:00:00`).toISOString();

    const { error } = await supabase.from('time_capsules').insert({
      space_id: space.id,
      created_by: user.id,
      title: capsuleTitle,
      content: capsuleContent,
      body: capsuleContent,
      unlock_at: unlockIso,
    });

    setBusy(false);
    if (error) {
      setMessage(error.message);
    } else {
      setCapsuleTitle('');
      setCapsuleContent('');
      setShowCapsuleForm(false);
      await loadSpace();
    }
  }

  // Calendar Logic
  const calendarData = useMemo(() => {
    const year = calMonthDate.getFullYear();
    const month = calMonthDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const daysArray: (string | null)[] = [];
    for (let i = 0; i < firstDayIndex; i++) daysArray.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const monthStr = String(month + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      daysArray.push(`${year}-${monthStr}-${dayStr}`);
    }
    return daysArray;
  }, [calMonthDate]);

  const selectedDayMemories = useMemo(() => {
    if (!selectedCalDate) return [];
    return memories.filter((m) => m.memory_date === selectedCalDate);
  }, [selectedCalDate, memories]);

  const locationMemories = useMemo(() => {
    return memories.filter((m) => m.location_name && m.location_name.trim().length > 0);
  }, [memories]);

  if (!authReady) {
    return (
      <div className="loading-screen">
        <div className="brand-mark">c.</div>
        <span>Preparing your little world...</span>
      </div>
    );
  }

  if (view === 'auth') {
    return (
      <main className="auth-page">
        <button
          type="button"
          className="back-link"
          onClick={() => {
            setView('landing');
            setMessage('');
          }}
        >
          ← Back to home
        </button>
        <div className="auth-card">
          <div className="brand-mark">c.</div>
          <p className="eyebrow">A PLACE FOR US</p>
          <h1>{authMode === 'login' ? 'Welcome back.' : 'Begin your story.'}</h1>
          <p className="muted">
            {authMode === 'login'
              ? 'Your shared memories are waiting.'
              : 'Create your private space for two.'}
          </p>
          <form onSubmit={submitAuth} className="stack-form">
            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                minLength={6}
                required
              />
            </label>
            <button className="button button-dark full" disabled={busy}>
              {busy ? 'Please wait...' : authMode === 'login' ? 'Sign in' : 'Create account'}{' '}
              <ArrowRight size={16} />
            </button>
          </form>
          {message && <p className="notice">{message}</p>}
          <p className="switch-auth">
            {authMode === 'login' ? 'New to Caelune?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'signup' : 'login');
                setMessage('');
              }}
            >
              {authMode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
          <p className="tiny-note">
            <LockKeyhole size={13} /> Your memories stay private to your couple space.
          </p>
        </div>
      </main>
    );
  }

  if (view === 'app' && user) {
    return (
      <div className="app-shell">
        <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
          <div className="side-brand">
            <span className="brand-mark small">c.</span>
            <span>caelune</span>
            <button type="button" className="mobile-close" onClick={() => setMobileNav(false)}>
              <X size={18} />
            </button>
          </div>
          <div className="side-label">YOUR SPACE</div>
          <nav>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${tab === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setTab(item.id);
                    setMobileNav(false);
                  }}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="sidebar-bottom">
            <div className="profile-chip">
              <div className="avatar">{user.email?.[0]?.toUpperCase() ?? 'Y'}</div>
              <div className="profile-copy">
                <strong>{user.email?.split('@')[0]}</strong>
                <span>Personal account</span>
              </div>
              <button type="button" title="Sign out" onClick={signOut}>
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </aside>

        <main className="app-main">
          <header className="topbar">
            <button type="button" className="mobile-menu" onClick={() => setMobileNav(true)}>
              <Menu />
            </button>
            <div className="crumb">
              Caelune <span>/</span> {navItems.find((n) => n.id === tab)?.label}
            </div>
            <div className="topbar-right">
              <span className="status-dot" /> Private space{' '}
              <div className="avatar tiny">{user.email?.[0]?.toUpperCase()}</div>
            </div>
          </header>

          <div className="content-wrap">
            {!space ? (
              <section className="setup-card">
                <div className="setup-icon">
                  <Heart size={22} />
                </div>
                <p className="eyebrow">YOUR SHARED SPACE</p>
                <h1>A little world, just for two.</h1>
                <p className="muted">
                  Create a new space or join your partner's space with an invite code.
                </p>
                <div className="setup-grid">
                  <div className="setup-option">
                    <h3>Create a space</h3>
                    <p>Start a new home for your memories.</p>
                    <input
                      value={spaceName}
                      onChange={(e) => setSpaceName(e.target.value)}
                      placeholder="Our little world"
                    />
                    <button
                      type="button"
                      className="button button-dark full"
                      onClick={createSpace}
                      disabled={busy}
                    >
                      Create space <ArrowRight size={16} />
                    </button>
                  </div>
                  <div className="setup-option">
                    <h3>Join your partner</h3>
                    <p>Enter the one-time invite code they shared.</p>
                    <input
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="e.g. A1B2C3D4E5"
                      maxLength={10}
                    />
                    <button
                      type="button"
                      className="button button-light full"
                      onClick={joinSpace}
                      disabled={busy || inviteCode.trim().length < 6}
                    >
                      Join space <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
                {message && <p className="notice">{message}</p>}
              </section>
            ) : (
              <div key={tab} className="tab-content-anim">
                <section className="welcome-row">
                  <div>
                    <p className="eyebrow">A QUIET PLACE FOR YOUR MEMORIES</p>
                    <h1>
                      {tab === 'overview'
                        ? 'Your story, together.'
                        : navItems.find((n) => n.id === tab)?.label}
                    </h1>
                    <p className="muted">
                      {space.name} <span className="bullet">·</span> Only the two of you
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button button-dark"
                    onClick={() => {
                      setTab('timeline');
                      setShowMemoryForm(true);
                    }}
                  >
                    <Plus size={17} /> Add a memory
                  </button>
                </section>

                {message && (
                  <div className="notice inline-notice">
                    {message}
                    <button type="button" onClick={() => setMessage('')}>
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Overview Tab */}
                {tab === 'overview' && (
                  <>
                    <div className="stat-grid">
                      <div className="stat-card">
                        <span>Total memories</span>
                        <strong>{memories.length.toString().padStart(2, '0')}</strong>
                        <small>Moments worth keeping</small>
                      </div>
                      <div className="stat-card">
                        <span>Journal entries</span>
                        <strong>{journals.length.toString().padStart(2, '0')}</strong>
                        <small>Words from your days</small>
                      </div>
                      <div className="stat-card">
                        <span>Your space</span>
                        <strong className="stat-word">Private</strong>
                        <small>Shared between two people</small>
                      </div>
                    </div>

                    <div className="section-heading">
                      <div>
                        <p className="eyebrow">RECENT MOMENTS</p>
                        <h2>Recently remembered</h2>
                      </div>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setTab('timeline')}
                      >
                        View timeline <ArrowRight size={15} />
                      </button>
                    </div>

                    <div className="memory-grid">
                      {memories.slice(0, 3).map((m) => (
                        <MemoryCard
                          key={m.id}
                          memory={m}
                          currentUserId={user.id}
                          memberMap={memberMap}
                          onEdit={() => startEditMemory(m)}
                        />
                      ))}
                      {memories.length === 0 && (
                        <div className="empty-card">
                          <div className="empty-icon">
                            <Camera size={21} />
                          </div>
                          <h3>Your first memory starts here.</h3>
                          <p>Add a moment, a little detail, or a day you want to keep close.</p>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => {
                              setTab('timeline');
                              setShowMemoryForm(true);
                            }}
                          >
                            Add your first memory <ArrowRight size={15} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="lower-grid">
                      <div className="panel">
                        <div className="section-heading">
                          <div>
                            <p className="eyebrow">FROM THE JOURNAL</p>
                            <h2>Little notes</h2>
                          </div>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => setTab('journal')}
                          >
                            Open journal <ArrowRight size={15} />
                          </button>
                        </div>
                        {journals.slice(0, 2).map((j) => {
                          const isMe = j.author_id === user.id;
                          const authorUsername =
                            memberMap[j.author_id || ''] ||
                            (isMe ? user.email?.split('@')[0] : 'pasangan');
                          return (
                            <div className="journal-preview" key={j.id}>
                              <div className="preview-meta">
                                <span>{formatDate(j.entry_date)}</span>
                                <span
                                  className={`author-badge ${
                                    isMe ? 'author-me' : 'author-partner'
                                  }`}
                                >
                                  <User size={11} /> @{authorUsername} {isMe ? '(Kamu)' : ''}
                                </span>
                                <button
                                  type="button"
                                  className="icon-edit-btn"
                                  title="Edit note"
                                  onClick={() => startEditJournal(j)}
                                >
                                  <Pencil size={12} />
                                </button>
                              </div>
                              <h3>{j.title || 'A little note'}</h3>
                              <p>{j.body}</p>
                            </div>
                          );
                        })}
                        {journals.length === 0 && (
                          <p className="muted">
                            No journal entries yet. Start with a thought from today.
                          </p>
                        )}
                      </div>

                      <div className="quote-panel">
                        <Sparkles size={18} />
                        <p>“The little things are the big things.”</p>
                        <span>— A reminder to keep noticing</span>
                      </div>
                    </div>
                  </>
                )}

                {/* Timeline Tab */}
                {tab === 'timeline' && (
                  <>
                    <div className="section-heading">
                      <div>
                        <p className="eyebrow">EVERY MOMENT HAS A PLACE</p>
                        <h2>Your timeline</h2>
                      </div>
                      <button
                        type="button"
                        className="button button-dark"
                        onClick={() => {
                          setEditingMemory(null);
                          setShowMemoryForm(!showMemoryForm);
                        }}
                      >
                        <Plus size={16} /> Add memory
                      </button>
                    </div>

                    {editingMemory && (
                      <form className="editor-card edit-mode" onSubmit={saveEditMemory}>
                        <h3>Edit Memory</h3>
                        <div className="form-grid">
                          <label>
                            Title
                            <input
                              value={editMemoryTitle}
                              onChange={(e) => setEditMemoryTitle(e.target.value)}
                              required
                              maxLength={120}
                            />
                          </label>
                          <label>
                            Date
                            <input
                              type="date"
                              value={editMemoryDate}
                              onChange={(e) => setEditMemoryDate(e.target.value)}
                              required
                            />
                          </label>
                        </div>
                        <label>
                          Location (optional)
                          <input
                            value={editMemoryLocation}
                            onChange={(e) => setEditMemoryLocation(e.target.value)}
                            placeholder="e.g. Alun-Alun Malang, Kafe Sisi Lain..."
                            maxLength={100}
                          />
                        </label>
                        <label>
                          What happened?
                          <textarea
                            value={editMemoryDescription}
                            onChange={(e) => setEditMemoryDescription(e.target.value)}
                            rows={3}
                          />
                        </label>
                        <label>
                          Change photo (optional)
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => setEditMemoryFile(e.target.files?.[0] || null)}
                            className="file-input"
                          />
                        </label>
                        <div className="form-actions">
                          <button
                            type="button"
                            className="button button-light"
                            onClick={() => setEditingMemory(null)}
                          >
                            Cancel
                          </button>
                          <button className="button button-dark" disabled={busy}>
                            {busy ? 'Saving...' : 'Update memory'} <Check size={15} />
                          </button>
                        </div>
                      </form>
                    )}

                    {showMemoryForm && !editingMemory && (
                      <form className="editor-card" onSubmit={addMemory}>
                        <div className="form-grid">
                          <label>
                            Title
                            <input
                              value={memoryTitle}
                              onChange={(e) => setMemoryTitle(e.target.value)}
                              required
                              maxLength={120}
                              placeholder="A day to remember"
                            />
                          </label>
                          <label>
                            Date
                            <input
                              type="date"
                              value={memoryDate}
                              onChange={(e) => setMemoryDate(e.target.value)}
                              required
                            />
                          </label>
                        </div>
                        <label>
                          Location (optional)
                          <input
                            value={memoryLocation}
                            onChange={(e) => setMemoryLocation(e.target.value)}
                            placeholder="e.g. Alun-Alun Malang, Kafe Sisi Lain..."
                            maxLength={100}
                          />
                        </label>
                        <label>
                          What happened?
                          <textarea
                            value={memoryDescription}
                            onChange={(e) => setMemoryDescription(e.target.value)}
                            placeholder="Write a little about this moment..."
                            rows={3}
                          />
                        </label>
                        <label>
                          Photo (optional)
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            className="file-input"
                          />
                        </label>
                        <div className="form-actions">
                          <button
                            type="button"
                            className="button button-light"
                            onClick={() => setShowMemoryForm(false)}
                          >
                            Cancel
                          </button>
                          <button className="button button-dark" disabled={busy}>
                            {busy ? 'Uploading...' : 'Save memory'} <Check size={15} />
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="timeline-vertical-wrap">
                      {memories.map((m) => (
                        <MemoryCard
                          key={m.id}
                          memory={m}
                          currentUserId={user.id}
                          memberMap={memberMap}
                          wide
                          onEdit={() => startEditMemory(m)}
                        />
                      ))}
                      {memories.length === 0 && !showMemoryForm && !editingMemory && (
                        <EmptyState
                          title="Your timeline is waiting."
                          text="The moments you save will appear here, in the order they happened."
                          action="Add the first memory"
                          onAction={() => setShowMemoryForm(true)}
                        />
                      )}
                    </div>
                  </>
                )}

                {/* Gallery Tab */}
                {tab === 'gallery' && (
                  <>
                    <div className="section-heading">
                      <div>
                        <p className="eyebrow">A HOME FOR YOUR PHOTOGRAPHS</p>
                        <h2>Shared gallery</h2>
                      </div>
                      <button
                        type="button"
                        className="button button-dark"
                        onClick={() => setShowPhotoForm(!showPhotoForm)}
                      >
                        <Plus size={16} /> Upload photo
                      </button>
                    </div>

                    {showPhotoForm && (
                      <form className="editor-card" onSubmit={addGalleryPhoto}>
                        <h3>Add Photo to Gallery</h3>
                        <label>
                          Select image
                          <input
                            type="file"
                            accept="image/*"
                            required
                            onChange={(e) => setGalleryFile(e.target.files?.[0] || null)}
                            className="file-input"
                          />
                        </label>
                        <label>
                          Caption (optional)
                          <input
                            value={galleryCaption}
                            onChange={(e) => setGalleryCaption(e.target.value)}
                            placeholder="A little note about this photo..."
                            maxLength={150}
                          />
                        </label>
                        <div className="form-actions">
                          <button
                            type="button"
                            className="button button-light"
                            onClick={() => setShowPhotoForm(false)}
                          >
                            Cancel
                          </button>
                          <button className="button button-dark" disabled={busy || !galleryFile}>
                            {busy ? 'Uploading...' : 'Upload photo'} <Upload size={15} />
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="gallery-grid">
                      {photos.map((p) => {
                        const isMe = p.uploaded_by === user.id;
                        const authorUsername =
                          memberMap[p.uploaded_by || ''] ||
                          (isMe ? user.email?.split('@')[0] : 'pasangan');
                        return (
                          <div className="gallery-card" key={p.id}>
                            <div
                              className="gallery-img-wrap"
                              onClick={() => setPreviewPhotoUrl(p.photo_url)}
                            >
                              <img
                                src={p.photo_url}
                                alt={p.caption || 'Gallery photo'}
                                className="gallery-img"
                                loading="lazy"
                                decoding="async"
                              />
                            </div>
                            <div className="gallery-card-body">
                              <div className="preview-meta">
                                <span
                                  className={`author-badge ${
                                    isMe ? 'author-me' : 'author-partner'
                                  }`}
                                >
                                  <User size={11} /> @{authorUsername}
                                </span>
                                <button
                                  type="button"
                                  className="icon-delete-btn"
                                  title="Delete photo"
                                  onClick={() => deleteGalleryPhoto(p.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                              {p.caption && <p className="gallery-caption">{p.caption}</p>}
                            </div>
                          </div>
                        );
                      })}
                      {photos.length === 0 && !showPhotoForm && (
                        <EmptyState
                          title="Your gallery is empty."
                          text="Keep photos of everyday moments and special days in one shared place."
                          action="Upload a photo"
                          onAction={() => setShowPhotoForm(true)}
                        />
                      )}
                    </div>

                    {previewPhotoUrl && (
                      <div className="lightbox-backdrop" onClick={() => setPreviewPhotoUrl(null)}>
                        <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="lightbox-close"
                            onClick={() => setPreviewPhotoUrl(null)}
                          >
                            <X size={20} />
                          </button>
                          <img
                            src={previewPhotoUrl}
                            alt="Preview"
                            className="lightbox-img"
                            decoding="async"
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Journal Tab */}
                {tab === 'journal' && (
                  <>
                    <div className="section-heading">
                      <div>
                        <p className="eyebrow">THOUGHTS, IN YOUR OWN WORDS</p>
                        <h2>Shared journal</h2>
                      </div>
                    </div>

                    {editingJournal ? (
                      <form className="editor-card edit-mode" onSubmit={saveEditJournal}>
                        <h3>Edit Note</h3>
                        <div className="form-grid">
                          <label>
                            Title
                            <input
                              value={editJournalTitle}
                              onChange={(e) => setEditJournalTitle(e.target.value)}
                              maxLength={120}
                            />
                          </label>
                          <label>
                            Date
                            <input
                              type="date"
                              value={editJournalDate}
                              onChange={(e) => setEditJournalDate(e.target.value)}
                              required
                            />
                          </label>
                        </div>
                        <label>
                          Note
                          <textarea
                            value={editJournalBody}
                            onChange={(e) => setEditJournalBody(e.target.value)}
                            rows={4}
                            required
                            maxLength={20000}
                          />
                        </label>
                        <div className="form-actions">
                          <button
                            type="button"
                            className="button button-light"
                            onClick={() => setEditingJournal(null)}
                          >
                            Cancel
                          </button>
                          <button className="button button-dark" disabled={busy}>
                            {busy ? 'Saving...' : 'Update note'} <Check size={15} />
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form className="editor-card" onSubmit={addJournal}>
                        <div className="form-grid">
                          <label>
                            Title
                            <input
                              value={journalTitle}
                              onChange={(e) => setJournalTitle(e.target.value)}
                              placeholder="A note for today"
                              maxLength={120}
                            />
                          </label>
                          <label>
                            Date
                            <input
                              type="date"
                              value={journalDate}
                              onChange={(e) => setJournalDate(e.target.value)}
                              required
                            />
                          </label>
                        </div>
                        <label>
                          Note
                          <textarea
                            value={journalBody}
                            onChange={(e) => setJournalBody(e.target.value)}
                            placeholder="Write your note here..."
                            rows={4}
                            required
                            maxLength={20000}
                          />
                        </label>
                        <div className="form-actions">
                          <button className="button button-dark" disabled={busy}>
                            Save note <Check size={15} />
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="journal-list">
                      {journals.map((j) => {
                        const isMe = j.author_id === user.id;
                        const authorUsername =
                          memberMap[j.author_id || ''] ||
                          (isMe ? user.email?.split('@')[0] : 'pasangan');
                        return (
                          <article className="journal-entry" key={j.id}>
                            <div className="entry-header">
                              <span className="date-label">{formatDate(j.entry_date)}</span>
                              <span
                                className={`author-badge ${
                                  isMe ? 'author-me' : 'author-partner'
                                }`}
                              >
                                <User size={12} /> @{authorUsername} {isMe ? '(Kamu)' : ''}
                              </span>
                              <button
                                type="button"
                                className="icon-edit-btn"
                                title="Edit note"
                                onClick={() => startEditJournal(j)}
                              >
                                <Pencil size={13} /> Edit
                              </button>
                            </div>
                            <h3>{j.title || 'A little note'}</h3>
                            <p>{j.body}</p>
                          </article>
                        );
                      })}
                      {journals.length === 0 && (
                        <EmptyState
                          title="A page waiting to be filled."
                          text="Write down the small things you never want to forget."
                        />
                      )}
                    </div>
                  </>
                )}

                {/* Calendar Tab */}
                {tab === 'calendar' && (
                  <>
                    <div className="section-heading">
                      <div>
                        <p className="eyebrow">MEMORIES BY DATE</p>
                        <h2>Memory Calendar</h2>
                      </div>
                    </div>
                    <div className="calendar-wrapper">
                      <div className="calendar-header">
                        <button
                          type="button"
                          className="icon-nav-btn"
                          onClick={() =>
                            setCalMonthDate(
                              new Date(calMonthDate.getFullYear(), calMonthDate.getMonth() - 1, 1)
                            )
                          }
                        >
                          <ChevronLeft size={18} />
                        </button>
                        <h3>
                          {calMonthDate.toLocaleDateString('en-US', {
                            month: 'long',
                            year: 'numeric',
                          })}
                        </h3>
                        <button
                          type="button"
                          className="icon-nav-btn"
                          onClick={() =>
                            setCalMonthDate(
                              new Date(calMonthDate.getFullYear(), calMonthDate.getMonth() + 1, 1)
                            )
                          }
                        >
                          <ChevronRight size={18} />
                        </button>
                      </div>
                      <div className="calendar-weekdays">
                        <span>Sun</span>
                        <span>Mon</span>
                        <span>Tue</span>
                        <span>Wed</span>
                        <span>Thu</span>
                        <span>Fri</span>
                        <span>Sat</span>
                      </div>
                      <div className="calendar-grid">
                        {calendarData.map((dateStr, idx) => {
                          if (!dateStr)
                            return <div key={`empty-${idx}`} className="calendar-cell empty" />;
                          const dayNum = dateStr.split('-')[2];
                          const hasMemories = memories.some((m) => m.memory_date === dateStr);
                          const isSelected = selectedCalDate === dateStr;
                          return (
                            <button
                              type="button"
                              key={dateStr}
                              className={`calendar-cell ${hasMemories ? 'has-memory' : ''} ${
                                isSelected ? 'selected' : ''
                              }`}
                              onClick={() => setSelectedCalDate(isSelected ? null : dateStr)}
                            >
                              <span className="day-number">{parseInt(dayNum, 10)}</span>
                              {hasMemories && <span className="memory-dot" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedCalDate && (
                      <div className="calendar-details-panel">
                        <div className="section-heading">
                          <div>
                            <p className="eyebrow">MEMORIES ON THIS DAY</p>
                            <h3>{formatDate(selectedCalDate)}</h3>
                          </div>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => setSelectedCalDate(null)}
                          >
                            Close
                          </button>
                        </div>
                        {selectedDayMemories.length > 0 ? (
                          <div className="memory-grid">
                            {selectedDayMemories.map((m) => (
                              <MemoryCard
                                key={m.id}
                                memory={m}
                                currentUserId={user.id}
                                memberMap={memberMap}
                                onEdit={() => startEditMemory(m)}
                              />
                            ))}
                          </div>
                        ) : (
                          <p className="muted">No memories saved on this specific date.</p>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Memory Map Tab */}
                {tab === 'map' && (
                  <>
                    <div className="section-heading">
                      <div>
                        <p className="eyebrow">PLACES THAT BECAME PART OF YOUR STORY</p>
                        <h2>Memory Map</h2>
                      </div>
                    </div>
                    <div className="map-list">
                      {locationMemories.map((m) => {
                        const isMe = m.created_by === user.id;
                        const authorUsername =
                          memberMap[m.created_by || ''] || (isMe ? 'Kamu' : 'Pasanganmu');
                        return (
                          <div className="map-card" key={m.id}>
                            <div className="map-card-header">
                              <span className="location-chip">
                                <MapPin size={13} /> {m.location_name}
                              </span>
                              <span className="date-label">{formatDate(m.memory_date)}</span>
                            </div>
                            <h3>{m.title}</h3>
                            {m.description && <p>{m.description}</p>}
                            <div className="map-card-footer">
                              <span
                                className={`author-badge ${isMe ? 'author-me' : 'author-partner'}`}
                              >
                                <User size={11} /> @{authorUsername} {isMe ? '(Kamu)' : ''}
                              </span>
                              {m.image_url && (
                                <span className="photo-tag">
                                  <Camera size={12} /> Has photo
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {locationMemories.length === 0 && (
                        <EmptyState
                          title="No locations added yet."
                          text="Add location names (e.g. Kafe, Taman, Pantai) when creating or editing a memory in your Timeline."
                          action="Go to Timeline"
                          onAction={() => setTab('timeline')}
                        />
                      )}
                    </div>
                  </>
                )}

                {/* Time Capsule Tab */}
                {tab === 'capsule' && (
                  <>
                    <div className="section-heading">
                      <div>
                        <p className="eyebrow">MESSAGES FOR ANOTHER DAY</p>
                        <h2>Time Capsule</h2>
                      </div>
                      <button
                        type="button"
                        className="button button-dark"
                        onClick={() => setShowCapsuleForm(!showCapsuleForm)}
                      >
                        <Plus size={16} /> Create capsule
                      </button>
                    </div>

                    {showCapsuleForm && (
                      <form className="editor-card" onSubmit={addTimeCapsule}>
                        <h3>Create a Time Capsule</h3>
                        <div className="form-grid">
                          <label>
                            Title / Topic
                            <input
                              value={capsuleTitle}
                              onChange={(e) => setCapsuleTitle(e.target.value)}
                              required
                              maxLength={120}
                              placeholder="Open on our anniversary..."
                            />
                          </label>
                          <label>
                            Unlock date
                            <input
                              type="date"
                              value={capsuleUnlockDate}
                              onChange={(e) => setCapsuleUnlockDate(e.target.value)}
                              required
                              min={new Date().toISOString().slice(0, 10)}
                            />
                          </label>
                        </div>
                        <label>
                          Secret message / note
                          <textarea
                            value={capsuleContent}
                            onChange={(e) => setCapsuleContent(e.target.value)}
                            placeholder="Write something special for the future..."
                            rows={4}
                            required
                            maxLength={10000}
                          />
                        </label>
                        <div className="form-actions">
                          <button
                            type="button"
                            className="button button-light"
                            onClick={() => setShowCapsuleForm(false)}
                          >
                            Cancel
                          </button>
                          <button className="button button-dark" disabled={busy}>
                            Lock capsule <LockKeyhole size={15} />
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="capsule-grid">
                      {capsules.map((c) => {
                        const isLocked = new Date(c.unlock_at) > new Date();
                        const isMe = c.created_by === user.id;
                        const authorUsername =
                          memberMap[c.created_by || ''] || (isMe ? 'Kamu' : 'Pasanganmu');
                        return (
                          <div
                            className={`capsule-card ${isLocked ? 'locked' : 'unlocked'}`}
                            key={c.id}
                          >
                            <div className="capsule-header">
                              <span className="capsule-badge">
                                {isLocked ? (
                                  <>
                                    <LockKeyhole size={13} /> Locked
                                  </>
                                ) : (
                                  <>
                                    <Unlock size={13} /> Unlocked
                                  </>
                                )}
                              </span>
                              <span className="date-label">
                                Unlocks: {formatDate(c.unlock_at.slice(0, 10))}
                              </span>
                            </div>
                            <h3>{c.title}</h3>
                            {isLocked ? (
                              <div className="capsule-locked-body">
                                <p>
                                  This message is sealed. Come back on{' '}
                                  <strong>{formatDate(c.unlock_at.slice(0, 10))}</strong> to read
                                  what was written.
                                </p>
                              </div>
                            ) : (
                              <div className="capsule-unlocked-body">
                                <p>{c.content}</p>
                              </div>
                            )}
                            <div className="capsule-footer">
                              <span
                                className={`author-badge ${isMe ? 'author-me' : 'author-partner'}`}
                              >
                                <User size={11} /> Written by @{authorUsername}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                      {capsules.length === 0 && !showCapsuleForm && (
                        <EmptyState
                          title="No time capsules created yet."
                          text="Write a note today and choose a future date when it can be unlocked and read together."
                          action="Create first capsule"
                          onAction={() => setShowCapsuleForm(true)}
                        />
                      )}
                    </div>
                  </>
                )}

                {/* Our Space Tab */}
                {tab === 'us' && (
                  <div className="space-panel">
                    <div className="setup-icon">
                      <Heart size={22} />
                    </div>
                    <p className="eyebrow">MADE FOR TWO</p>
                    <h2>{space.name}</h2>
                    <p className="muted">Your private shared space.</p>

                    <div className="invite-box">
                      <div>
                        <span className="eyebrow">PARTNER INVITATION</span>
                        <p>Create a one-time code that expires in 48 hours.</p>
                      </div>
                      <button
                        type="button"
                        className="button button-dark"
                        onClick={makeInvite}
                        disabled={busy}
                      >
                        <Plus size={15} /> Generate invite
                      </button>
                    </div>

                    {generatedInvite && (
                      <div className="code-box">
                        <span>{generatedInvite}</span>
                        <button
                          type="button"
                          className="button button-light"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(generatedInvite);
                              setMessage('Kode berhasil disalin ke clipboard!');
                            } catch {
                              setMessage('Gagal menyalin otomatis. Silakan salin manual.');
                            }
                          }}
                        >
                          Copy code
                        </button>
                        <small>Share this code with your partner. It can only be used once.</small>
                      </div>
                    )}

                    <p className="tiny-note">
                      <LockKeyhole size={13} /> Access is restricted by Supabase Row Level
                      Security. Only members of this space can read its content.
                    </p>
                  </div>
                )}
              </div>
            )}

            <footer className="app-footer">
              Made for the moments that matter. <span>caelune © {new Date().getFullYear()}</span>
            </footer>
          </div>
        </main>
      </div>
    );
  }

  // Default Return: Landing Page
  return (
    <main className="landing">
      <nav className="landing-nav">
        <a className="wordmark" href="#top">
          <span className="brand-mark small">c.</span> caelune
        </a>
        <div className="landing-links">
          <a href="#about">About</a>
          <a href="#privacy">Privacy</a>
          <button
            type="button"
            className="button button-dark nav-login"
            onClick={() => {
              setAuthMode('login');
              setView('auth');
            }}
          >
            Sign in <ArrowRight size={15} />
          </button>
        </div>
      </nav>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-line" /> A PLACE FOR YOUR STORY
          </p>
          <h1>
            Some moments<br />
            deserve <em>to stay.</em>
          </h1>
          <p className="hero-sub">
            A quiet little home for the memories you make together. Keep the
            photographs, the words, and the little details that make your story
            yours.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="button button-dark"
              onClick={() => {
                setAuthMode('signup');
                setView('auth');
              }}
            >
              Create your space <ArrowRight size={16} />
            </button>
            <a className="text-link" href="#about">
              Discover Caelune <ChevronDown size={15} />
            </a>
          </div>
          <div className="hero-footnote">
            <LockKeyhole size={14} /> A private space, shared between two.
          </div>
        </div>

        <div className="hero-art">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />

          {/* Foto Belakang (Foto Malam Berdiri) */}
          <div className="photo-back">
            <img
              src="/hero-back.jpg"
              alt="Couple photo back"
              className="hero-img-back"
              loading="eager"
              decoding="async"
            />
          </div>

          {/* Foto Depan (Polaroid Selfie Single Frame) */}
          <div className="photo-front">
            <div className="polaroid-card">
              <img
                src="/hero-front.jpg"
                alt="Couple photo front"
                className="hero-img-front"
                loading="eager"
                decoding="async"
              />
              <div className="polaroid-footer">
                <div className="floating-note">
                  <Heart size={11} fill="currentColor" />
                  <span>HOME IN A PERSON</span>
                </div>
                <div className="art-caption">
                  VOL. 01 <span>— OUR STORY</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="intro-section" id="about">
        <div className="intro-heading">
          <p className="eyebrow">A LITTLE MORE INTENTIONAL</p>
          <h2>
            For the days you want<br />
            to <em>remember.</em>
          </h2>
        </div>
        <p className="intro-text">
          Not another feed to keep up with. Just a calm, personal space to
          collect the moments that matter — from ordinary Tuesdays to the days
          that change everything.
        </p>
      </section>

      <section className="feature-strip">
        <div className="feature-item">
          <div className="feature-icon-box">
            <Clock3 size={18} color="#ffffff" />
          </div>
          <h3>Remember the moments</h3>
          <p>A timeline of the days, stories, and details you want to keep.</p>
        </div>
        <div className="feature-item">
          <div className="feature-icon-box">
            <BookOpen size={18} color="#ffffff" />
          </div>
          <h3>Keep your words</h3>
          <p>A shared journal for thoughts that deserve a place of their own.</p>
        </div>
        <div className="feature-item">
          <div className="feature-icon-box">
            <CalendarDays size={18} color="#ffffff" />
          </div>
          <h3>Find your way back</h3>
          <p>Revisit memories through dates, places, and time capsules.</p>
        </div>
      </section>

      <section className="privacy-section" id="privacy">
        <div className="privacy-card">
          <div className="privacy-left">
            <div className="privacy-icon-box">
              <LockKeyhole size={20} color="#1c2024" />
            </div>
            <div className="privacy-copy">
              <p className="eyebrow">YOURS, AND ONLY YOURS</p>
              <h2>Private by design.</h2>
              <p>
                Caelune's public page is open to everyone. Your actual memories
                are different: they stay behind sign-in and are protected by
                your private two-person space.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="button button-dark"
            onClick={() => {
              setAuthMode('signup');
              setView('auth');
            }}
          >
            Start your space <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <footer className="landing-footer">
        <a className="wordmark" href="#top">
          <span className="brand-mark small">c.</span> caelune
        </a>
        <span>A quiet place for us. © {new Date().getFullYear()}</span>
        <a href="#privacy">Privacy first</a>
      </footer>
    </main>
  );
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function MemoryCard({
  memory,
  currentUserId,
  memberMap,
  wide = false,
  onEdit,
}: {
  memory: Memory;
  currentUserId?: string;
  memberMap: Record<string, string>;
  wide?: boolean;
  onEdit?: () => void;
}) {
  const isMe = memory.created_by === currentUserId;
  const authorUsername = memberMap[memory.created_by || ''] || (isMe ? 'Kamu' : 'Pasanganmu');

  return (
    <article className={`memory-card ${wide ? 'memory-wide' : ''}`}>
      <div className="memory-art">
        {memory.image_url ? (
          <img
            src={memory.image_url}
            alt={memory.title}
            className="memory-art-image"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="memory-art-inner">
            <Sparkles size={17} />
            <span>moment no. {memory.id.slice(0, 4).toUpperCase()}</span>
          </div>
        )}
      </div>
      <div className="memory-copy">
        <div className="memory-header-meta">
          <span className="date-label">{formatDate(memory.memory_date)}</span>
          {memory.location_name && (
            <span className="location-chip">
              <MapPin size={11} /> {memory.location_name}
            </span>
          )}
          <span className={`author-badge ${isMe ? 'author-me' : 'author-partner'}`}>
            <User size={11} /> @{authorUsername} {isMe ? '(Kamu)' : ''}
          </span>
          {onEdit && (
            <button type="button" className="icon-edit-btn" title="Edit memory" onClick={onEdit}>
              <Pencil size={12} /> Edit
            </button>
          )}
        </div>
        <h3>{memory.title}</h3>
        {memory.description && <p>{memory.description}</p>}
      </div>
    </article>
  );
}

function EmptyState({
  title,
  text,
  action,
  onAction,
}: {
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="empty-card">
      <div className="empty-icon">
        <Heart size={20} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && onAction && (
        <button type="button" className="text-link" onClick={onAction}>
          {action} <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}

function FeaturePlaceholder({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Heart;
  title: string;
  text: string;
}) {
  return (
    <div className="feature-placeholder">
      <div className="placeholder-icon">
        <Icon size={24} />
      </div>
      <p className="eyebrow">COMING INTO FOCUS</p>
      <h2>{title}</h2>
      <p>{text}</p>
      <span className="coming-soon">In the next build milestone</span>
    </div>
  );
}