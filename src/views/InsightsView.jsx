import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Check,
  Plus,
  Trash2,
  BookMarked,
  Compass,
} from 'lucide-react';
import {
  MOODS,
  createUid,
  calcSleepDuration,
  formatMinutesToHM,
  formatShortDate,
  getMoodById,
  getEntryWordCount,
  getEntrySearchText,
  computeStreak,
} from '../data/types';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'into', 'your',
  'about', 'just', 'like', 'more', 'some', 'when', 'what', 'than', 'then',
  'they', 'them', 'were', 'been', 'will', 'would', 'could', 'should', 'very',
  'there', 'their', 'which', 'over', 'only', 'also', 'after', 'before', 'still',
  'today', 'day', 'days', 'time', 'felt', 'feel', 'made', 'make', 'keep', 'most',
  'back', 'through', 'even', 'much', 'good', 'done', 'pending', 'planned',
  'executed', 'partial', 'missed', 'note', 'notes', 'wrote', 'write', 'really',
  'because', 'little', 'without', 'around', 'every', 'first', 'again', 'always',
  'never', 'things', 'thing', 'personal', 'morning', 'evening', 'night', 'while',
  'being', 'where', 'other', 'took', 'left', 'went', 'came', 'next', 'week',
  'month', 'year', 'years', '2026', '2025', '2024', '2027',
]);

export default function InsightsView({
  entries,
  reviews,
  aspirations,
  onSaveReview,
  onUpdateAspirations,
  onToast,
}) {
  const [reviewPeriod, setReviewPeriod] = useState('monthly'); // 'monthly' | 'yearly'
  const [aspText, setAspText] = useState('');
  const [aspCategory, setAspCategory] = useState('Growth');

  const stats = useMemo(() => {
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    const totalWords = entries.reduce((sum, e) => sum + getEntryWordCount(e), 0);
    const streak = computeStreak(entries);

    // Mood distribution
    const moodCounts = MOODS.map((m) => ({
      ...m,
      count: entries.filter((e) => e.mood === m.id).length,
    }));

    // Sleep & Mobile averages
    const sleepMins = entries
      .map((e) => calcSleepDuration(e.vitals?.wakeTime, e.vitals?.sleepTime)?.totalMins)
      .filter(Boolean);
    const avgSleepMins = sleepMins.length
      ? Math.round(sleepMins.reduce((a, b) => a + b, 0) / sleepMins.length)
      : 0;

    const mobileVals = entries
      .map((e) => Number(e.vitals?.mobileMinutes))
      .filter((n) => n > 0);
    const avgMobileMins = mobileVals.length
      ? Math.round(mobileVals.reduce((a, b) => a + b, 0) / mobileVals.length)
      : 0;

    // Workout count
    const workoutDays = entries.filter((e) => e.vitals?.workoutDone).length;

    // Task Execution Rate
    const allTasks = entries.flatMap((e) => (e.tasks || []).filter((t) => t.task?.trim()));
    const executedTasks = allTasks.filter((t) => t.status === 'done').length;
    const taskRate = allTasks.length ? Math.round((executedTasks / allTasks.length) * 100) : 0;

    // Recent trend (last 10 entries with mood or rating)
    const trend = sorted
      .filter((e) => e.mood || e.dayRating > 0)
      .slice(-10)
      .map((e) => {
        const m = getMoodById(e.mood);
        return {
          date: e.date,
          label: formatShortDate(e.date),
          score: e.dayRating || m?.score || 3,
          color: m?.color || '#8c5a37',
          mobile: Number(e.vitals?.mobileMinutes) || 0,
        };
      });

    // Recurring topics / words
    const freq = new Map();
    for (const e of entries) {
      const text = getEntrySearchText(e);
      const words = text.match(/[a-z]{4,}/g) || [];
      for (const w of words) {
        if (STOP_WORDS.has(w)) continue;
        freq.set(w, (freq.get(w) || 0) + 1);
      }
    }
    const topics = Array.from(freq.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 18);

    return {
      totalWords,
      streak,
      moodCounts,
      avgSleepMins,
      avgMobileMins,
      workoutDays,
      taskRate,
      trend,
      topics,
    };
  }, [entries]);

  const currentPeriodKey = reviewPeriod === 'monthly' ? '2026-12' : '2026';
  const activeReview = reviews.find(
    (r) => r.periodType === reviewPeriod && r.periodKey === currentPeriodKey
  ) || {
    id: `rev_${currentPeriodKey}`,
    periodType: reviewPeriod,
    periodKey: currentPeriodKey,
    title: reviewPeriod === 'monthly' ? 'December 2026 Reflection' : 'Year in Review — 2026',
    wins: '',
    lessons: '',
    aspirations: '',
  };

  const addAspiration = (e) => {
    e.preventDefault();
    if (!aspText.trim()) return;
    onUpdateAspirations([
      ...aspirations,
      { id: createUid('asp'), text: aspText.trim(), category: aspCategory, done: false },
    ]);
    setAspText('');
    onToast('Added future aspiration.');
  };

  // SVG Trend Line Path
  const W = 520;
  const H = 175;
  const padX = 28;
  const padY = 22;
  const points = stats.trend.map((pt, i) => {
    const x =
      stats.trend.length === 1
        ? W / 2
        : padX + (i / (stats.trend.length - 1)) * (W - padX * 2);
    const y = padY + ((5 - pt.score) / 4) * (H - padY * 2 - 14);
    return { ...pt, x, y };
  });
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x} ${H - 28} L ${points[0].x} ${H - 28} Z`
      : '';

  const maxMoodCount = Math.max(1, ...stats.moodCounts.map((m) => m.count));

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">
            <TrendingUp size={13} /> Personal Patterns & Reviews
          </div>
          <h1 className="page-title">Insights</h1>
          <p className="page-subtitle">
            Quiet patterns hidden across your sleep, focus, moods, and recurring words.
          </p>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="insights-stats-row">
        <div className="stat-editorial">
          <span className="stat-editorial-label">Pages Archived</span>
          <div className="stat-editorial-value">{entries.length}</div>
          <span className="stat-editorial-sub">
            {stats.totalWords.toLocaleString()} total words written
          </span>
        </div>
        <div className="stat-editorial">
          <span className="stat-editorial-label">Current Streak</span>
          <div className="stat-editorial-value">{stats.streak.current}d</div>
          <span className="stat-editorial-sub">Longest streak: {stats.streak.longest} days</span>
        </div>
        <div className="stat-editorial">
          <span className="stat-editorial-label">Average Rest</span>
          <div className="stat-editorial-value">{formatMinutesToHM(stats.avgSleepMins)}</div>
          <span className="stat-editorial-sub">
            Screen avg: {formatMinutesToHM(stats.avgMobileMins)}/day
          </span>
        </div>
        <div className="stat-editorial">
          <span className="stat-editorial-label">Task Execution</span>
          <div className="stat-editorial-value">{stats.taskRate}%</div>
          <span className="stat-editorial-sub">
            Workout logged on {stats.workoutDays}/{entries.length} days
          </span>
        </div>
      </div>

      {/* Charts */}
      <div className="insights-grid">
        <section className="paper-sheet" style={{ padding: 22 }}>
          <h2 style={{ fontSize: '1.18rem', marginBottom: 4 }}>Mood & Day Rating Trajectory</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: 14 }}>
            Your last {stats.trend.length} recorded days (scale 1–5)
          </p>
          {points.length > 0 ? (
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[1, 2, 3, 4, 5].map((lv) => {
                const y = padY + ((5 - lv) / 4) * (H - padY * 2 - 14);
                return (
                  <g key={lv}>
                    <line
                      x1={padX}
                      x2={W - padX}
                      y1={y}
                      y2={y}
                      stroke="var(--border-soft)"
                      strokeDasharray="3 4"
                    />
                    <text x={8} y={y + 4} fontSize="10" fill="var(--ink-muted)">
                      {lv}
                    </text>
                  </g>
                );
              })}
              {areaPath && (
                <path d={areaPath} fill="var(--accent)" opacity="0.11" />
              )}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {points.map((p) => (
                <g key={p.date}>
                  <circle cx={p.x} cy={p.y} r="5.5" fill={p.color} stroke="var(--bg-paper)" strokeWidth="2">
                    <title>{`${p.label}: ${p.score}/5`}</title>
                  </circle>
                  <text x={p.x} y={H - 8} textAnchor="middle" fontSize="9.5" fill="var(--ink-muted)">
                    {p.label.split(' ')[1]}
                  </text>
                </g>
              ))}
            </svg>
          ) : (
            <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>Log moods on a few entries to see your curve.</p>
          )}
        </section>

        <section className="paper-sheet" style={{ padding: 22 }}>
          <h2 style={{ fontSize: '1.18rem', marginBottom: 4 }}>Emotional Landscape</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: 18 }}>
            Distribution of moods recorded across your book
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {stats.moodCounts.map((m) => (
              <div key={m.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 5 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                    <span className="mood-dot" style={{ background: m.color }} />
                    {m.label}
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>{m.count} days</span>
                </div>
                <div style={{ height: 9, borderRadius: 99, background: 'var(--bg-tint)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${(m.count / maxMoodCount) * 100}%`,
                      borderRadius: 99,
                      background: m.color,
                      transition: 'width 360ms ease',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recurring Topics */}
      <section className="paper-sheet" style={{ padding: 22, marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.18rem', marginBottom: 4 }}>Frequently Mentioned Themes & Words</h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: 14 }}>
          Emerges automatically from your reflections, goals, and notes
        </p>
        <div className="topic-cloud">
          {stats.topics.length ? (
            stats.topics.map(([word, count]) => (
              <span
                key={word}
                className="topic-word"
                style={{ fontSize: `${Math.min(1.25, 0.8 + count * 0.04)}rem` }}
              >
                {word}{' '}
                <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-sans)' }}>
                  {count}
                </span>
              </span>
            ))
          ) : (
            <span style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>Write a few more entries to surface recurring themes.</span>
          )}
        </div>
      </section>

      {/* Monthly & Yearly Review + Future Aspirations */}
      <div className="insights-grid">
        <section className="paper-sheet" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <BookMarked size={17} style={{ color: 'var(--accent)' }} /> Review Pages
            </h2>
            <div className="view-switcher">
              <button
                type="button"
                className={`view-switch-btn ${reviewPeriod === 'monthly' ? 'active' : ''}`}
                onClick={() => setReviewPeriod('monthly')}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`view-switch-btn ${reviewPeriod === 'yearly' ? 'active' : ''}`}
                onClick={() => setReviewPeriod('yearly')}
              >
                Yearly
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div>
              <label className="section-label" style={{ display: 'block', marginBottom: 5 }}>Chapter Title</label>
              <input
                type="text"
                className="field-input boxed"
                value={activeReview.title}
                onChange={(e) => onSaveReview({ ...activeReview, title: e.target.value })}
              />
            </div>
            <div>
              <label className="section-label" style={{ display: 'block', marginBottom: 5, color: 'var(--sage)' }}>
                Biggest Wins & Highlights
              </label>
              <textarea
                rows={3}
                className="field-textarea boxed"
                value={activeReview.wins}
                onChange={(e) => onSaveReview({ ...activeReview, wins: e.target.value })}
                placeholder="What are you proud of from this chapter?"
              />
            </div>
            <div>
              <label className="section-label" style={{ display: 'block', marginBottom: 5, color: 'var(--ochre)' }}>
                Lessons & Patterns Discovered
              </label>
              <textarea
                rows={3}
                className="field-textarea boxed"
                value={activeReview.lessons}
                onChange={(e) => onSaveReview({ ...activeReview, lessons: e.target.value })}
                placeholder="What did this chapter quietly teach you?"
              />
            </div>
            <div>
              <label className="section-label" style={{ display: 'block', marginBottom: 5, color: 'var(--accent)' }}>
                Intentions Carrying Forward
              </label>
              <textarea
                rows={3}
                className="field-textarea boxed"
                value={activeReview.aspirations}
                onChange={(e) => onSaveReview({ ...activeReview, aspirations: e.target.value })}
                placeholder="How do you want the next chapter to feel?"
              />
            </div>
          </div>
        </section>

        {/* Future Goals & Aspirations */}
        <section className="paper-sheet" style={{ padding: 22 }}>
          <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Compass size={17} style={{ color: 'var(--sage)' }} /> Future Goals & Aspirations
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: 14 }}>
            Long-horizon seeds to gently guide the chapters ahead
          </p>

          <div className="list-items" style={{ marginBottom: 16 }}>
            {aspirations.map((a) => (
              <div key={a.id} className="list-row" style={{ alignItems: 'center', padding: '8px 10px', background: 'var(--bg-paper-warm)', borderRadius: 8 }}>
                <button
                  type="button"
                  className={`check-circle ${a.done ? 'checked' : ''}`}
                  style={{ width: 20, height: 20, marginTop: 0 }}
                  onClick={() =>
                    onUpdateAspirations(
                      aspirations.map((item) => (item.id === a.id ? { ...item, done: !item.done } : item))
                    )
                  }
                >
                  <Check size={11} strokeWidth={3} />
                </button>
                <span
                  style={{
                    flex: 1,
                    fontFamily: 'var(--font-serif)',
                    fontSize: '0.92rem',
                    textDecoration: a.done ? 'line-through' : 'none',
                    color: a.done ? 'var(--ink-muted)' : 'var(--ink-primary)',
                  }}
                >
                  {a.text}
                </span>
                <span className="tag-chip" style={{ fontSize: '0.7rem' }}>{a.category}</span>
                <button
                  type="button"
                  className="tiny-btn"
                  onClick={() => onUpdateAspirations(aspirations.filter((item) => item.id !== a.id))}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={addAspiration} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="text"
              className="field-input boxed"
              placeholder="Add a future aspiration or dream…"
              value={aspText}
              onChange={(e) => setAspText(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <select
                className="field-select boxed"
                style={{ maxWidth: 150 }}
                value={aspCategory}
                onChange={(e) => setAspCategory(e.target.value)}
              >
                <option value="Growth">Growth</option>
                <option value="Rhythm">Rhythm</option>
                <option value="Health">Health</option>
                <option value="Family">Family</option>
                <option value="Learning">Learning</option>
                <option value="Memory">Memory</option>
              </select>
              <button type="submit" className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                <Plus size={14} /> Add Aspiration
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
