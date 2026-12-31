import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AuthRequired, Conflict, NotAllowed } from './errors';
import { appDataSchema, defaultData, type DataRepository } from './storage';

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const key = import.meta.env.PUBLIC_SUPABASE_KEY as string | undefined;

export function isSecretKey(value: string): boolean {
  if (value.startsWith('sb_secret_')) return true;
  try {
    const payload = value.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(payload)) as { role?: string }).role === 'service_role';
  } catch {
    return false;
  }
}

export const isCloud = Boolean(url && key);

let instance: SupabaseClient | null = null;

export function client(): SupabaseClient {
  if (isSecretKey(key!)) throw new NotAllowed('secret-key');
  instance ??= createClient(url!, key!, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: localStorage,
      storageKey: 'ie-home-auth',
    },
  });
  return instance;
}

let revision = 0;

async function requireMember(): Promise<void> {
  const { data } = await client().auth.getSession();
  if (!data.session) throw new AuthRequired();
  const check = await client().rpc('ie_is_member');
  if (check.error) throw check.error;
  if (check.data !== true) throw new NotAllowed('member');
}

export const cloudRepository: DataRepository = {
  async load() {
    await requireMember();
    const { data, error } = await client().from('ie_data').select('data, revision').eq('id', 1).maybeSingle();
    if (error) throw error;
    revision = data ? Number(data.revision) : 0;
    return { data: data ? appDataSchema.parse(data.data) : defaultData(), recovered: false };
  },
  async save(next) {
    const row = { id: 1, data: next, revision: revision + 1, updated_at: new Date().toISOString() };
    const table = client().from('ie_data');
    const result = revision === 0
      ? await table.insert(row).select('revision')
      : await table.update(row).eq('id', 1).eq('revision', revision).select('revision');
    if (result.error) {
      if (result.error.code === '23505') throw new Conflict();
      throw result.error;
    }
    if (result.data.length === 0) throw new Conflict();
    revision = row.revision;
  },
};

export async function signIn(email: string, password: string): Promise<boolean> {
  const { error } = await client().auth.signInWithPassword({ email, password });
  return !error;
}

export async function signOut(): Promise<void> {
  await client().auth.signOut({ scope: 'local' });
  location.reload();
}
