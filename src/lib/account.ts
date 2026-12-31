import { client } from './cloud';

export interface Invite {
  token: string;
  expires_at: string;
}

export interface Member {
  user_id: string;
  email: string;
  role: 'owner' | 'partner';
  display_name: string;
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(name, args);
  if (error) throw error;
  return data as T;
}

export const getRole = () => call<Member['role'] | null>('ie_my_role');
export const getInvite = () => call<Invite | null>('ie_get_invite');
export const createInvite = (hours: number) => call<Invite>('ie_create_invite', { p_hours: hours });
export const revokeInvite = () => call<null>('ie_revoke_invite');
export const checkInvite = (token: string) => call<boolean>('ie_check_invite', { p_token: token });
export const listMembers = () => call<Member[]>('ie_list_members');
export const removeMember = (userId: string) => call<null>('ie_remove_member', { p_user: userId });
export const setMemberName = (userId: string, displayName: string) => call<null>('ie_set_member_name', {
  p_user: userId,
  p_name: displayName,
});
export const myName = () => call<string | null>('ie_my_name');
export const listActivityLogs = () => call<Array<{
  id: string;
  actor_name: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  description: string;
  created_at: string;
}>>('ie_list_activity_logs');
export const logActivity = (action: string, entityType: string, entityId: string, description: string) =>
  call<null>('ie_log_activity', { p_action: action, p_entity_type: entityType, p_entity_id: entityId, p_description: description });

export async function currentActor(): Promise<string> {
  try {
    const { data } = await client().auth.getSession();
    if (!data.session) return 'Local';
    const name = await myName();
    return name || 'Usuario';
  } catch {
    return 'Usuario';
  }
}

export type SignUpResult =
  | 'signed-in'
  | 'confirm-email'
  | 'exists'
  | 'weak-password'
  | { status: 'failed'; message: string };

export async function signUp(email: string, password: string, token: string): Promise<SignUpResult> {
  const { data, error } = await client().auth.signUp({
    email,
    password,
    options: { data: { invite_token: token } },
  });
  if (error) {
    if (error.code === 'user_already_exists') return 'exists';
    return error.code === 'weak_password'
      ? 'weak-password'
      : { status: 'failed', message: error.message || 'Error desconocido de autenticación' };
  }
  return data.session ? 'signed-in' : 'confirm-email';
}
