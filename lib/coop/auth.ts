import 'server-only';
import { cookies } from 'next/headers';
import { getLightSession } from '../auth-session-light';

export interface CoopSessionUser {
  id: string;
  name: string;
  imageUrl: string | null;
}

export async function requireCoopUser(): Promise<CoopSessionUser | null> {
  const cookieStore = await cookies();
  const session = await getLightSession(cookieStore);
  if (!session?.user?.id) {
    return null;
  }

  const u = session.user;
  const fullName = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
  const displayName = fullName || u.name || u.email?.split('@')[0] || 'Player';

  return {
    id: String(u.id),
    name: displayName,
    imageUrl: u.imageUrl || u.image || null,
  };
}
