import { useState, type FormEvent } from 'react';
import {
  MessageSquare,
  Plus,
  Search,
  Send,
  ThumbsUp,
  X,
} from 'lucide-react';
import { apiRequest, formatShortDate } from '../lib/api';
import type { DiscussionPost } from '../types/portal';

interface DiscussionSectionProps {
  discussions: DiscussionPost[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const CATEGORIES = [
  'All',
  'Energy & Bills Tips',
  'Property & DIY',
  'Schools & Parenting',
  'Motoring & Cars',
  'Local Recommendations',
];

export function DiscussionSection({ discussions, onRefresh, onToast }: DiscussionSectionProps) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(discussions[0]?.id || null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [showNewModal, setShowNewModal] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Energy & Bills Tips');
  const [newBody, setNewBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filtered = discussions.filter((d) => {
    if (activeCategory !== 'All' && d.category !== activeCategory) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return d.title.toLowerCase().includes(q) || d.body.toLowerCase().includes(q);
    }
    return true;
  });

  async function handleUpvote(post: DiscussionPost) {
    await apiRequest(`/api/discussions/${post.id}/upvote`, { method: 'POST' });
    await onRefresh();
  }

  async function handleReply(e: FormEvent, postId: string) {
    e.preventDefault();
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    await apiRequest(`/api/discussions/${postId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: text }),
    });
    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
    await onRefresh();
    onToast('Reply posted to discussion.');
  }

  async function handleCreatePost(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await apiRequest<DiscussionPost>('/api/discussions', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          category: newCategory,
          body: newBody,
        }),
      });
      setShowNewModal(false);
      setNewTitle('');
      setNewBody('');
      setExpandedId(created.id);
      await onRefresh();
      onToast('Discussion thread started.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Neighbourhood Discussion Board</h1>
          <p className="page-subtitle">
            Swap UK energy tariff tips, trade recommendations, school carpools, motoring checklists, and DIY advice with local households.
          </p>
        </div>
        <div className="header-actions">
          <button id="start-discussion-btn" className="btn btn-primary" onClick={() => setShowNewModal(true)}>
            <Plus size={16} /> Start Discussion
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="segmented">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`seg-btn ${activeCategory === cat ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            id="discussion-search"
            className="input"
            placeholder="Search threads..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {filtered.map((post) => {
          const isOpen = expandedId === post.id;
          return (
            <article key={post.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span className="badge badge-brand">{post.category}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                      {post.author} ({post.postcode}) • {formatShortDate(post.createdAt)}
                    </span>
                  </div>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 600 }}>{post.title}</h2>
                </div>
                <button
                  className={`btn btn-sm ${post.upvoted ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => handleUpvote(post)}
                >
                  <ThumbsUp size={14} /> <span className="mono">{post.upvotes}</span>
                </button>
              </div>

              <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>{post.body}</p>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setExpandedId(isOpen ? null : post.id)}
                >
                  <MessageSquare size={14} />
                  {post.replies.length} {post.replies.length === 1 ? 'reply' : 'replies'} • {isOpen ? 'Hide thread' : 'View & reply'}
                </button>
              </div>

              {isOpen && (
                <div
                  style={{
                    borderTop: '1px solid var(--border-hairline)',
                    paddingTop: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  {post.replies.length === 0 ? (
                    <p style={{ fontSize: '0.84rem', color: 'var(--ink-tertiary)' }}>
                      No replies yet — be the first neighbour to chime in.
                    </p>
                  ) : (
                    post.replies.map((rep) => (
                      <div
                        key={rep.id}
                        style={{
                          background: 'var(--bg-subtle)',
                          padding: '12px 14px',
                          borderRadius: 11,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 4 }}>
                          <span style={{ fontWeight: 600 }}>{rep.author}</span>
                          <span style={{ color: 'var(--ink-tertiary)' }}>{formatShortDate(rep.createdAt)}</span>
                        </div>
                        <p style={{ fontSize: '0.88rem', color: 'var(--ink-primary)' }}>{rep.body}</p>
                      </div>
                    ))
                  )}

                  <form
                    onSubmit={(e) => handleReply(e, post.id)}
                    style={{ display: 'flex', gap: 10, alignItems: 'center' }}
                  >
                    <input
                      className="input"
                      placeholder="Write a helpful reply..."
                      value={replyDrafts[post.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                    />
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Send size={14} /> Reply
                    </button>
                  </form>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {showNewModal && (
        <div className="modal-backdrop" onClick={() => setShowNewModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Start a Neighbourhood Discussion</h2>
                <p className="section-meta">Ask for advice, share bill savings, or organise a local group</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowNewModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleCreatePost}>
              <div className="form-field full">
                <label className="field-label" htmlFor="disc-title">Topic Title</label>
                <input
                  id="disc-title"
                  className="input"
                  required
                  placeholder="e.g. Recommendations for loft insulation grants in TW9?"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="disc-cat">Category</label>
                <select id="disc-cat" className="select" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                  {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                    <option key={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="disc-body">Your Post</label>
                <textarea
                  id="disc-body"
                  className="textarea"
                  rows={5}
                  required
                  placeholder="Share details so neighbours can help..."
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowNewModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Posting...' : 'Publish Discussion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
