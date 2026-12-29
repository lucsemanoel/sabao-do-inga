import { Redirect } from 'expo-router';

/** Endereço que não existe mais, como o das abas antigas: abre em Cidades. */
export default function NotFound() {
  return <Redirect href="/" />;
}
