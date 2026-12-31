import { useEffect, useState } from 'react';
import { checkInvite, signUp } from '../lib/account';
import { isCloud } from '../lib/cloud';
import { isToken, MIN_PASSWORD } from '../lib/invites';
import Credentials from './Credentials';
import { Notice } from './ui';

type Status = 'checking' | 'ready' | 'invalid' | 'offline' | 'confirm';

const INVALID = 'Este link no es válido: ya se usó, venció o fue anulado. Pedile uno nuevo a quien te invitó.';

export default function RegisterApp() {
  const [token] = useState(() => new URLSearchParams(location.search).get('id') ?? '');
  const [status, setStatus] = useState<Status>('checking');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isCloud || !isToken(token)) {
      setStatus('invalid');
      return;
    }
    checkInvite(token)
      .then((valid) => setStatus(valid ? 'ready' : 'invalid'))
      .catch(() => setStatus('offline'));
  }, [token]);

  const submit = async (event: { preventDefault(): void }) => {
    event.preventDefault();
    setError('');
    if (password.length < MIN_PASSWORD) {
      setError(`La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    setBusy(true);
    try {
      const result = await signUp(email.trim(), password, token);
      if (result === 'signed-in') location.replace('/');
      else if (result === 'confirm-email') setStatus('confirm');
      else if (result === 'exists') setError('Ese correo ya tiene una cuenta. Ingresá desde la calculadora o usá otro.');
      else if (result === 'weak-password') setError('La contraseña es demasiado débil. Usá una más larga, con letras y números.');
      else if (typeof result === 'object' && result.status === 'failed') {
        setError(`No se pudo crear la cuenta: ${result.message}`);
      } else if (!(await checkInvite(token))) setStatus('invalid');
      else setError('No se pudo crear la cuenta. Revisar el correo y el link de invitación.');
    } catch {
      setError('No se pudo conectar. Revisar la conexión e intentar de nuevo.');
    }
    setBusy(false);
  };

  if (status === 'checking') return <p className="text-muted">Comprobando el link…</p>;
  if (status === 'invalid') return <Notice tone="danger">{INVALID}</Notice>;
  if (status === 'offline') return <Notice tone="danger">No se pudo comprobar el link. Revisar la conexión y recargar la página.</Notice>;
  if (status === 'confirm') return <Notice>Cuenta creada. Revisá tu correo para confirmarla y después ingresá a la calculadora.</Notice>;

  return (
    <form className="panel mx-auto max-w-sm space-y-4" onSubmit={(event) => void submit(event)}>
      <h2 className="text-lg font-semibold">Crear tu cuenta de IE Home</h2>
      <Credentials email={email} password={password} onEmail={setEmail} onPassword={setPassword} isNew minLength={MIN_PASSWORD} />
      {error && <Notice tone="danger">{error}</Notice>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Creando cuenta…' : 'Crear cuenta'}</button>
    </form>
  );
}
