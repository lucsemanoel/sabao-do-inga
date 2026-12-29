import { router } from 'expo-router';
import { useState } from 'react';
import { normalize, type City } from '../lib/domain';
import { getData, newId, write } from '../lib/store';
import { color } from '../lib/theme';
import { Btn, Field, Sheet, T } from './ui';

function CityForm({ city, onClose }: { city?: City; onClose: () => void }) {
  const [name, setName] = useState(city?.name ?? '');
  const [error, setError] = useState('');
  const save = () => {
    const clean = name.trim();
    if (!clean) return setError('Escreva o nome da cidade.');
    const same = getData().cities.find((c) => c.id !== city?.id && normalize(c.name) === normalize(clean));
    if (same) return setError(`${same.name} já está na lista.`);
    const data = { id: city?.id ?? newId(), name: clean };
    write({ kind: 'city', data });
    onClose();
    if (!city) router.push(`/cidade/${data.id}`);
  };
  return (
    <>
      <Field label="Nome da cidade" value={name} onChangeText={setName} autoFocus autoCapitalize="words" onSubmitEditing={save} />
      {!!error && <T v="small" c={color.red}>{error}</T>}
      <Btn title="Salvar cidade" onPress={save} />
    </>
  );
}

export const CitySheet = ({ open, onClose, city }: { open: boolean; onClose: () => void; city?: City }) => (
  <Sheet open={open} onClose={onClose} title={city ? 'Editar cidade' : 'Nova cidade'}>
    <CityForm city={city} onClose={onClose} />
  </Sheet>
);
