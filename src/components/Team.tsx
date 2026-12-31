import { useCallback, useEffect, useState } from 'react';
import { createInvite, getInvite, getRole, listMembers, removeMember, revokeInvite, setMemberName, type Invite, type Member } from '../lib/account';
import { inviteLink, isLocalAddress } from '../lib/invites';
import { Notice, Select } from './ui';

const siteUrl = import.meta.env.PUBLIC_SITE_URL as string | undefined;

export default function Team() {
  const [owner, setOwner] = useState(false);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [hours, setHours] = useState('24');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');
  const [editingName, setEditingName] = useState('');
  const [nameDraft, setNameDraft] = useState('');

  const refresh = useCallback(async () => {
    if ((await getRole()) !== 'owner') return;
    setOwner(true);
    const [nextInvite, nextMembers] = await Promise.all([getInvite(), listMembers()]);
    setInvite(nextInvite);
    setMembers(nextMembers);
  }, []);

  const run = async (task: () => Promise<unknown>, done = '') => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await task();
      await refresh();
      setMessage(done);
    } catch {
      setError('No se pudo completar. Revisar la conexión y que el SQL esté actualizado.');
    }
    setBusy(false);
  };

  useEffect(() => {
    const reload = () => void refresh().catch(() => setError('No se pudieron cargar las invitaciones.'));
    reload();
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [refresh]);

  if (!owner) return error ? <Notice tone="danger">{error}</Notice> : null;

  const link = invite ? inviteLink(siteUrl || location.origin, invite.token) : '';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage('Link copiado.');
    } catch {
      setMessage('Seleccioná el link y copialo manualmente.');
    }
  };

  return (
    <section className="panel space-y-4">
      <div>
        <h2 className="font-semibold">Invitar socio</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">El link sirve para crear una sola cuenta. Al generar uno nuevo, el anterior deja de funcionar.</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-40">
          <Select label="Vence en" value={hours} onChange={setHours}>
            <option value="1">1 hora</option>
            <option value="24">24 horas</option>
            <option value="72">3 días</option>
            <option value="168">7 días</option>
          </Select>
        </div>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void run(() => createInvite(Number(hours)))}>Generar link</button>
      </div>
      {invite && (
        <div className="space-y-2">
          <input className="field" readOnly aria-label="Link de registro" value={link} onFocus={(event) => event.target.select()} />
          <p className="text-sm text-muted">Vence el {new Date(invite.expires_at).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}.</p>
          {isLocalAddress(link) && <Notice tone="warn">Este link apunta a tu computadora y tu socio no lo va a poder abrir. Publicá la app y completá PUBLIC_SITE_URL.</Notice>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => void copy()}>Copiar link</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void run(revokeInvite, 'Link anulado.')}>Anular link</button>
          </div>
        </div>
      )}
      {message && <Notice>{message}</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}
      <ul className="divide-y divide-line border-t border-line">
        {members.map((member) => (
          <li key={member.user_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0 flex-1">
                {editingName === member.user_id ? (
                  <div className="flex max-w-sm flex-col gap-2 sm:flex-row">
                    <input
                      className="field"
                      maxLength={40}
                      aria-label={`Nombre de ${member.email}`}
                      value={nameDraft}
                      onChange={(event) => setNameDraft(event.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!nameDraft.trim()}
                      onClick={() => void run(async () => {
                        await setMemberName(member.user_id, nameDraft);
                        setEditingName('');
                      }, 'Nombre actualizado.')}
                    >Guardar</button>
                    <button type="button" className="btn btn-secondary" onClick={() => setEditingName('')}>Cancelar</button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      className="text-left font-semibold underline decoration-line underline-offset-2"
                      onClick={() => {
                        setEditingName(member.user_id);
                        setNameDraft(member.display_name || (member.role === 'owner' ? 'Eze' : 'Isaac'));
                      }}
                    >{member.display_name || (member.role === 'owner' ? 'Eze' : 'Isaac')}</button>
                    <span className="block break-all text-sm text-muted">{member.email}</span>
                    <span className="block text-xs text-muted">{member.role === 'owner' ? 'Dueño' : 'Socio'}</span>
                  </>
                )}
              </div>
            {member.role === 'partner' && (pending === member.user_id ? (
              <span className="flex gap-2">
                <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void run(() => removeMember(member.user_id), 'Cuenta eliminada.')}>Confirmar</button>
                <button type="button" className="btn btn-secondary" onClick={() => setPending('')}>Cancelar</button>
              </span>
            ) : (
              <button type="button" className="btn btn-danger" onClick={() => setPending(member.user_id)}>Eliminar cuenta</button>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
