'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';

type ReadingStatus = 'queued' | 'reading' | 'done';

interface ReadingItem {
  id: string;
  title: string;
  url: string;
  notes: string;
  tags: string[];
  status: ReadingStatus;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'pocketshelf:reading-items.v1';

const statusOptions: { value: ReadingStatus; label: string }[] = [
  { value: 'queued', label: 'Up next' },
  { value: 'reading', label: 'In progress' },
  { value: 'done', label: 'Finished' }
];

const statusBadgeColor: Record<ReadingStatus, string> = {
  queued: 'rgba(96, 165, 250, 0.2)',
  reading: 'rgba(74, 222, 128, 0.2)',
  done: 'rgba(165, 180, 252, 0.2)'
};

const seedItems: ReadingItem[] = [
  {
    id: crypto.randomUUID ? crypto.randomUUID() : 'seed-1',
    title: 'Designing for Offline-First UX',
    url: 'https://alistapart.com/article/offline-first/',
    notes: 'Great primer on strategies to keep content useful when the network drops.',
    tags: ['product', 'ux'],
    status: 'queued',
    pinned: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: crypto.randomUUID ? crypto.randomUUID() : 'seed-2',
    title: 'Why Reading Lists Fail (and How to Fix Them)',
    url: 'https://maggieappleton.com/garden-history',
    notes: 'Loved the take on knowledge gardens vs bookmarks.',
    tags: ['knowledge', 'inspiration'],
    status: 'reading',
    pinned: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: crypto.randomUUID ? crypto.randomUUID() : 'seed-3',
    title: 'The Case for Curated Scrolling',
    url: '',
    notes:
      'Podcast episode summary. Keep an eye out for that section on daily digest habits.',
    tags: ['habits'],
    status: 'done',
    pinned: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const statusWeight: Record<ReadingStatus, number> = {
  queued: 0,
  reading: 1,
  done: 2
};

type SortOption = 'recent' | 'az';

export default function HomePage() {
  const [items, setItems] = useState<ReadingItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<ReadingStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [query, setQuery] = useState('');
  const [formValues, setFormValues] = useState({
    title: '',
    url: '',
    notes: '',
    tags: '',
    status: 'queued' as ReadingStatus,
    pinned: false
  });
  const [online, setOnline] = useState(true);
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    setOnline(navigator.onLine);
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: ReadingItem[] = JSON.parse(stored);
        setItems(parsed);
      } else {
        setItems(seedItems);
      }
    } catch (error) {
      console.error('Failed to load reading list from storage', error);
      setItems(seedItems);
    }

    hydratedRef.current = true;

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !hydratedRef.current) {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const byFilter =
      statusFilter === 'all'
        ? items
        : items.filter((item) => item.status === statusFilter);

    const bySearch = normalizedQuery
      ? byFilter.filter((item) => {
          const haystack = `${item.title} ${item.url} ${item.notes} ${item.tags.join(' ')}`.toLowerCase();
          return haystack.includes(normalizedQuery);
        })
      : byFilter;

    const sorted = [...bySearch].sort((a, b) => {
      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }

      if (sortBy === 'az') {
        return a.title.localeCompare(b.title);
      }

      const statusComparison = statusWeight[a.status] - statusWeight[b.status];
      if (statusComparison !== 0) {
        return statusComparison;
      }

      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return sorted;
  }, [items, statusFilter, query, sortBy]);

  const listMetaText =
    filteredItems.length === 0
      ? 'Nothing here yet — add something! ✨'
      : `${filteredItems.length} item${filteredItems.length === 1 ? '' : 's'} saved`;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedTitle = formValues.title.trim();
    if (!trimmedTitle) {
      return;
    }

    const now = new Date().toISOString();

    const newItem: ReadingItem = {
      id: createId(),
      title: trimmedTitle,
      url: formValues.url.trim(),
      notes: formValues.notes.trim(),
      tags: formValues.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      status: formValues.status,
      pinned: formValues.pinned,
      createdAt: now,
      updatedAt: now
    };

    setItems((prev) => [newItem, ...prev]);

    setFormValues({
      title: '',
      url: '',
      notes: '',
      tags: '',
      status: 'queued',
      pinned: false
    });
  };

  const cycleStatus = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) {
          return item;
        }
        const nextStatus: Record<ReadingStatus, ReadingStatus> = {
          queued: 'reading',
          reading: 'done',
          done: 'queued'
        };
        const updatedStatus = nextStatus[item.status];
        return {
          ...item,
          status: updatedStatus,
          updatedAt: new Date().toISOString()
        };
      })
    );
  };

  const togglePinned = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              pinned: !item.pinned,
              updatedAt: new Date().toISOString()
            }
          : item
      )
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const duplicateItem = (id: string) => {
    const target = items.find((item) => item.id === id);
    if (!target) {
      return;
    }
    const now = new Date().toISOString();
    const duplicated: ReadingItem = {
      ...target,
      id: createId(),
      pinned: false,
      status: 'queued',
      createdAt: now,
      updatedAt: now
    };
    setItems((prev) => [duplicated, ...prev]);
  };

  return (
    <main className="app-shell">
      <section className="hero">
        <h1>PocketShelf</h1>
        <p>
          Capture articles, podcasts, and threads into a lightweight queue that stays
          with you even when the network disappears. Built for small screens and quiet
          focus.
        </p>
        <span className={`status-pill ${online ? 'online' : 'offline'}`}>
          <span
            className="status-dot"
            style={{
              backgroundColor: online ? '#4ade80' : '#f87171'
            }}
          />
          {online ? 'Synced for offline use' : 'Offline mode — changes stored locally'}
        </span>
      </section>

      <section className="card">
        <h2>Add something to read</h2>
        <form onSubmit={handleSubmit} className="input-grid">
          <div className="field">
            <label htmlFor="title">Title *</label>
            <input
              id="title"
              name="title"
              placeholder="Focus-boosting reading list rituals"
              value={formValues.title}
              onChange={(event) =>
                setFormValues((prev) => ({ ...prev, title: event.target.value }))
              }
              required
            />
          </div>

          <div className="field">
            <label htmlFor="url">Link</label>
            <input
              id="url"
              name="url"
              type="url"
              placeholder="https://"
              value={formValues.url}
              onChange={(event) =>
                setFormValues((prev) => ({ ...prev, url: event.target.value }))
              }
            />
          </div>

          <div className="field">
            <label htmlFor="notes">Notes</label>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              placeholder="Drop a quick why this matters, or what to pull out…"
              value={formValues.notes}
              onChange={(event) =>
                setFormValues((prev) => ({ ...prev, notes: event.target.value }))
              }
            />
          </div>

          <div className="field">
            <label htmlFor="tags">Tags</label>
            <input
              id="tags"
              name="tags"
              placeholder="focus, strategy"
              value={formValues.tags}
              onChange={(event) =>
                setFormValues((prev) => ({ ...prev, tags: event.target.value }))
              }
            />
          </div>

          <div className="field">
            <label htmlFor="status">Status</label>
            <select
              id="status"
              name="status"
              value={formValues.status}
              onChange={(event) =>
                setFormValues((prev) => ({
                  ...prev,
                  status: event.target.value as ReadingStatus
                }))
              }
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <label className="chip" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={formValues.pinned}
              onChange={(event) =>
                setFormValues((prev) => ({ ...prev, pinned: event.target.checked }))
              }
              style={{ display: 'none' }}
            />
            {formValues.pinned ? '📌 Pin when saved' : 'Pin to top?'}
          </label>

          <button className="btn-primary" type="submit">
            Save to PocketShelf
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Your queue</h2>
        <div className="filters">
          <input
            className="search-input"
            placeholder="Search title, tags, or notes"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />

          <div className="filter-buttons">
            <button
              type="button"
              className={`chip ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All
            </button>
            {statusOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`chip ${statusFilter === option.value ? 'active' : ''}`}
                onClick={() => setStatusFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="filter-buttons">
            <button
              type="button"
              className={`chip ${sortBy === 'recent' ? 'active' : ''}`}
              onClick={() => setSortBy('recent')}
            >
              Recently touched
            </button>
            <button
              type="button"
              className={`chip ${sortBy === 'az' ? 'active' : ''}`}
              onClick={() => setSortBy('az')}
            >
              A → Z
            </button>
          </div>
        </div>

        <div className="list-meta">{listMetaText}</div>

        <ul className="reading-list">
          {filteredItems.length === 0 && (
            <li className="empty-state">
              Your offline shelf is clear. Capture a link or an idea to get started.
            </li>
          )}

          {filteredItems.map((item) => (
            <li className="reading-item" key={item.id}>
              <div className="item-header">
                <p className="item-title">{item.title}</p>
                {item.url ? (
                  <a
                    className="item-url"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.url}
                  </a>
                ) : (
                  <span className="item-url">No link — saved for the idea.</span>
                )}
              </div>

              {item.notes && <p className="item-notes">{item.notes}</p>}

              <div className="item-footer">
                <span
                  className="pill"
                  style={{ backgroundColor: statusBadgeColor[item.status] }}
                >
                  {statusOptions.find((option) => option.value === item.status)?.label ??
                    item.status}
                </span>
                <span className="pill">
                  Added {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(item.createdAt))}
                </span>
                {item.pinned && <span className="pill">📌 Pinned</span>}
              </div>

              {item.tags.length > 0 && (
                <div className="tag-list">
                  {item.tags.map((tag) => (
                    <span className="tag" key={`${item.id}-${tag}`}>
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="item-actions">
                <button className="button-ghost" type="button" onClick={() => cycleStatus(item.id)}>
                  Move to {getNextStatusLabel(item.status)}
                </button>
                <button className="button-ghost" type="button" onClick={() => togglePinned(item.id)}>
                  {item.pinned ? 'Unpin' : 'Pin'}
                </button>
                <button className="button-ghost" type="button" onClick={() => duplicateItem(item.id)}>
                  Duplicate
                </button>
                <button className="button-ghost" type="button" onClick={() => removeItem(item.id)}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

function getNextStatusLabel(status: ReadingStatus): string {
  switch (status) {
    case 'queued':
      return 'In progress';
    case 'reading':
      return 'Finished';
    case 'done':
      return 'Up next';
    default:
      return 'Next';
  }
}
