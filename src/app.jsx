import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Feather,
  BookOpen,
  Calendar as CalendarIcon,
  Sparkles,
  TrendingUp,
  FolderHeart,
  Settings as SettingsIcon,
  Sun,
  Moon,
  Flame,
  Lock,
  Printer,
  Check,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  getTodayISO,
  shiftISODate,
  createEmptyEntry,
  createUid,
  computeStreak,
} from './data/types';
import {
  SAMPLE_ENTRIES,
  SAMPLE_HIGHLIGHTS,
  SAMPLE_COLLECTIONS,
  SAMPLE_REVIEWS,
  SAMPLE_ASPIRATIONS,
} from './data/sampleData';
import {
  idbGet,
  idbSet,
  idbClearAll,
  STORAGE_KEYS,
  downloadBackupJson,
} from './storage/db';
import TodayView from './views/TodayView';
import MyBookView from './views/MyBookView';
import CalendarView from './views/CalendarView';
import MemoriesView from './views/MemoriesView';
import InsightsView from './views/InsightsView';
import CollectionsView from './views/CollectionsView';
import SettingsView from './views/SettingsView';
import PrintBookModal from './components/PrintBookModal';

const NAV_ITEMS = [
  { id: 'today', label: 'Today', icon: Feather },
  { id: 'book', label: 'My Book', icon: BookOpen },
  { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
  { id: 'memories', label: 'Memories', icon: Sparkles },
  { id: 'insights', label: 'Insights', icon: TrendingUp },
  { id: 'collections', label: 'Collections', icon: FolderHeart },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [activeNav, setActiveNav] = useState('today');
  const [todayDateISO, setTodayDateISO] = useState(getTodayISO());
  const [bookDateISO, setBookDateISO] = useState(getTodayISO());

  const [entries, setEntries] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [highlights, setHighlights] = useState([]);
  const [collections, setCollections] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [aspirations, setAspirations] = useState([]);

  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'saving'
  const [printState, setPrintState] = useState(null); // { entry: entry | null }
  const [toasts, setToasts] = useState([]);

  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const saveTimerRef = useRef(null);

  const pushToast = useCallback((message) => {
    const id = createUid('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Hydrate from IndexedDB on startup
  useEffect(() => {
    let active = true;
    (async () => {
      const initialized = await idbGet(STORAGE_KEYS.INITIALIZED);
      if (!active) return;

      if (initialized) {
        const [e, s, h, c, r, a] = await Promise.all([
          idbGet(STORAGE_KEYS.ENTRIES),
          idbGet(STORAGE_KEYS.SETTINGS),
          idbGet(STORAGE_KEYS.HIGHLIGHTS),
          idbGet(STORAGE_KEYS.COLLECTIONS),
          idbGet(STORAGE_KEYS.REVIEWS),
          idbGet(STORAGE_KEYS.ASPIRATIONS),
        ]);
        if (!active) return;
        const mergedSettings = { ...DEFAULT_SETTINGS, ...(s || {}) };
        setEntries(Array.isArray(e) ? e : []);
        setSettings(mergedSettings);
        setHighlights(Array.isArray(h) ? h : []);
        setCollections(Array.isArray(c) ? c : []);
        setReviews(Array.isArray(r) ? r : []);
        setAspirations(Array.isArray(a) ? a : []);
        if (mergedSettings.passcodeEnabled && mergedSettings.passcode) {
          setLocked(true);
        }
      } else {
        // Seed initial sample chronicle so the app immediately feels alive & personal
        setEntries(SAMPLE_ENTRIES);
        setSettings(DEFAULT_SETTINGS);
        setHighlights(SAMPLE_HIGHLIGHTS);
        setCollections(SAMPLE_COLLECTIONS);
        setReviews(SAMPLE_REVIEWS);
        setAspirations(SAMPLE_ASPIRATIONS);
        await Promise.all([
          idbSet(STORAGE_KEYS.ENTRIES, SAMPLE_ENTRIES),
          idbSet(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS),
          idbSet(STORAGE_KEYS.HIGHLIGHTS, SAMPLE_HIGHLIGHTS),
          idbSet(STORAGE_KEYS.COLLECTIONS, SAMPLE_COLLECTIONS),
          idbSet(STORAGE_KEYS.REVIEWS, SAMPLE_REVIEWS),
          idbSet(STORAGE_KEYS.ASPIRATIONS, SAMPLE_ASPIRATIONS),
          idbSet(STORAGE_KEYS.INITIALIZED, true),
        ]);
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Apply theme & typography scale to document root
  useEffect(() => {
    const applyTheme = () => {
      let resolved = settings.theme;
      if (resolved === 'system') {
        resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      document.documentElement.setAttribute('data-theme', resolved);
    };
    applyTheme();
    document.documentElement.setAttribute('data-font-size', settings.fontSize || 'medium');

    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [settings.theme, settings.fontSize]);

  // Debounced autosave for entries
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      await idbSet(STORAGE_KEYS.ENTRIES, entries);
      setSaveStatus('saved');
    }, 380);
    return () => clearTimeout(saveTimerRef.current);
  }, [entries, hydrated]);

  // Persist auxiliary collections immediately on change
  useEffect(() => {
    if (hydrated) idbSet(STORAGE_KEYS.SETTINGS, settings);
  }, [settings, hydrated]);
  useEffect(() => {
    if (hydrated) idbSet(STORAGE_KEYS.HIGHLIGHTS, highlights);
  }, [highlights, hydrated]);
  useEffect(() => {
    if (hydrated) idbSet(STORAGE_KEYS.COLLECTIONS, collections);
  }, [collections, hydrated]);
  useEffect(() => {
    if (hydrated) idbSet(STORAGE_KEYS.REVIEWS, reviews);
  }, [reviews, hydrated]);
  useEffect(() => {
    if (hydrated) idbSet(STORAGE_KEYS.ASPIRATIONS, aspirations);
  }, [aspirations, hydrated]);

  // Flush pending save before unload
  useEffect(() => {
    const flush = () => {
      if (hydrated) idbSet(STORAGE_KEYS.ENTRIES, entries);
    };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, [entries, hydrated]);

  // Active entry for Today view (creates in-memory blank sheet until user writes)
  const activeEntry = useMemo(() => {
    return entries.find((e) => e.date === todayDateISO) || createEmptyEntry(todayDateISO);
  }, [entries, todayDateISO]);

  const previousEntry = useMemo(() => {
    const prevISO = shiftISODate(todayDateISO, -1);
    return entries.find((e) => e.date === prevISO) || null;
  }, [entries, todayDateISO]);

  const handleUpdateEntry = useCallback((updated) => {
    setSaveStatus('saving');
    const stamped = { ...updated, updatedAt: new Date().toISOString() };
    setEntries((prev) => {
      const idx = prev.findIndex((e) => e.date === stamped.date);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = stamped;
        return copy;
      }
      return [...prev, stamped];
    });
  }, []);

  const handleToggleBookmark = useCallback(
    (dateISO) => {
      setEntries((prev) =>
        prev.map((e) => {
          if (e.date !== dateISO) return e;
          const next = !e.bookmarked;
          pushToast(next ? 'Bookmarked in your Collections.' : 'Removed bookmark.');
          return { ...e, bookmarked: next, updatedAt: new Date().toISOString() };
        })
      );
    },
    [pushToast]
  );

  const handleSaveHighlight = useCallback(
    (text, note = 'Saved highlight', entryDate = todayDateISO) => {
      if (!text?.trim()) return;
      const item = {
        id: createUid('hl'),
        entryDate,
        text: text.trim(),
        note,
        createdAt: new Date().toISOString(),
      };
      setHighlights((prev) => [item, ...prev]);
      pushToast('Saved to Highlights & Quotes.');
    },
    [todayDateISO, pushToast]
  );

  const handleToggleEntryInCollection = useCallback(
    (colId, dateISO) => {
      setCollections((prev) =>
        prev.map((c) => {
          if (c.id !== colId) return c;
          const exists = (c.entryDates || []).includes(dateISO);
          const nextDates = exists
            ? c.entryDates.filter((d) => d !== dateISO)
            : [...(c.entryDates || []), dateISO];
          pushToast(exists ? `Removed from “${c.name}”.` : `Saved to “${c.name}”.`);
          return { ...c, entryDates: nextDates };
        })
      );
    },
    [pushToast]
  );

  const handleCreateCollection = useCallback(
    (name, description, color) => {
      const col = { id: createUid('col'), name, description, color, entryDates: [] };
      setCollections((prev) => [...prev, col]);
      pushToast(`Created collection “${name}”.`);
      return col;
    },
    [pushToast]
  );

  const handleSaveReview = useCallback((review) => {
    const stamped = { ...review, updatedAt: new Date().toISOString() };
    setReviews((prev) => {
      const idx = prev.findIndex(
        (r) => r.periodType === stamped.periodType && r.periodKey === stamped.periodKey
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = stamped;
        return copy;
      }
      return [...prev, stamped];
    });
  }, []);

  const openInBook = (dateISO) => {
    setBookDateISO(dateISO);
    setActiveNav('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openForEdit = (dateISO) => {
    setTodayDateISO(dateISO);
    setActiveNav('today');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExportBackup = () => {
    downloadBackupJson({
      version: 1,
      exportedAt: new Date().toISOString(),
      entries,
      settings,
      highlights,
      collections,
      reviews,
      aspirations,
    });
    pushToast('Downloaded full JSON backup of your Daily Record Book.');
  };

  const handleImportBackup = async (parsed) => {
    if (!parsed || !Array.isArray(parsed.entries)) {
      pushToast('Invalid backup file format.');
      return;
    }
    setEntries(parsed.entries);
    if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
    if (Array.isArray(parsed.highlights)) setHighlights(parsed.highlights);
    if (Array.isArray(parsed.collections)) setCollections(parsed.collections);
    if (Array.isArray(parsed.reviews)) setReviews(parsed.reviews);
    if (Array.isArray(parsed.aspirations)) setAspirations(parsed.aspirations);
    pushToast(`Restored ${parsed.entries.length} entries from backup.`);
  };

  const handleResetSampleData = async () => {
    if (!window.confirm('Replace current entries with the sample 2024–2026 chronicle?')) return;
    setEntries(SAMPLE_ENTRIES);
    setHighlights(SAMPLE_HIGHLIGHTS);
    setCollections(SAMPLE_COLLECTIONS);
    setReviews(SAMPLE_REVIEWS);
    setAspirations(SAMPLE_ASPIRATIONS);
    pushToast('Sample chronicle restored.');
  };

  const handleClearAllData = async () => {
    if (!window.confirm('Erase all entries and start with a completely blank Daily Record Book? Consider downloading a backup first.')) return;
    await idbClearAll();
    await idbSet(STORAGE_KEYS.INITIALIZED, true);
    setEntries([]);
    setHighlights([]);
    setCollections([]);
    setReviews([]);
    setAspirations([]);
    pushToast('Cleared all entries. Your blank book awaits.');
  };

  const toggleThemeQuick = () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    setSettings((prev) => ({ ...prev, theme: isDark ? 'light' : 'dark' }));
  };

  const streak = useMemo(() => computeStreak(entries), [entries]);
  const isDarkNow =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  // Privacy Passcode Lock Screen
  if (locked) {
    return (
      <div className="lock-screen">
        <div className="lock-card">
          <div className="brand-mark" style={{ margin: '0 auto 18px', width: 46, height: 54 }}>
            <Lock size={20} />
          </div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 6 }}>{settings.journalName}</h1>
          <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', color: 'var(--ink-muted)', marginBottom: 22 }}>
            Private personal archive. Enter your passcode to open.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (pinInput === settings.passcode) {
                setLocked(false);
                setPinError('');
                setPinInput('');
              } else {
                setPinError('Incorrect passcode. Please try again.');
              }
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <input
              type="password"
              autoFocus
              className="field-input boxed"
              style={{ textAlign: 'center', fontSize: '1.3rem', letterSpacing: '0.35em' }}
              placeholder="••••"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
            />
            {pinError && <p style={{ fontSize: '0.8rem', color: 'var(--clay)' }}>{pinError}</p>}
            <button type="submit" className="btn btn-primary" style={{ marginTop: 6 }}>
              Unlock My Book
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="lock-screen">
        <div style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
          <div className="brand-mark" style={{ margin: '0 auto 14px' }}>
            <Feather size={18} />
          </div>
          <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}>Opening your Daily Record Book…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Desktop Sidebar Rail */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Feather size={16} />
          </div>
          <div>
            <div className="brand-title">{settings.journalName}</div>
            <div className="brand-sub">Personal Chronicle</div>
          </div>
        </div>

        <nav className="nav-group" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-item ${activeNav === id ? 'active' : ''}`}
              onClick={() => {
                setActiveNav(id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <Icon size={17} />
              <span>{label}</span>
              {id === 'book' && entries.length > 0 && (
                <span className="nav-badge">{entries.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="streak-chip">
            <Flame size={19} style={{ color: 'var(--amber)', flexShrink: 0 }} />
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
              <span className="streak-num">{streak.current}</span>
              <span className="streak-label">
                day{streak.current === 1 ? '' : 's'} writing streak
              </span>
            </div>
          </div>

          <div className="sidebar-actions">
            <button
              type="button"
              className="icon-btn bordered"
              style={{ flex: 1 }}
              onClick={toggleThemeQuick}
              title="Toggle light/dark mode"
            >
              {isDarkNow ? <Sun size={15} /> : <Moon size={15} />}
              <span>{isDarkNow ? 'Daylight' : 'Candlelight'}</span>
            </button>
            <button
              type="button"
              className="icon-btn bordered"
              onClick={() => setPrintState({ entry: null })}
              title="Print / Export PDF Book"
            >
              <Printer size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="mobile-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-mark" style={{ width: 28, height: 32 }}>
            <Feather size={13} />
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>
            {settings.journalName}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleThemeQuick}
            aria-label="Toggle theme"
          >
            {isDarkNow ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className={`icon-btn ${activeNav === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveNav('settings')}
            aria-label="Settings"
          >
            <SettingsIcon size={17} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className={`main-content ${activeNav === 'book' ? 'wide' : ''}`}>
        {activeNav === 'today' && (
          <TodayView
            entry={activeEntry}
            dateISO={todayDateISO}
            previousEntry={previousEntry}
            settings={settings}
            saveStatus={saveStatus}
            onChangeDate={setTodayDateISO}
            onUpdateEntry={handleUpdateEntry}
            onUpdateSections={(templateSections) =>
              setSettings((prev) => ({ ...prev, templateSections }))
            }
            onSaveHighlight={(text, note) => handleSaveHighlight(text, note, todayDateISO)}
            onOpenInBook={openInBook}
            onOpenPrint={(entry) => setPrintState({ entry })}
            onToast={pushToast}
          />
        )}

        {activeNav === 'book' && (
          <MyBookView
            entries={entries}
            selectedDate={bookDateISO}
            collections={collections}
            journalName={settings.journalName}
            onSelectDate={setBookDateISO}
            onEditEntry={openForEdit}
            onToggleBookmark={handleToggleBookmark}
            onToggleEntryInCollection={handleToggleEntryInCollection}
            onOpenPrint={(entry) => setPrintState({ entry })}
            onSaveHighlight={(text, note) => handleSaveHighlight(text, note, bookDateISO)}
          />
        )}

        {activeNav === 'calendar' && (
          <CalendarView
            entries={entries}
            onOpenInBook={openInBook}
            onEditEntry={openForEdit}
          />
        )}

        {activeNav === 'memories' && (
          <MemoriesView entries={entries} onOpenInBook={openInBook} />
        )}

        {activeNav === 'insights' && (
          <InsightsView
            entries={entries}
            reviews={reviews}
            aspirations={aspirations}
            onSaveReview={handleSaveReview}
            onUpdateAspirations={setAspirations}
            onToast={pushToast}
          />
        )}

        {activeNav === 'collections' && (
          <CollectionsView
            entries={entries}
            highlights={highlights}
            collections={collections}
            onOpenInBook={openInBook}
            onToggleBookmark={handleToggleBookmark}
            onDeleteHighlight={(id) => {
              setHighlights((prev) => prev.filter((h) => h.id !== id));
              pushToast('Removed highlight.');
            }}
            onAddHighlight={(text, note) => handleSaveHighlight(text, note, '')}
            onCreateCollection={handleCreateCollection}
            onDeleteCollection={(id) => {
              setCollections((prev) => prev.filter((c) => c.id !== id));
              pushToast('Collection deleted.');
            }}
            onToggleEntryInCollection={handleToggleEntryInCollection}
          />
        )}

        {activeNav === 'settings' && (
          <SettingsView
            settings={settings}
            entriesCount={entries.length}
            onUpdateSettings={setSettings}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onOpenPrintBook={() => setPrintState({ entry: null })}
            onResetSampleData={handleResetSampleData}
            onClearAllData={handleClearAllData}
            onToast={pushToast}
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.filter((n) => n.id !== 'settings').map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`mobile-nav-btn ${activeNav === id ? 'active' : ''}`}
            onClick={() => {
              setActiveNav(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <Icon size={18} />
            <span>{label === 'My Book' ? 'Book' : label}</span>
          </button>
        ))}
      </nav>

      {/* Print / PDF Book Modal */}
      {printState && (
        <PrintBookModal
          entries={entries}
          initialEntry={printState.entry}
          journalName={settings.journalName}
          onClose={() => setPrintState(null)}
        />
      )}

      {/* Toasts */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <Check size={14} style={{ color: '#9cd1a0', flexShrink: 0 }} />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
