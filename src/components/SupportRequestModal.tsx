import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Loader2, Paperclip, Send, X } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { SUPPORT_COPY } from '@/lib/supportRequestCopy';
import {
  SUPPORT_ACCEPT,
  SUPPORT_ADMIN_EMAIL,
  validateSupportFields,
  validateSupportFile,
  type SupportAttachment,
} from '@/lib/supportRequest.mjs';

const inputClass =
  'mt-2 w-full rounded-xl border border-[#115334]/25 bg-white px-4 py-3 text-base text-[#173e2a] outline-none focus:border-[#115334] focus:ring-2 focus:ring-[#115334]/20 disabled:opacity-60';

async function encodeAttachment(file: File): Promise<SupportAttachment> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (validateSupportFile(file, bytes)) throw new Error('invalid_file');
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return {
    name: file.name,
    type: file.type,
    size: file.size,
    content: btoa(binary),
  };
}

export default function SupportRequestModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const { lang } = useLanguage();
  const copy = SUPPORT_COPY[lang];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [requestId] = useState(() => crypto.randomUUID());
  const [fields, setFields] = useState({
    name: '',
    email: '',
    phone: '',
    message: '',
    website: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const dirty =
    Object.values(fields).some((value) => value.length > 0) || Boolean(file);
  const errorMessage = Object.prototype.hasOwnProperty.call(copy.errors, error)
    ? copy.errors[error as keyof typeof copy.errors]
    : copy.errors.network;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  useEffect(() => {
    if (success) successRef.current?.focus();
  }, [success]);
  useEffect(() => {
    if (!dirty || success) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, success]);

  const close = () => {
    if (busyRef.current) return;
    if (!success && dirty && !window.confirm(copy.leave)) return;
    onClose();
  };
  const trapFocus = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return;
    const elements = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled):not([type="hidden"]), textarea:not(:disabled), [tabindex="0"]',
      ),
    ).filter((element) => element.offsetParent !== null);
    const index = elements.indexOf(document.activeElement as HTMLElement);
    const target =
      event.shiftKey && index <= 0
        ? elements[elements.length - 1]
        : !event.shiftKey && (index < 0 || index === elements.length - 1)
          ? elements[0]
          : null;
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };
  const changeFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    setError('');
    if (next && validateSupportFile(next)) {
      setFile(null);
      event.target.value = '';
      setError('invalid_file');
      return;
    }
    setFile(next);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busyRef.current || success) return;
    setError('');
    const checked = validateSupportFields({
      ...fields,
      requestId,
    });
    if (checked.error) {
      setError(checked.error);
      return;
    }
    busyRef.current = true;
    setSending(true);
    try {
      const attachment = file ? await encodeAttachment(file) : undefined;
      const response = await fetch('/api/support-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          ...checked.value,
          ...(attachment ? { attachment } : {}),
        }),
        signal: AbortSignal.timeout(35000),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        setError(typeof result.code === 'string' ? result.code : 'network');
        return;
      }
      setFields({ name: '', email: '', phone: '', message: '', website: '' });
      setFile(null);
      formRef.current?.reset();
      setSuccess(true);
    } catch (error) {
      setError(
        error instanceof Error && error.message === 'invalid_file'
          ? 'invalid_file'
          : 'network',
      );
    } finally {
      busyRef.current = false;
      setSending(false);
    }
  };

  return createPortal(
    <dialog
      onKeyDown={trapFocus}
      ref={dialogRef}
      lang={lang}
      aria-labelledby="support-request-title"
      aria-describedby="support-request-intro"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl bg-[#F9F4EC] p-0 text-[#115334] shadow-2xl backdrop:bg-black/65"
      style={{ fontFamily: "'Instrument Sans', sans-serif" }}
    >
      <div className="p-5 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em]">
              Amour Solidarité Mondial
            </p>
            <h2
              id="support-request-title"
              className="mt-3 text-3xl font-bold sm:text-4xl"
              style={{ fontFamily: "'Averia Serif Libre', serif" }}
            >
              {copy.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={sending}
            aria-label={copy.close}
            className="rounded-full p-2 hover:bg-[#115334]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115334] disabled:opacity-40"
          >
            <X aria-hidden="true" size={24} />
          </button>
        </header>
        <p
          id="support-request-intro"
          className="mt-3 text-sm leading-relaxed text-[#173e2a]/80"
        >
          {copy.intro}
        </p>
        <p className="mt-3 break-words text-sm">
          {copy.destination}{' '}
          <a className="underline" href={`mailto:${SUPPORT_ADMIN_EMAIL}`}>
            {SUPPORT_ADMIN_EMAIL}
          </a>
        </p>
        {success ? (
          <div
            ref={successRef}
            role="status"
            tabIndex={-1}
            className="mt-6 rounded-2xl border border-[#115334]/20 bg-white p-6 outline-none"
          >
            <CheckCircle2 aria-hidden="true" className="mb-3" size={32} />
            <p className="leading-relaxed">{copy.success}</p>
            <button
              type="button"
              onClick={close}
              className="mt-6 rounded-xl bg-[#115334] px-6 py-3 font-semibold text-white"
            >
              {copy.close}
            </button>
          </div>
        ) : (
          <form
            ref={formRef}
            onSubmit={submit}
            aria-label={copy.title}
            aria-busy={sending}
            className="mt-6 space-y-5"
          >
            {error && (
              <div
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm leading-relaxed text-red-900 outline-none"
              >
                {errorMessage}
              </div>
            )}
            <fieldset disabled={sending} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                {(['name', 'email', 'phone'] as const).map((field) => (
                  <label
                    key={field}
                    className={`block text-sm font-semibold ${field === 'name' ? 'sm:col-span-2' : ''}`}
                  >
                    {copy[field]} <span aria-hidden="true">*</span>
                    <input
                      name={field}
                      autoComplete={field === 'phone' ? 'tel' : field}
                      type={
                        field === 'name'
                          ? 'text'
                          : field === 'phone'
                            ? 'tel'
                            : 'email'
                      }
                      required
                      minLength={field === 'name' ? 2 : undefined}
                      maxLength={
                        field === 'name' ? 120 : field === 'email' ? 254 : 32
                      }
                      value={fields[field]}
                      onChange={(event) =>
                        setFields((prev) => ({
                          ...prev,
                          [field]: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                ))}
              </div>
              <label className="block text-sm font-semibold">
                {copy.message} <span aria-hidden="true">*</span>
                <textarea
                  name="message"
                  required
                  minLength={10}
                  maxLength={5000}
                  rows={5}
                  value={fields.message}
                  onChange={(event) =>
                    setFields((prev) => ({
                      ...prev,
                      message: event.target.value,
                    }))
                  }
                  aria-describedby="support-message-hint"
                  className={`${inputClass} resize-y`}
                />
              </label>
              <p
                id="support-message-hint"
                className="!mt-2 text-xs text-[#173e2a]/75"
              >
                {copy.messageHint}
              </p>
              <div>
                <label
                  className="block text-sm font-semibold"
                  htmlFor="support-attachment"
                >
                  <Paperclip
                    aria-hidden="true"
                    className="mr-2 inline"
                    size={16}
                  />
                  {copy.attachment}
                </label>
                <input
                  ref={fileRef}
                  id="support-attachment"
                  name="attachment"
                  type="file"
                  accept={SUPPORT_ACCEPT}
                  onChange={changeFile}
                  aria-describedby="support-file-hint"
                  className={`${inputClass} text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#115334]/10 file:px-3 file:py-2 file:text-[#115334]`}
                />
                <p
                  id="support-file-hint"
                  className="mt-2 text-xs leading-relaxed text-[#173e2a]/75"
                >
                  {copy.fileHint}
                </p>
                {file && (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      if (fileRef.current) fileRef.current.value = '';
                    }}
                    className="mt-2 text-sm underline"
                  >
                    {copy.remove}
                  </button>
                )}
              </div>
              <div hidden aria-hidden="true">
                <label>
                  Website
                  <input
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={fields.website}
                    onChange={(event) =>
                      setFields((prev) => ({
                        ...prev,
                        website: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>
            </fieldset>
            <p className="text-xs leading-relaxed text-[#173e2a]/75">
              {copy.privacy}
            </p>
            <div className="flex flex-wrap justify-end gap-3 border-t border-[#115334]/15 pt-5">
              <button
                type="button"
                disabled={sending}
                onClick={close}
                className="rounded-xl border border-[#115334]/25 px-5 py-3 font-semibold disabled:opacity-50"
              >
                {copy.close}
              </button>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#115334] px-6 py-3 font-semibold text-white hover:bg-[#0d4326] disabled:cursor-wait disabled:opacity-60"
              >
                {sending ? (
                  <Loader2
                    aria-hidden="true"
                    className="animate-spin"
                    size={18}
                  />
                ) : (
                  <Send aria-hidden="true" size={18} />
                )}
                {sending ? copy.sending : copy.send}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
