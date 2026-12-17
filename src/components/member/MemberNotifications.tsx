import { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { CONTENT_MODE } from '@/lib/backend';
import {
  markMemberNotificationsRead,
  unreadNotifications,
} from '@/lib/memberWorkspace';
import { useMemberWorkspace } from './memberContext';

export default function MemberNotifications() {
  const { user } = useAuth();
  const { notifications, loading, error, refresh } = useMemberWorkspace();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const count = unreadNotifications(notifications);
  const mark = async (ids: string[]) => {
    if (!user || busy) return;
    setBusy(true);
    setNotice('');
    try {
      await markMemberNotificationsRead(user, ids);
      await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Mise à jour impossible.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      id="member-notifications"
      aria-labelledby="member-notifications-heading"
      className="dashboard-card scroll-mt-40 rounded-[20px] border border-[#EEF0F6] bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <h2
          id="member-notifications-heading"
          className="flex items-center gap-2 text-lg font-bold text-slate-900"
        >
          <Bell size={19} />
          Notifications{' '}
          <span className="rounded-full bg-[var(--space-soft)] px-2 py-0.5 text-xs text-[var(--space-primary)]">
            {count} non lue{count > 1 ? 's' : ''}
          </span>
        </h2>
        {count > 0 && (
          <button
            type="button"
            disabled={busy || !!error}
            onClick={() =>
              void mark(
                notifications.filter((n) => !n.read_at).map((n) => n.id),
              )
            }
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--space-primary)] disabled:opacity-50"
          >
            <CheckCheck size={15} />
            Tout marquer comme lu
          </button>
        )}
      </div>
      <p className="mb-4 text-xs leading-relaxed text-slate-500">
        Les réponses de l’admin apparaissent ici.
        {CONTENT_MODE === 'local'
          ? ' Mode local : aucun e-mail, push ou notification sur un autre appareil.'
          : ' Notifications dans l’espace uniquement, sans e-mail ni push.'}
      </p>
      {error && (
        <p role="alert" className="mb-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status" className="text-sm">
          Chargement…
        </p>
      ) : !notifications.length ? (
        <p className="text-sm text-slate-500">
          Aucune notification pour le moment. Vous serez averti ici lorsque
          l’admin vous répondra.
        </p>
      ) : (
        <ul className="flex max-h-[420px] flex-col gap-3 overflow-y-auto">
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className={`rounded-xl border p-3 ${notification.read_at ? 'border-slate-100' : 'border-green-200 bg-[var(--space-soft)]'}`}
            >
              <p className="text-sm font-semibold text-slate-900">
                {notification.title}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600">
                {notification.body}
              </p>
              <time
                dateTime={notification.created_at}
                className="mt-2 block text-[11px] text-slate-500"
              >
                {new Date(notification.created_at).toLocaleString('fr-FR')}
              </time>
              <div className="mt-3 flex flex-wrap gap-3">
                <a
                  href={`#message-${notification.message_id}`}
                  onClick={() => {
                    if (!notification.read_at) void mark([notification.id]);
                  }}
                  className="text-xs font-semibold text-[var(--space-primary)] underline"
                >
                  Lire la réponse
                </a>
                {!notification.read_at && (
                  <button
                    type="button"
                    disabled={busy || !!error}
                    onClick={() => void mark([notification.id])}
                    className="text-xs text-slate-600 underline disabled:opacity-50"
                  >
                    Marquer comme lue
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {notice && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {notice}
        </p>
      )}
    </section>
  );
}
