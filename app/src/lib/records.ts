import type { Rec } from './storage.types';

/**
 * De um registro excluído só fica o id, que avisa os outros aparelhos da exclusão.
 * Nome, CPF, endereço e compras são apagados.
 */
export const eraseDeleted = <R extends Pick<Rec, 'id' | 'data' | 'deleted'>>(r: R): R =>
  r.deleted ? { ...r, data: { id: r.id } } : r;

export const hasLeftovers = (r: Pick<Rec, 'data' | 'deleted'>) => r.deleted && Object.keys(r.data as object).length > 1;

/**
 * Tira os clientes de exemplo das versões antigas, com todos os cartões deles.
 * Uma cidade de exemplo só fica se a pessoa cadastrou um cliente de verdade nela.
 */
export function dropExamples(list: Rec[]): Rec[] {
  const example = (id: string) => id.startsWith('demo-');
  const used = new Set(
    list.filter((r) => r.kind === 'customer' && !r.deleted && !example(r.id)).map((r) => (r.data as { cityId: string }).cityId),
  );
  return list
    .filter((r) => {
      if (r.kind === 'city' && used.has(r.id)) return true;
      if (r.kind === 'card' && !r.deleted && example((r.data as { customerId: string }).customerId)) return false;
      return !example(r.id);
    })
    .map((r) => (example(r.id) ? { ...r, dirty: true } : r));
}
