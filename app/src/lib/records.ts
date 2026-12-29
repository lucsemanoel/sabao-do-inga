import type { Rec } from './storage.types';

/**
 * De um registro excluído só fica o id, que avisa os outros aparelhos da exclusão.
 * Nome, CPF, endereço e compras são apagados.
 */
export const eraseDeleted = <R extends Pick<Rec, 'id' | 'data' | 'deleted'>>(r: R): R =>
  r.deleted ? { ...r, data: { id: r.id } } : r;

export const hasLeftovers = (r: Pick<Rec, 'data' | 'deleted'>) => r.deleted && Object.keys(r.data as object).length > 1;
