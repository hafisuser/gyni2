import { useState, type FormEvent } from 'react';
import { Mail, RefreshCw, Send } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { CONTENT_MODE } from '@/lib/backend';
import { sendMemberMessage, memberConversations } from '@/lib/memberWorkspace';
import { useMemberWorkspace } from './memberContext';

export default function MemberMessaging() {
  const { user } = useAuth();
  const { messages, loading, error, refresh } = useMemberWorkspace();
  const [selected, setSelected] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const admin = user?.space === 'admin';
  const conversations = memberConversations(messages);
  const target =
    conversations.find((c) => c.id === selected) ?? conversations[0];
  const thread = admin
    ? messages.filter((m) => m.owner_id === target?.id)
    : messages;
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    setNotice('');
    try {
      await sendMemberMessage(user, body, admin ? target : undefined);
      setBody('');
      await refresh();
      setNotice(
        CONTENT_MODE === 'local'
          ? 'Message enregistré dans ce navigateur. Il est visible dans l’espace admin local, sans envoi sur Internet.'
          : 'Message transmis à la messagerie.',
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Message non envoyé.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      id={admin ? 'admin-messages' : 'member-messages'}
      aria-labelledby="member-messages-heading"
      className="dashboard-card scroll-mt-40 rounded-[20px] border border-[#EEF0F6] bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2
          id="member-messages-heading"
          className="flex items-center gap-2 text-lg font-bold text-slate-900"
        >
          <Mail size={19} />
          {admin ? 'Messagerie membres' : 'Écrire à l’administration'}
        </h2>
        <button
          type="button"
          disabled={busy || loading}
          onClick={() => void refresh()}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={14} />
          Actualiser les messages
        </button>
      </div>
      <p className="mb-4 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
        {CONTENT_MODE === 'local'
          ? 'Mode local : échanges de démonstration entre les comptes de ce navigateur, sur la même adresse du site. Aucun message n’est transmis à ASM sur un autre appareil.'
          : 'Messagerie privée partagée avec l’administration. Actualisation automatique toutes les 30 secondes et au retour sur la page.'}{' '}
        Ne communiquez pas de mot de passe ou de données bancaires.
      </p>
      {error && (
        <p role="alert" className="mb-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status" className="text-sm text-slate-500">
          Chargement des messages…
        </p>
      ) : (
        <>
          {admin && (
            <label className="mb-4 flex flex-col gap-2 text-sm font-medium text-slate-700">
              Conversation
              <select
                value={target?.id ?? ''}
                disabled={busy || !conversations.length}
                onChange={(event) => {
                  setSelected(event.target.value);
                  setBody('');
                  setNotice('');
                }}
                className="min-w-0 rounded-xl border border-slate-300 bg-white p-3"
              >
                {!conversations.length && (
                  <option value="">Aucune conversation</option>
                )}
                {conversations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ·{' '}
                    {c.last.sender_role !== 'admin'
                      ? 'Réponse attendue'
                      : 'Répondu'}
                  </option>
                ))}
              </select>
            </label>
          )}
          <ol
            aria-label="Historique des messages"
            aria-live="polite"
            aria-relevant="additions"
            className="mb-5 flex max-h-[380px] flex-col gap-3 overflow-y-auto rounded-xl bg-slate-50 p-3"
          >
            {!thread.length ? (
              <li className="py-4 text-center text-sm text-slate-500">
                {admin
                  ? 'Les messages des participants, donateurs et commerciaux apparaîtront ici.'
                  : 'Vous n’avez pas encore de message. Écrivez à l’admin ci-dessous.'}
              </li>
            ) : (
              thread.map((message) => (
                <li
                  id={`message-${message.id}`}
                  key={message.id}
                  className={`scroll-mt-40 max-w-full rounded-xl border p-3 text-sm ${message.sender_role === 'admin' ? 'border-violet-100 bg-violet-50' : 'border-slate-200 bg-white'}`}
                >
                  <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {message.sender_role === 'admin'
                        ? 'Administration'
                        : `${message.sender_role === 'commercial' ? 'Commercial' : message.sender_role === 'donateur' ? 'Donateur' : 'Participant'} · ${message.sender_name}`}
                    </span>
                    <time dateTime={message.created_at}>
                      {new Date(message.created_at).toLocaleString('fr-FR')}
                    </time>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-slate-800">
                    {message.body}
                  </p>
                </li>
              ))
            )}
          </ol>
          {(!admin || target) && (
            <form
              onSubmit={send}
              aria-label={
                admin
                  ? 'Répondre au membre'
                  : 'Nouveau message à l’administration'
              }
            >
              <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                {admin ? 'Votre réponse' : 'Votre message'}
                <textarea
                  aria-label={admin ? 'Votre réponse' : 'Votre message'}
                  required
                  maxLength={4000}
                  rows={4}
                  value={body}
                  disabled={busy}
                  onChange={(event) => setBody(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-[var(--space-primary,#6C5CE7)] focus:ring-2 focus:ring-green-100"
                />
              </label>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  {body.length} / 4 000 caractères
                </span>
                <button
                  type="submit"
                  disabled={busy || !!error || !body.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--space-primary,#6C5CE7)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Send size={15} />
                  {busy
                    ? 'Enregistrement…'
                    : admin
                      ? 'Envoyer la réponse'
                      : 'Envoyer le message'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
      {notice && (
        <p role="status" className="mt-4 text-sm text-slate-700">
          {notice}
        </p>
      )}
    </section>
  );
}
