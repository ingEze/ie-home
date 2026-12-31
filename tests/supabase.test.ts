import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { isSecretKey } from '../src/lib/cloud';
import { mergeData } from '../src/lib/merge';
import { defaultData } from '../src/lib/storage';

const db = new PGlite();

const OWNER = '11111111-1111-4111-8111-111111111111';
const PARTNER = '22222222-2222-4222-8222-222222222222';

async function as(user: string | null, sql: string) {
  await db.exec('reset role');
  await db.query("select set_config('test.uid', $1, false)", [user ?? '']);
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`);
  return db.query<Record<string, unknown>>(sql);
}

async function admin(sql: string) {
  await db.exec('reset role');
  return db.query<Record<string, unknown>>(sql);
}

const register = (id: string, email: string, token?: string) =>
  admin(`insert into auth.users values ('${id}', '${email}', '${JSON.stringify(token ? { invite_token: token } : {})}')`);

const invite = async () =>
  ((await as(OWNER, 'select public.ie_create_invite(24) as v')).rows[0]!.v as { token: string }).token;

const members = async () => (await admin('select * from public.ie_members')).rows.length;

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text unique, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  const schema = readFileSync('supabase/schema.sql', 'utf8');
  await db.exec(schema);
  await register(OWNER, 'dueno@iehome.test');
  await db.exec("select public.ie_set_owner('Dueno@iehome.test')");
  await db.exec(schema);
}, 30_000);

describe('invitaciones', () => {
  it('no permite cuentas sin link o con uno inventado', async () => {
    await expect(register(PARTNER, 'x@iehome.test')).rejects.toThrow('invite_required');
    await expect(register(PARTNER, 'x@iehome.test', PARTNER)).rejects.toThrow('invite_invalid');
    await expect(register(PARTNER, 'x@iehome.test', 'cualquiera')).rejects.toThrow('invite_required');
  });
  it('rechaza un link vencido', async () => {
    const token = await invite();
    await admin("update public.ie_invites set expires_at = now() - interval '1 minute'");
    await expect(register(PARTNER, 'x@iehome.test', token)).rejects.toThrow('invite_invalid');
  });
  it('rechaza un link anulado o reemplazado', async () => {
    const old = await invite();
    const current = await invite();
    expect((await as(null, `select public.ie_check_invite('${old}') as v`)).rows[0]!.v).toBe(false);
    expect((await as(null, `select public.ie_check_invite('${current}') as v`)).rows[0]!.v).toBe(true);
    await as(OWNER, 'select public.ie_revoke_invite()');
    await expect(register(PARTNER, 'x@iehome.test', current)).rejects.toThrow('invite_invalid');
  });
  it('sirve una sola vez', async () => {
    const token = await invite();
    await register(PARTNER, 'socio@iehome.test', token);
    expect(await members()).toBe(2);
    expect((await admin('select * from public.ie_invites')).rows).toHaveLength(0);
    await expect(register('33333333-3333-4333-8333-333333333333', 'otro@iehome.test', token)).rejects.toThrow('invite_invalid');
  });
});

describe('permisos', () => {
  it('solo el dueño administra invitaciones y cuentas', async () => {
    for (const sql of ['select public.ie_create_invite(24)', 'select public.ie_get_invite()', 'select * from public.ie_list_members()', `select public.ie_remove_member('${OWNER}')`]) {
      await expect(as(PARTNER, sql)).rejects.toThrow('owner_only');
      await expect(as(null, sql)).rejects.toThrow('permission denied');
    }
    await expect(as(PARTNER, "select public.ie_set_owner('socio@iehome.test')")).rejects.toThrow('permission denied');
    await expect(as(PARTNER, "update public.ie_members set role = 'owner'")).rejects.toThrow('permission denied');
    await expect(as(OWNER, 'select * from public.ie_invites')).rejects.toThrow('permission denied');
  });
  it('comparte los datos solo entre miembros', async () => {
    await as(OWNER, "insert into public.ie_data (data) values ('{}')");
    expect((await as(PARTNER, 'select * from public.ie_data')).rows).toHaveLength(1);
    const stranger = '44444444-4444-4444-8444-444444444444';
    expect((await as(stranger, 'select * from public.ie_data')).rows).toHaveLength(0);
    await expect(as(null, 'select * from public.ie_data')).rejects.toThrow();
  });
  it('quita el acceso al eliminar al socio', async () => {
    await as(OWNER, `select public.ie_remove_member('${PARTNER}')`);
    expect(await members()).toBe(1);
    expect((await as(PARTNER, 'select * from public.ie_data')).rows).toHaveLength(0);
  });
});

describe('nube', () => {
  it('detecta claves secretas', () => {
    expect(isSecretKey('sb_secret_abc')).toBe(true);
    expect(isSecretKey(`a.${btoa('{"role":"service_role"}')}.b`)).toBe(true);
    expect(isSecretKey('sb_publishable_abc')).toBe(false);
  });
  it('sube datos locales sin duplicar', () => {
    const local = defaultData();
    local.settings.categories.push({ ...local.settings.categories[0]!, id: 'x', name: 'Jardín' });
    const once = mergeData(defaultData(), local);
    expect(once.settings.categories).toHaveLength(4);
    expect(mergeData(once, local)).toEqual(once);
  });
});
