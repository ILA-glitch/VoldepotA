import React, { useState } from 'react';
import { Heart, MessageSquare, Pencil, Plus, Send, Shirt } from 'lucide-react';
import {
  BULGE_OPTIONS,
  SHIRT_CATALOG,
  SHIRT_MAP,
} from '../data/characterAppearance';
import { TransparentActor } from './TransparentActor';
import type {
  BandMemberId,
  BandProfile,
  BulgeSizeId,
  CharacterAppearance,
  FeedPost,
  ShirtId,
} from '../types/game';

interface ProfilesViewProps {
  profiles: Record<BandMemberId, BandProfile>;
  posts: FeedPost[];
  activeMember: BandMemberId;
  memberAppearance: Record<BandMemberId, CharacterAppearance>;
  onUpdateAppearance: (id: BandMemberId, patch: Partial<CharacterAppearance>) => void;
  onSelectMember: (id: BandMemberId) => void;
  onUpdateProfile: (id: BandMemberId, patch: Partial<BandProfile>) => void;
  onPublishPost: (authorId: BandMemberId, text: string, tag: string) => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, authorLabel: string, text: string) => void;
}

const ACCENT_MAP: Record<BandProfile['accentColor'], { border: string; button: string; text: string }> = {
  crimson: {
    border: 'border-red-500/40',
    button: 'bg-red-600 hover:bg-red-500 text-white',
    text: 'text-red-400',
  },
  amber: {
    border: 'border-amber-500/40',
    button: 'bg-amber-600 hover:bg-amber-500 text-zinc-950',
    text: 'text-amber-400',
  },
  emerald: {
    border: 'border-emerald-500/40',
    button: 'bg-emerald-600 hover:bg-emerald-500 text-zinc-950',
    text: 'text-emerald-400',
  },
  slate: {
    border: 'border-slate-400/40',
    button: 'bg-slate-200 hover:bg-white text-slate-950',
    text: 'text-slate-300',
  },
};

export const ProfilesView: React.FC<ProfilesViewProps> = ({
  profiles,
  posts,
  activeMember,
  memberAppearance,
  onUpdateAppearance,
  onSelectMember,
  onUpdateProfile,
  onPublishPost,
  onToggleLike,
  onAddComment,
}) => {
  const profile = profiles[activeMember];
  const appearance = memberAppearance[activeMember];
  const accent = ACCENT_MAP[profile.accentColor];

  const [isEditing, setIsEditing] = useState(false);
  const [draftBio, setDraftBio] = useState(profile.bio);
  const [draftMood, setDraftMood] = useState(profile.currentMood);
  const [draftAlbum, setDraftAlbum] = useState(profile.favoriteSlayerAlbum);
  const [draftAccent, setDraftAccent] = useState<BandProfile['accentColor']>(profile.accentColor);

  const [newPostText, setNewPostText] = useState('');
  const [newPostTag, setNewPostTag] = useState('Diario Thrash');
  const [feedFilter, setFeedFilter] = useState<'all' | BandMemberId>('all');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const startEditing = () => {
    setDraftBio(profile.bio);
    setDraftMood(profile.currentMood);
    setDraftAlbum(profile.favoriteSlayerAlbum);
    setDraftAccent(profile.accentColor);
    setIsEditing(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(activeMember, {
      bio: draftBio.trim() || profile.bio,
      currentMood: draftMood.trim() || profile.currentMood,
      favoriteSlayerAlbum: draftAlbum.trim() || profile.favoriteSlayerAlbum,
      accentColor: draftAccent,
    });
    setIsEditing(false);
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostText.trim()) return;
    onPublishPost(activeMember, newPostText.trim(), newPostTag.trim() || 'VolldepotA');
    setNewPostText('');
  };

  const visiblePosts = feedFilter === 'all' ? posts : posts.filter((p) => p.authorId === feedFilter);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Member Selector & Profile Customizer */}
      <section className={`lg:col-span-5 bg-[#141720] border ${accent.border} rounded-lg p-5 space-y-5`}>
        <div>
          <h2 className="font-display text-2xl text-white">Perfil del Grupo</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Elige a Iker, Oihan o Ibon (Boni) para personalizar su perfil y publicar en el feed.
          </p>
        </div>

        {/* Member Switcher */}
        <div className="grid grid-cols-3 gap-2 p-1 bg-[#0B0D12] rounded-lg border border-white/10">
          {(['iker', 'oihan', 'boni'] as BandMemberId[]).map((id) => {
            const isActive = activeMember === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectMember(id);
                  setIsEditing(false);
                }}
                className={`py-2 px-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {id === 'iker' ? 'Iker' : id === 'oihan' ? 'Oihan' : 'Ibon (Boni)'}
              </button>
            );
          })}
        </div>

        {/* Active Member Summary with Realistic Photo */}
        <div className="space-y-4 pt-2 border-t border-white/10">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <TransparentActor
                src={profile.avatarUrl}
                alt={profile.name}
                shirtId={appearance.shirtId}
                bulgeSize={appearance.bulgeSize}
                className="w-24 h-32 rounded-md object-contain object-bottom bg-[#0B0D12] border border-white/15 shrink-0"
              />
              <div>
                <h3 className="text-lg font-bold text-white">{profile.name}</h3>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400 mt-0.5">
                  <span className={accent.text}>{profile.nickname}</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile.instrument}</span>
                </div>
                <div className="text-[11px] text-amber-300 mt-1">
                  {SHIRT_MAP[appearance.shirtId].shortLabel} · Paquete{' '}
                  {BULGE_OPTIONS.find((b) => b.id === appearance.bulgeSize)?.label ?? 'Normal'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={isEditing ? () => setIsEditing(false) : startEditing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-800 hover:bg-zinc-700 rounded border border-white/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              {isEditing ? 'Cerrar' : 'Editar'}
            </button>
          </div>

          {!isEditing ? (
            <div className="space-y-3 text-sm">
              <p className="text-zinc-300 leading-relaxed">{profile.bio}</p>

              {/* Quick Outfit & Figure Controls */}
              <div className="p-3 rounded-lg bg-[#0B0D12] border border-white/10 space-y-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <Shirt className="w-3.5 h-3.5 text-red-400" />
                  <span>Camiseta y Pantalón de {profile.name}</span>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Camiseta</label>
                  <select
                    aria-label={`Camiseta de ${profile.name}`}
                    value={appearance.shirtId}
                    onChange={(e) =>
                      onUpdateAppearance(activeMember, { shirtId: e.target.value as ShirtId })
                    }
                    className="w-full bg-[#141720] border border-white/15 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-red-500 cursor-pointer"
                  >
                    {SHIRT_CATALOG.map((shirt) => (
                      <option key={shirt.id} value={shirt.id}>
                        {shirt.label} ({shirt.ownerLabel})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Tamaño del paquete en el pantalón
                  </label>
                  <div className="grid grid-cols-5 gap-1">
                    {BULGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateAppearance(activeMember, { bulgeSize: opt.id as BulgeSizeId })
                        }
                        className={`py-1 px-1 text-[11px] rounded border transition-colors cursor-pointer ${
                          appearance.bulgeSize === opt.id
                            ? 'bg-red-600 text-white border-red-400 font-semibold'
                            : 'bg-[#141720] text-zinc-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-white/10 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Estado actual</span>
                  <span className="text-zinc-100 font-medium text-right">{profile.currentMood}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Disco de Slayer</span>
                  <span className="text-amber-300 font-medium text-right">{profile.favoriteSlayerAlbum}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Según él</span>
                  <span className="text-zinc-200 text-right">{profile.skillClaim}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Realidad</span>
                  <span className="text-red-300 text-right">{profile.realityCheck}</span>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Biografía</label>
                <textarea
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  rows={3}
                  className="w-full bg-[#0B0D12] border border-white/15 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Estado actual</label>
                <input
                  type="text"
                  value={draftMood}
                  onChange={(e) => setDraftMood(e.target.value)}
                  className="w-full bg-[#0B0D12] border border-white/15 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Álbum favorito de Slayer</label>
                <input
                  type="text"
                  value={draftAlbum}
                  onChange={(e) => setDraftAlbum(e.target.value)}
                  className="w-full bg-[#0B0D12] border border-white/15 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Color del feed</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['crimson', 'amber', 'emerald', 'slate'] as BandProfile['accentColor'][]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDraftAccent(c)}
                      className={`py-1.5 text-xs rounded border cursor-pointer ${
                        draftAccent === c
                          ? 'bg-zinc-200 text-zinc-950 border-white font-semibold'
                          : 'bg-[#0B0D12] text-zinc-300 border-white/15'
                      }`}
                    >
                      {c === 'crimson' ? 'Rojo' : c === 'amber' ? 'Ámbar' : c === 'emerald' ? 'Verde' : 'Acero'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 text-xs font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer ${accent.button}`}
                >
                  Guardar cambios
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Right Column: Feed Composer & Posts */}
      <section className="lg:col-span-7 space-y-5">
        <form onSubmit={handleCreatePost} className="bg-[#141720] border border-white/10 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl text-white">Publicar como {profile.name}</h2>
            <span className="text-xs text-zinc-400">{profile.nickname}</span>
          </div>
          <textarea
            value={newPostText}
            onChange={(e) => setNewPostText(e.target.value)}
            placeholder="Cuenta qué pasa en Deusto, critica un disco de Queen o presume de riff..."
            rows={2}
            className="w-full bg-[#0B0D12] border border-white/15 rounded px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={newPostTag}
              onChange={(e) => setNewPostTag(e.target.value)}
              placeholder="Etiqueta del post"
              className="w-48 bg-[#0B0D12] border border-white/15 rounded px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-red-500"
            />
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer ${accent.button}`}
            >
              <Plus className="w-3.5 h-3.5" />
              Publicar
            </button>
          </div>
        </form>

        {/* Filter Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
          <span className="text-xs font-medium text-zinc-400">Muro del Campus</span>
          <div className="flex items-center gap-1 bg-[#141720] p-1 rounded border border-white/10">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'iker', label: 'Iker' },
                { id: 'oihan', label: 'Oihan' },
                { id: 'boni', label: 'Boni' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFeedFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  feedFilter === tab.id ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Feed Posts */}
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const author = profiles[post.authorId];
            const draft = commentDrafts[post.id] ?? '';
            return (
              <article key={post.id} className="bg-[#141720] border border-white/10 rounded-lg p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <TransparentActor
                    src={author.avatarUrl}
                    alt={author.name}
                    className="w-10 h-10 rounded-full object-cover object-top bg-[#0B0D12] border border-white/15 shrink-0"
                  />
                  <div>
                    <div className="text-sm font-semibold text-white">{author.name}</div>
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span>{author.nickname}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.tag}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.timestamp}</span>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-zinc-200 leading-relaxed">{post.text}</p>

                <div className="flex items-center gap-6 pt-2 border-t border-white/10 text-xs text-zinc-400">
                  <button
                    type="button"
                    onClick={() => onToggleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer ${
                      post.likedByMe ? 'text-red-400 font-semibold' : ''
                    }`}
                  >
                    <Heart className="w-3.5 h-3.5" />
                    <span className="font-mono-tab">{post.likes}</span>
                  </button>
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span className="font-mono-tab">{post.comments.length} comentarios</span>
                  </span>
                </div>

                {post.comments.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    {post.comments.map((cm) => (
                      <div key={cm.id} className="text-xs text-zinc-300 leading-relaxed">
                        <span className="font-semibold text-amber-300">{cm.author}</span>{' '}
                        <span className="text-zinc-500">{cm.handle} · {cm.timestamp}:</span>{' '}
                        <span>{cm.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    onAddComment(post.id, profile.name, draft.trim());
                    setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                    placeholder={`Comentar como ${profile.name}...`}
                    className="flex-1 bg-[#0B0D12] border border-white/10 rounded px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar comentario"
                    className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded border border-white/10 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
