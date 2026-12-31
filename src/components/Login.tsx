import { useState } from 'react';
import { signIn } from '../lib/cloud';
import Credentials from './Credentials';
import { Notice } from './ui';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: { preventDefault(): void }) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (await signIn(email.trim(), password)) location.replace('/');
      else setError('No se pudo ingresar. Revisar el correo, la contraseña y la conexión.');
    } catch {
      setError('No se pudo conectar. Revisar la configuración de Supabase.');
    }
    setBusy(false);
  };
  return (
    <form className="panel mx-auto max-w-sm space-y-4" onSubmit={(event) => void submit(event)}>
      <h2 className="text-lg font-semibold">Ingresar a IE Home</h2>
      <Credentials email={email} password={password} onEmail={setEmail} onPassword={setPassword} />
      {error && <Notice tone="danger">{error}</Notice>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
    </form>
  );
}
