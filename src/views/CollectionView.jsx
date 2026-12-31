import React, { useState, useMemo } from 'react';
import {
  Bookmark,
  Quote,
  Image as ImageIcon,
  FolderHeart,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatLongDate,
  getMoodById,
  getEntryDisplayTitle,
  getEntryExcerpt,
} from '../data/types';
import PhotoGalleryModal from '../components/PhotoGalleryModal';

const COL_COLORS = ['#8c5a37', '#556e58', '#a87e35', '#526776', '#a45b4b'];

export default function CollectionsView({
  entries,
  highlights,
  collections,
  onOpenInBook,
  onToggleBookmark,
  onDeleteHighlight,
  onAddHighlight,
  onCreateCollection,
  onDeleteCollection,
  onToggleEntryInCollection,
}) {
  const [tab, setTab] = useState('bookmarks'); // 'bookmarks' | 'quotes' | 'photos' | 'collections'
  const [selectedColId, setSelectedColId] = useState(collections[0]?.id || null);
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newQuoteText, setNewQuoteText] = useState('');
  const [newQuoteNote, setNewQuoteNote] = useState('');
  const [lightbox, setLightbox] = useState(null);

  const bookmarkedEntries = useMemo(
    () => entries.filter((e) => e.bookmarked).sort((a, b) => b.date.localeCompare(a.date)),
    [entries]
  );

  const allPhotos = useMemo(() => {
    const out = [];
    for (const e of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
      for (const p of e.photos || []) {
        out.push({ ...p, entryDate: e.date, entryTitle: getEntryDisplayTitle(e) });
      }
    }
    return out;
  }, [entries]);

  const entryQuotes = useMemo(() => {
    return entries
      .filter((e) => e.quote?.text?.trim())
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((e) => ({
        id: `q_${e.date}`,
        entryDate: e.date,
        text: e.quote.text,
        author: e.quote.author,
      }));
  }, [entries]);

  const activeCol = collections.find((c) => c.id === selectedColId) || collections[0] || null;

  const handleCreateCol = (e) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    const color = COL_COLORS[collections.length % COL_COLORS.length];
    const created = onCreateCollection(newColName.trim(), newColDesc.trim(), color);
    setSelectedColId(created.id);
    setNewColName('');
    setNewColDesc('');
  };

  const handleAddQuote = (e) => {
    e.preventDefault();
    if (!newQuoteText.trim()) return;
    onAddHighlight(newQuoteText.trim(), newQuoteNote.trim() || 'Favourite thought');
    setNewQuoteText('');
    setNewQuoteNote('');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="eyebrow">
            <FolderHeart size={13} /> Curated Keepsakes
          </div>
          <h1 className="page-title">Collections</h1>
          <p className="page-subtitle">
            Bookmarked chapters, treasured lines, photographs, and themed memory boxes.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="collections-tabs">
        <button
          type="button"
          className={`btn btn-sm ${tab === 'bookmarks' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('bookmarks')}
        >
          <Bookmark size={14} /> Bookmarks ({bookmarkedEntries.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'quotes' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('quotes')}
        >
          <Quote size={14} /> Highlights & Quotes ({highlights.length + entryQuotes.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'photos' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('photos')}
        >
          <ImageIcon size={14} /> Photo Gallery ({allPhotos.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'collections' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('collections')}
        >
          <FolderHeart size={14} /> Custom Collections ({collections.length})
        </button>
      </div>

      {/* BOOKMARKS */}
      {tab === 'bookmarks' &&
        (bookmarkedEntries.length ? (
          <div className="archive-grid">
            {bookmarkedEntries.map((entry) => {
              const m = getMoodById(entry.mood);
              return (
                <div key={entry.date} className="entry-card" onClick={() => onOpenInBook(entry.date)}>
                  {entry.photos?.[0] && (
                    <img src={entry.photos[0].src} alt="" className="entry-card-photo" />
                  )}
                  <div className="entry-card-body">
                    <div className="entry-card-date">
                      <span>{formatLongDate(entry.date)}</span>
                      <button
                        type="button"
                        className="tiny-btn"
                        title="Remove bookmark"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBookmark(entry.date);
                        }}
                      >
                        <Bookmark size={14} fill="var(--ribbon)" color="var(--ribbon)" />
                      </button>
                    </div>
                    <h3 className="entry-card-title">{getEntryDisplayTitle(entry)}</h3>
                    <p className="entry-card-excerpt">{getEntryExcerpt(entry)}</p>
                    <div className="entry-card-foot">
                      <span>{m ? m.label : 'Entry'}</span>
                      <span>{(entry.tags || []).slice(0, 2).map((t) => `#${t}`).join(' ')}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <Bookmark size={32} style={{ opacity: 0.4 }} />
            <h3>No bookmarked pages yet</h3>
            <p>Tap the bookmark ribbon on any meaningful day in Today or My Book to save it here.</p>
          </div>
        ))}

      {/* QUOTES & HIGHLIGHTS */}
      {tab === 'quotes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <form onSubmit={handleAddQuote} className="paper-sheet" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="section-label">Save a Favourite Quote or Thought</span>
            <textarea
              rows={2}
              className="field-textarea boxed"
              placeholder="Write a sentence, quote, or realization worth revisiting years from now…"
              value={newQuoteText}
              onChange={(e) => setNewQuoteText(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="field-input boxed"
                style={{ flex: 1, minWidth: 200 }}
                placeholder="Author or short personal note…"
                value={newQuoteNote}
                onChange={(e) => setNewQuoteNote(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} /> Save Highlight
              </button>
            </div>
          </form>

          {highlights.length > 0 && (
            <div>
              <h2 style={{ fontSize: '1.15rem', marginBottom: 12 }}>Saved Highlights</h2>
              <div className="quote-gallery">
                {highlights.map((hl) => (
                  <div key={hl.id} className="quote-plate">
                    <button
                      type="button"
                      className="tiny-btn"
                      title="Delete highlight"
                      onClick={() => onDeleteHighlight(hl.id)}
                      style={{ position: 'absolute', top: 12, right: 12 }}
                    >
                      <Trash2 size={13} />
                    </button>
                    <p className="quote-plate-text">{hl.text}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      <span>{hl.note || 'Highlight'}</span>
                      {hl.entryDate && (
                        <button
                          type="button"
                          style={{ color: 'var(--accent)', fontWeight: 500 }}
                          onClick={() => onOpenInBook(hl.entryDate)}
                        >
                          {formatLongDate(hl.entryDate)}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {entryQuotes.length > 0 && (
            <div>
              <h2 style={{ fontSize: '1.15rem', marginBottom: 12 }}>Quotes of the Day from Your Archive</h2>
              <div className="quote-gallery">
                {entryQuotes.map((q) => (
                  <div
                    key={q.id}
                    className="quote-plate"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onOpenInBook(q.entryDate)}
                  >
                    <p className="quote-plate-text">“{q.text}”</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      <span>{q.author ? `— ${q.author}` : 'Personal note'}</span>
                      <span>{formatLongDate(q.entryDate)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PHOTO GALLERY */}
      {tab === 'photos' &&
        (allPhotos.length ? (
          <div className="gallery-grid">
            {allPhotos.map((p) => (
              <div
                key={p.id}
                className="gallery-item"
                onClick={() => setLightbox({ photo: p, date: p.entryDate })}
              >
                <img src={p.src} alt={p.caption || 'Journal memory'} />
                <div className="gallery-item-meta">
                  <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: '0.86rem', color: 'var(--ink-primary)' }}>
                    {p.caption || p.entryTitle}
                  </p>
                  <button
                    type="button"
                    style={{ fontSize: '0.74rem', color: 'var(--accent)', marginTop: 4 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenInBook(p.entryDate);
                    }}
                  >
                    {formatLongDate(p.entryDate)} →
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <ImageIcon size={32} style={{ opacity: 0.4 }} />
            <h3>No photographs attached yet</h3>
            <p>Attach photos or screenshots inside Today’s workspace to build a visual scrapbook of your life.</p>
          </div>
        ))}

      {/* CUSTOM COLLECTIONS */}
      {tab === 'collections' && (
        <div className="calendar-layout" style={{ gridTemplateColumns: 'minmax(250px, 0.72fr) minmax(0, 1.6fr)' }}>
          <div className="paper-sheet" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <span className="section-label">Your Collections</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {collections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`nav-item ${activeCol?.id === c.id ? 'active' : ''}`}
                  onClick={() => setSelectedColId(c.id)}
                >
                  <span className="mood-dot" style={{ background: c.color || 'var(--accent)' }} />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c.name}
                  </span>
                  <span className="nav-badge">{(c.entryDates || []).length}</span>
                </button>
              ))}
            </div>

            <form
              onSubmit={handleCreateCol}
              style={{
                paddingTop: 14,
                borderTop: '1px solid var(--border-soft)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <span className="section-label">New Collection</span>
              <input
                type="text"
                className="field-input boxed"
                placeholder="Collection name…"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
              />
              <input
                type="text"
                className="field-input boxed"
                placeholder="Short description…"
                value={newColDesc}
                onChange={(e) => setNewColDesc(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} /> Create Collection
              </button>
            </form>
          </div>

          <div>
            {activeCol ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, gap: 12 }}>
                  <div>
                    <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="mood-dot" style={{ width: 12, height: 12, background: activeCol.color }} />
                      {activeCol.name}
                    </h2>
                    {activeCol.description && (
                      <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', color: 'var(--ink-secondary)', marginTop: 4 }}>
                        {activeCol.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => onDeleteCollection(activeCol.id)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>

                {activeCol.entryDates?.length ? (
                  <div className="archive-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
                    {activeCol.entryDates
                      .map((d) => entries.find((e) => e.date === d))
                      .filter(Boolean)
                      .map((entry) => (
                        <div key={entry.date} className="entry-card" onClick={() => onOpenInBook(entry.date)}>
                          {entry.photos?.[0] && (
                            <img src={entry.photos[0].src} alt="" className="entry-card-photo" style={{ height: 130 }} />
                          )}
                          <div className="entry-card-body">
                            <div className="entry-card-date">
                              <span>{formatLongDate(entry.date)}</span>
                              <button
                                type="button"
                                className="tiny-btn"
                                title="Remove from collection"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleEntryInCollection(activeCol.id, entry.date);
                                }}
                              >
                                <X size={13} />
                              </button>
                            </div>
                            <h3 className="entry-card-title">{getEntryDisplayTitle(entry)}</h3>
                            <p className="entry-card-excerpt" style={{ WebkitLineClamp: 2 }}>
                              {getEntryExcerpt(entry)}
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <FolderHeart size={30} style={{ opacity: 0.4 }} />
                    <h3>This collection is empty</h3>
                    <p>Open any entry in My Book and tap the folder icon to add it here.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="empty-state">
                <h3>Create your first collection</h3>
                <p>Group special entries by theme—travel chapters, quiet mornings, or milestones.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {lightbox && (
        <PhotoGalleryModal
          photo={lightbox.photo}
          entryDate={lightbox.date}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
