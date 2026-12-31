import { useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { CONTENT_MODE } from '@/lib/backend';
import { saveMemberAvatar } from '@/lib/memberWorkspace';
import { useMemberWorkspace } from './memberContext';

export default function ProfilePhotoEditor() {
  const { user } = useAuth();
  const { avatar, avatarError, loading, error, refresh } = useMemberWorkspace();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const save = async (file: File | null) => {
    if (!user || busy) return;
    setBusy(true);
    setNotice('');
    try {
      await saveMemberAvatar(user, file);
      await refresh();
      setNotice(file ? 'Photo enregistrée.' : 'Photo supprimée.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div id="member-profile" className="flex flex-col gap-3">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Choisir une photo de profil"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void save(file);
        }}
        disabled={busy || loading || !!error}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy || loading || !!error}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--space-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--space-primary)] disabled:opacity-50"
      >
        <Camera size={16} />
        {busy
          ? 'Traitement…'
          : avatar
            ? 'Changer ma photo'
            : 'Ajouter ma photo'}
      </button>
      {(avatar || avatarError) && (
        <button
          type="button"
          disabled={busy || loading || !!error}
          onClick={() => {
            if (window.confirm('Supprimer votre photo de profil ?'))
              void save(null);
          }}
          className="inline-flex items-center justify-center gap-2 text-xs text-red-700 disabled:opacity-50"
        >
          <Trash2 size={14} />
          Supprimer ma photo
        </button>
      )}
      <p className="text-center text-xs leading-relaxed text-slate-500">
        JPG, PNG ou WebP · 5 Mo maximum. Photo recadrée au centre.
        {CONTENT_MODE === 'local'
          ? ' Enregistrée uniquement dans ce navigateur.'
          : ''}
      </p>
      {avatarError && (
        <p role="status" className="text-xs text-amber-800">
          {avatarError}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-slate-700">
          {notice}
        </p>
      )}
    </div>
  );
}
