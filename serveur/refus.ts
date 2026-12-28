import { sansCouper } from '../partage/textes.ts';

/** La même phrase partout. Un numéro ne se coupe jamais en fin de ligne. */
export const NUMERO_REFUSE = sansCouper('Ce numéro ne va pas. Exemples : 77 000 00 00, 33 800 00 00, ou +33 6 00 00 00 00 pour l’étranger.');

/** Une demande refusée, avec la phrase simple à montrer. Tout autre message d'erreur reste caché. */
export class Refus extends Error {
  readonly statusCode: number;
  /** Poulets qu'on peut encore réserver, quand c'est la raison du refus : le site le dit dans la langue du client. */
  readonly reste: number | undefined;
  constructor(statusCode: number, message: string, reste?: number) { super(message); this.statusCode = statusCode; this.reste = reste; }
}

/** Un numéro dans l'adresse, comme /offres/12. */
export const parId = { type: 'object', required: ['id'], properties: { id: { type: 'string', pattern: '^[1-9][0-9]{0,14}$' } } };
export interface ParId { Params: { id: string } }
