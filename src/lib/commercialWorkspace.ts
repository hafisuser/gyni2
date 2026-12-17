import type { AppUser } from '@/auth/AuthContext';
import { CONTENT_MODE, getBackendClient } from './backend';

export const COMMERCIAL_CHANGED = 'asm-commercial-changed';
export const COMMERCIAL_KEY = 'asm-commercial-v1';
export const COMMERCIAL_STAGES = {
  prospecting: 'Prospection',
  proposal: 'Proposition',
  negotiation: 'Négociation',
  signed: 'Signé',
  lost: 'Perdu',
} as const;
export interface CommercialContact {
  id: string;
  owner_id: string;
  organization: string;
  contact_name: string;
  email: string;
  phone: string;
  sector: string;
  amount: number;
  stage: keyof typeof COMMERCIAL_STAGES;
  notes: string;
  next_followup: string | null;
  signed_on: string | null;
  revision: number;
  created_at: string;
  updated_at: string;
}
export interface CommercialGoal {
  owner_id: string;
  month: string;
  amount: number;
  revision: number;
}
export interface CommercialSnapshot {
  contacts: CommercialContact[];
  goals: CommercialGoal[];
}
export function currentMonth(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
}
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function validDay(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    !value.startsWith('0000') &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
function money(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1000000000 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.0001
  );
}
export function validateCommercialContact(value: CommercialContact) {
  if (
    !value ||
    typeof value !== 'object' ||
    typeof value.id !== 'string' ||
    !value.id ||
    typeof value.owner_id !== 'string' ||
    !value.owner_id
  )
    throw new Error('Identifiant ou propriétaire invalide.');
  for (const key of [
    'organization',
    'contact_name',
    'email',
    'phone',
    'sector',
    'notes',
  ] as const)
    if (
      typeof value[key] !== 'string' ||
      value[key].length > (key === 'notes' ? 4000 : 200)
    )
      throw new Error('Les champs sont trop longs ou invalides.');
  if (!value.organization.trim())
    throw new Error('Le nom de la structure est obligatoire.');
  if (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email))
    throw new Error('Adresse e-mail invalide.');
  if (
    !money(value.amount) ||
    !Object.hasOwnProperty.call(COMMERCIAL_STAGES, value.stage)
  )
    throw new Error('Montant ou étape invalide.');
  if (value.next_followup !== null && !validDay(value.next_followup))
    throw new Error('Date de relance invalide.');
  if (value.signed_on !== null && !validDay(value.signed_on))
    throw new Error('Date de signature invalide.');
  if ((value.stage === 'signed') !== !!value.signed_on)
    throw new Error(
      'Une date de signature est obligatoire uniquement pour une opportunité signée.',
    );
  if (
    !Number.isSafeInteger(value.revision) ||
    value.revision < 1 ||
    !Number.isFinite(Date.parse(value.created_at)) ||
    !Number.isFinite(Date.parse(value.updated_at))
  )
    throw new Error('Version ou horodatage invalide.');
}
export function validateCommercialGoal(goal: CommercialGoal) {
  if (
    !goal ||
    typeof goal.owner_id !== 'string' ||
    !goal.owner_id ||
    !validDay(goal.month) ||
    !goal.month.endsWith('-01') ||
    !money(goal.amount) ||
    goal.amount <= 0 ||
    !Number.isSafeInteger(goal.revision) ||
    goal.revision < 1
  )
    throw new Error(
      'Renseignez un mois valide et un objectif positif, avec deux décimales au maximum.',
    );
}
function access(user: AppUser) {
  if (user.space !== 'commercial')
    throw new Error('Accès réservé au compte commercial.');
}
function readLocal(): CommercialSnapshot {
  const raw = localStorage.getItem(COMMERCIAL_KEY);
  if (!raw) return { contacts: [], goals: [] };
  const parsed = JSON.parse(raw);
  if (
    parsed.version !== 1 ||
    !Array.isArray(parsed.contacts) ||
    !Array.isArray(parsed.goals)
  )
    throw new Error('Les données commerciales locales sont illisibles.');
  const ids = new Set<string>();
  for (const contact of parsed.contacts) {
    validateCommercialContact(contact);
    if (ids.has(contact.id))
      throw new Error('Identifiant commercial dupliqué.');
    ids.add(contact.id);
  }
  const months = new Set<string>();
  for (const goal of parsed.goals) {
    validateCommercialGoal(goal);
    const key = `${goal.owner_id}:${goal.month}`;
    if (months.has(key)) throw new Error('Objectif dupliqué.');
    months.add(key);
  }
  return parsed;
}
function notify() {
  window.dispatchEvent(new Event(COMMERCIAL_CHANGED));
}
function writeLocal(data: CommercialSnapshot) {
  localStorage.setItem(COMMERCIAL_KEY, JSON.stringify({ version: 1, ...data }));
  notify();
}
async function remoteRows(table: string, owner: string) {
  const records = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await getBackendClient()
      .from(table)
      .select('*')
      .eq('owner_id', owner)
      .order(table === 'commercial_contacts' ? 'id' : 'month')
      .range(from, from + 499);
    if (error)
      throw new Error(
        'Chargement commercial impossible. Vérifiez votre session, la connexion et les migrations Supabase.',
      );
    records.push(...(data ?? []));
    if ((data?.length ?? 0) < 500) return records;
  }
}
export async function loadCommercialWorkspace(
  user: AppUser,
): Promise<CommercialSnapshot> {
  access(user);
  if (CONTENT_MODE === 'local') {
    const data = readLocal();
    return {
      contacts: data.contacts
        .filter((c) => c.owner_id === user.id)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
      goals: data.goals.filter((g) => g.owner_id === user.id),
    };
  }
  const [rows, goals] = await Promise.all([
    remoteRows('commercial_contacts', user.id),
    remoteRows('commercial_goals', user.id),
  ]);
  const contacts = rows.map((row) => ({
    ...row,
    amount: Number(row.amount),
  })) as CommercialContact[];
  const normalizedGoals = goals.map((row) => ({
    ...row,
    amount: Number(row.amount),
  })) as CommercialGoal[];
  contacts.forEach(validateCommercialContact);
  normalizedGoals.forEach(validateCommercialGoal);
  return { contacts, goals: normalizedGoals };
}
export function newCommercialContact(userId: string): CommercialContact {
  const date = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    owner_id: userId,
    organization: '',
    contact_name: '',
    email: '',
    phone: '',
    sector: '',
    amount: 0,
    stage: 'prospecting',
    notes: '',
    next_followup: null,
    signed_on: null,
    revision: 1,
    created_at: date,
    updated_at: date,
  };
}
export async function saveCommercialContact(
  user: AppUser,
  item: CommercialContact,
  expectedRevision: number | null,
) {
  access(user);
  if (item.owner_id !== user.id)
    throw new Error('Vous ne pouvez modifier que vos propres contacts.');
  validateCommercialContact(item);
  if (CONTENT_MODE === 'local') {
    const data = readLocal(),
      current = data.contacts.find((c) => c.id === item.id);
    if (
      expectedRevision === null
        ? !!current
        : !current ||
          current.owner_id !== user.id ||
          current.revision !== expectedRevision
    )
      throw new Error('Ce contact a changé. Actualisez avant de réessayer.');
    const next = {
      ...item,
      revision: (expectedRevision ?? 0) + 1,
      created_at: current?.created_at ?? item.created_at,
      updated_at: new Date().toISOString(),
    };
    writeLocal({
      ...data,
      contacts: current
        ? data.contacts.map((c) => (c.id === item.id ? next : c))
        : [...data.contacts, next],
    });
  } else {
    const { id, owner_id } = item;
    const fields = {
      organization: item.organization,
      contact_name: item.contact_name,
      email: item.email,
      phone: item.phone,
      sector: item.sector,
      amount: item.amount,
      stage: item.stage,
      notes: item.notes,
      next_followup: item.next_followup,
      signed_on: item.signed_on,
    };
    const table = getBackendClient().from('commercial_contacts');
    const result =
      expectedRevision === null
        ? await table
            .insert({ ...fields, id, owner_id, revision: 1 })
            .select('id')
        : await table
            .update({ ...fields, revision: expectedRevision + 1 })
            .eq('id', id)
            .eq('owner_id', user.id)
            .eq('revision', expectedRevision)
            .select('id');
    if (result.error)
      throw new Error(
        'Contact non enregistré. Vérifiez vos droits et votre connexion.',
      );
    if (result.data?.length !== 1)
      throw new Error(
        'Ce contact a changé ou a été supprimé. Actualisez avant de réessayer.',
      );
    notify();
  }
}
export async function deleteCommercialContact(
  user: AppUser,
  id: string,
  revision: number,
) {
  access(user);
  if (CONTENT_MODE === 'local') {
    const data = readLocal(),
      current = data.contacts.find(
        (c) => c.id === id && c.owner_id === user.id,
      );
    if (!current || current.revision !== revision)
      throw new Error('Ce contact a changé ou a été supprimé.');
    writeLocal({ ...data, contacts: data.contacts.filter((c) => c.id !== id) });
  } else {
    const { data, error } = await getBackendClient()
      .from('commercial_contacts')
      .delete()
      .eq('id', id)
      .eq('owner_id', user.id)
      .eq('revision', revision)
      .select('id');
    if (error)
      throw new Error('Suppression refusée ou connexion indisponible.');
    if (data?.length !== 1)
      throw new Error('Ce contact a changé ou a été supprimé.');
    notify();
  }
}
export async function saveCommercialGoal(
  user: AppUser,
  month: string,
  amount: number,
  revision: number | null,
) {
  access(user);
  const goal = {
    owner_id: user.id,
    month,
    amount,
    revision: (revision ?? 0) + 1,
  };
  validateCommercialGoal(goal);
  if (CONTENT_MODE === 'local') {
    const data = readLocal(),
      existing = data.goals.find(
        (g) => g.owner_id === user.id && g.month === month,
      );
    if (
      revision === null
        ? !!existing
        : !existing || existing.revision !== revision
    )
      throw new Error('Cet objectif a changé. Actualisez avant de réessayer.');
    writeLocal({
      ...data,
      goals: existing
        ? data.goals.map((g) =>
            g.owner_id === user.id && g.month === month ? goal : g,
          )
        : [...data.goals, goal],
    });
  } else {
    const table = getBackendClient().from('commercial_goals');
    const result =
      revision === null
        ? await table.insert(goal).select('month')
        : await table
            .update({ amount, revision: revision + 1 })
            .eq('owner_id', user.id)
            .eq('month', month)
            .eq('revision', revision)
            .select('month');
    if (result.error)
      throw new Error(
        'Objectif non enregistré. Vérifiez votre connexion et vos droits.',
      );
    if (result.data?.length !== 1)
      throw new Error('Cet objectif a changé. Actualisez avant de réessayer.');
    notify();
  }
}
export function commercialSummary(
  contacts: CommercialContact[],
  month = currentMonth(),
  today = localDay(),
) {
  const open = contacts.filter((c) => !['signed', 'lost'].includes(c.stage)),
    signed = contacts.filter((c) => c.stage === 'signed');
  const sum = (rows: CommercialContact[]) =>
    Math.round(rows.reduce((total, c) => total + c.amount, 0) * 100) / 100;
  return {
    count: contacts.length,
    signedCount: signed.length,
    openCount: open.length,
    pipeline: sum(open),
    signed: sum(signed),
    signedMonth: sum(
      signed.filter((c) => c.signed_on?.slice(0, 7) === month.slice(0, 7)),
    ),
    due: open.filter((c) => c.next_followup && c.next_followup <= today).length,
  };
}
export function commercialContactsCsv(contacts: CommercialContact[]) {
  const cell = (value: string) =>
    `"${(/^[\s\uFEFF]*[=+@-]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
  const rows = [
    [
      'Structure',
      'Contact',
      'Email',
      'Téléphone',
      'Secteur',
      'Étape',
      'Valeur estimée EUR',
      'Relance',
      'Signature',
    ],
  ];
  for (const c of contacts)
    rows.push([
      c.organization,
      c.contact_name,
      c.email,
      c.phone,
      c.sector,
      COMMERCIAL_STAGES[c.stage],
      c.amount.toFixed(2).replace('.', ','),
      c.next_followup ?? '',
      c.signed_on ?? '',
    ]);
  return '\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n');
}
