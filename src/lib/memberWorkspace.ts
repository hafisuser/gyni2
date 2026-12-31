import type { AppUser } from '@/auth/AuthContext';
import { CONTENT_MODE, getBackendClient } from './backend';

export const MEMBER_CHANGED = 'asm-member-workspace-changed';
export const MEMBER_STORAGE_KEY = 'asm-member-workspace-v1';
export interface MemberMessage {
  id: string;
  owner_id: string;
  owner_name: string;
  sender_id: string;
  sender_name: string;
  sender_role: 'participant' | 'donateur' | 'commercial' | 'admin';
  body: string;
  created_at: string;
}
export interface MemberNotification {
  id: string;
  owner_id: string;
  message_id: string;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
}
export interface MemberSnapshot {
  avatarError?: string;
  avatar: string | null;
  messages: MemberMessage[];
  notifications: MemberNotification[];
}
interface LocalWorkspace {
  version: 1;
  avatars: Record<string, string>;
  messages: MemberMessage[];
  notifications: MemberNotification[];
}
const empty = (): LocalWorkspace => ({
  version: 1,
  avatars: {},
  messages: [],
  notifications: [],
});
function local(): LocalWorkspace {
  const raw = localStorage.getItem(MEMBER_STORAGE_KEY);
  if (!raw) return empty();
  const value = JSON.parse(raw);
  if (
    value?.version !== 1 ||
    !value.avatars ||
    typeof value.avatars !== 'object' ||
    Array.isArray(value.avatars) ||
    !Array.isArray(value.messages) ||
    !Array.isArray(value.notifications) ||
    !value.messages.every(
      (message: MemberMessage) =>
        message &&
        [
          'id',
          'owner_id',
          'owner_name',
          'sender_id',
          'sender_name',
          'body',
          'created_at',
        ].every(
          (field) => typeof message[field as keyof MemberMessage] === 'string',
        ) &&
        ['participant', 'donateur', 'commercial', 'admin'].includes(
          message.sender_role,
        ) &&
        message.body.length <= 4000 &&
        Number.isFinite(Date.parse(message.created_at)),
    ) ||
    !value.notifications.every(
      (notification: MemberNotification) =>
        notification &&
        ['id', 'owner_id', 'message_id', 'title', 'body', 'created_at'].every(
          (field) =>
            typeof notification[field as keyof MemberNotification] === 'string',
        ) &&
        (notification.read_at === null ||
          typeof notification.read_at === 'string') &&
        Number.isFinite(Date.parse(notification.created_at)),
    )
  )
    throw new Error('Les données locales de votre espace sont illisibles.');
  return value;
}
function write(value: LocalWorkspace) {
  localStorage.setItem(MEMBER_STORAGE_KEY, JSON.stringify(value));
  changed();
}
function changed() {
  window.dispatchEvent(new Event(MEMBER_CHANGED));
}
function participantOrAdmin(user: AppUser) {
  if (!['participant', 'donateur', 'commercial', 'admin'].includes(user.space))
    throw new Error(
      'Accès réservé aux participants, donateurs, commerciaux et à l’administration.',
    );
}
export function validateMessage(body: string): string {
  const text = body.trim();
  if (!text || text.length > 4000)
    throw new Error('Votre message doit contenir de 1 à 4 000 caractères.');
  return text;
}
export function unreadNotifications(
  notifications: MemberNotification[],
): number {
  return notifications.filter((n) => !n.read_at).length;
}
export function safeAvatar(data: unknown): data is string {
  return (
    typeof data === 'string' &&
    data.length <= 300000 &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(data)
  );
}
async function readPages<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const records: T[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await fetchPage(from, from + 499);
    if (error)
      throw new Error(
        'Impossible de charger la messagerie ou les notifications. Vérifiez la connexion et les migrations Supabase.',
      );
    records.push(...(data ?? []));
    if ((data?.length ?? 0) < 500) return records;
  }
}
export async function loadMemberWorkspace(
  user: AppUser,
): Promise<MemberSnapshot> {
  participantOrAdmin(user);
  if (CONTENT_MODE === 'local') {
    const data = local();
    return {
      avatar: safeAvatar(data.avatars[user.id]) ? data.avatars[user.id] : null,
      messages: data.messages
        .filter((m) => user.space === 'admin' || m.owner_id === user.id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      notifications:
        user.space === 'admin'
          ? []
          : data.notifications
              .filter((n) => n.owner_id === user.id)
              .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    };
  }
  const client = getBackendClient();
  const [messages, notifications, profile] = await Promise.all([
    readPages<MemberMessage>((from, to) => {
      let query = client
        .from('member_messages')
        .select('*')
        .order('created_at')
        .order('id');
      if (user.space !== 'admin') query = query.eq('owner_id', user.id);
      return query.range(from, to);
    }),
    user.space === 'admin'
      ? Promise.resolve([] as MemberNotification[])
      : readPages<MemberNotification>((from, to) =>
          client
            .from('member_notifications')
            .select('*')
            .eq('owner_id', user.id)
            .order('created_at', { ascending: false })
            .order('id')
            .range(from, to),
        ),
    client
      .from('member_profiles')
      .select('avatar_path')
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);
  if (profile.error)
    throw new Error(
      'Impossible de charger le profil. Vérifiez la connexion et les migrations Supabase.',
    );
  let avatar: string | null = null;
  let avatarError = '';
  if (profile.data?.avatar_path) {
    const { data, error } = await client.storage
      .from('profile-photos')
      .createSignedUrl(profile.data.avatar_path, 3600);
    if (error)
      avatarError =
        'Photo de profil indisponible. Vous pouvez la remplacer ou la supprimer.';
    else avatar = data.signedUrl;
  }
  return {
    avatar,
    avatarError,
    messages,
    notifications,
  };
}
export async function sendMemberMessage(
  user: AppUser,
  body: string,
  recipient?: { id: string; name: string },
): Promise<void> {
  participantOrAdmin(user);
  const text = validateMessage(body);
  if (user.space === 'admin' && !recipient?.id)
    throw new Error('Sélectionnez une conversation.');
  const owner_id = user.space === 'admin' ? recipient!.id : user.id;
  const owner_name =
    (user.space === 'admin' ? recipient!.name : user.name).slice(0, 200) ||
    'Participant';
  const message: MemberMessage = {
    id: crypto.randomUUID(),
    owner_id,
    owner_name,
    sender_id: user.id,
    sender_name: user.name.slice(0, 200) || 'Compte ASM',
    sender_role:
      user.space === 'admin'
        ? 'admin'
        : user.space === 'commercial'
          ? 'commercial'
          : user.space === 'donateur'
            ? 'donateur'
            : 'participant',
    body: text,
    created_at: new Date().toISOString(),
  };
  if (CONTENT_MODE === 'local') {
    const data = local();
    data.messages.push(message);
    if (user.space === 'admin')
      data.notifications.push({
        id: crypto.randomUUID(),
        owner_id,
        message_id: message.id,
        title: 'Réponse de l’administration',
        body: text.slice(0, 180),
        created_at: message.created_at,
        read_at: null,
      });
    write(data);
  } else {
    const { error } = await getBackendClient()
      .from('member_messages')
      .insert(message);
    if (error)
      throw new Error(
        'Message non envoyé. Vérifiez votre session et votre connexion avant de réessayer.',
      );
    changed();
  }
}
export async function markMemberNotificationsRead(
  user: AppUser,
  ids: string[],
): Promise<void> {
  if (!['participant', 'donateur', 'commercial'].includes(user.space))
    throw new Error('Accès refusé.');
  if (!ids.length) return;
  if (CONTENT_MODE === 'local') {
    const data = local();
    data.notifications = data.notifications.map((n) =>
      n.owner_id === user.id && ids.includes(n.id)
        ? { ...n, read_at: n.read_at ?? new Date().toISOString() }
        : n,
    );
    write(data);
  } else {
    const { error } = await getBackendClient()
      .from('member_notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('owner_id', user.id)
      .in('id', ids)
      .is('read_at', null);
    if (error)
      throw new Error('Impossible de marquer les notifications comme lues.');
    changed();
  }
}
/** Image décodée et réencodée par le navigateur : pas de SVG ni de métadonnées source. */
export async function prepareAvatar(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Choisissez une image JPG, PNG ou WebP.');
  if (!file.size || file.size > 5 * 1024 * 1024)
    throw new Error('La photo doit peser au maximum 5 Mo.');
  if (typeof createImageBitmap !== 'function')
    throw new Error(
      'Votre navigateur ne permet pas le traitement de cette photo. Utilisez un navigateur récent.',
    );
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Ce fichier n’est pas une image valide.');
  });
  try {
    if (
      bitmap.width > 12000 ||
      bitmap.height > 12000 ||
      bitmap.width * bitmap.height > 40000000
    )
      throw new Error(
        'Image trop grande. Choisissez une photo de moins de 40 mégapixels.',
      );
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Traitement de l’image indisponible.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 256, 256);
    const side = Math.min(bitmap.width, bitmap.height);
    context.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      256,
      256,
    );
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error('Conversion de la photo impossible.')),
        'image/jpeg',
        0.85,
      ),
    );
  } finally {
    bitmap.close();
  }
}
function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Lecture de la photo impossible.'));
    reader.readAsDataURL(blob);
  });
}
export async function saveMemberAvatar(
  user: AppUser,
  file: File | null,
): Promise<void> {
  if (!['participant', 'donateur', 'commercial'].includes(user.space))
    throw new Error('Accès réservé aux membres.');
  const image = file ? await prepareAvatar(file) : null;
  if (CONTENT_MODE === 'local') {
    const data = local();
    if (image) {
      const url = await dataUrl(image);
      if (!safeAvatar(url))
        throw new Error('La photo traitée est trop volumineuse.');
      data.avatars[user.id] = url;
    } else delete data.avatars[user.id];
    write(data);
    return;
  }
  const client = getBackendClient();
  const { data: previous, error: readError } = await client
    .from('member_profiles')
    .select('avatar_path')
    .eq('user_id', user.id)
    .maybeSingle();
  if (readError) throw new Error('Impossible de lire le profil.');
  const path = image ? `${user.id}/${crypto.randomUUID()}.jpg` : null;
  if (image && path) {
    const { error } = await client.storage
      .from('profile-photos')
      .upload(path, image, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error('Téléversement de la photo impossible.');
  }
  const { error } = await client
    .from('member_profiles')
    .upsert({ user_id: user.id, avatar_path: path }, { onConflict: 'user_id' });
  if (error) {
    if (path)
      await client.storage
        .from('profile-photos')
        .remove([path])
        .catch(() => undefined);
    throw new Error(
      'Photo non enregistrée. Réessayez après vérification de votre session.',
    );
  }
  if (previous?.avatar_path)
    await client.storage
      .from('profile-photos')
      .remove([previous.avatar_path])
      .catch(() => undefined);
  changed();
}

export function memberConversations(messages: MemberMessage[]) {
  const conversations = new Map<
    string,
    { id: string; name: string; last: MemberMessage }
  >();
  for (const message of messages)
    conversations.set(message.owner_id, {
      id: message.owner_id,
      name: message.owner_name,
      last: message,
    });
  return [...conversations.values()].sort((a, b) =>
    b.last.created_at.localeCompare(a.last.created_at),
  );
}
