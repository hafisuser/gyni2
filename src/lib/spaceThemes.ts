import type { Space } from '@/auth/AuthContext';

/** Même structure de tableau de bord, identité visuelle distincte par compte. */
export const SPACE_THEMES: Record<
  Space,
  { primary: string; light: string; soft: string }
> = {
  admin: { primary: '#6C5CE7', light: '#A29BFE', soft: '#F0EDFD' },
  participant: { primary: '#166534', light: '#15803D', soft: '#EDF8F0' },
  donateur: { primary: '#BE185D', light: '#DB2777', soft: '#FDF0F6' },
  commercial: { primary: '#1D4ED8', light: '#2563EB', soft: '#EFF5FF' },
};
