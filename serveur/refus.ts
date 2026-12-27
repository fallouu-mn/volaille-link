/** Une demande refusée, avec la phrase simple à montrer. Tout autre message d'erreur reste caché. */
export class Refus extends Error {
  readonly statusCode: number;
  constructor(statusCode: number, message: string) { super(message); this.statusCode = statusCode; }
}

/** Un numéro dans l'adresse, comme /offres/12. */
export const parId = { type: 'object', required: ['id'], properties: { id: { type: 'string', pattern: '^[1-9][0-9]{0,14}$' } } };
export interface ParId { Params: { id: string } }
