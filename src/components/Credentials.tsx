import { useState } from 'react';

interface Props {
  email: string;
  password: string;
  onEmail: (value: string) => void;
  onPassword: (value: string) => void;
  isNew?: boolean;
  minLength?: number;
}

export default function Credentials({ email, password, onEmail, onPassword, isNew, minLength }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <label className="label">Correo
        <input className="field mt-1.5" type="email" autoComplete="username" required value={email} onChange={(event) => onEmail(event.target.value)} />
      </label>
      <label className="label">Contraseña
        <input className="field mt-1.5" type={visible ? 'text' : 'password'} autoComplete={isNew ? 'new-password' : 'current-password'}
          required minLength={minLength} value={password} onChange={(event) => onPassword(event.target.value)} />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-4" checked={visible} onChange={(event) => setVisible(event.target.checked)} />
        Mostrar contraseña
      </label>
    </>
  );
}
