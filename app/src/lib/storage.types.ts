export type Kind = 'city' | 'customer' | 'card' | 'product';
export type Rec = {
  kind: Kind;
  id: string;
  data: unknown;
  updatedAt: number;
  deleted: boolean;
  /** Ainda não foi enviado para o servidor. */
  dirty: boolean;
};
