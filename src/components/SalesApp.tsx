import { Sales } from './SettingsApp';
import { useStore } from './useStore';
import { Loading } from './ui';

export default function SalesApp() {
  const { data, error, update } = useStore();
  if (!data) return <Loading error={error} />;
  return <Sales data={data} update={update} />;
}
