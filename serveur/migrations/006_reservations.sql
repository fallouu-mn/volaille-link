-- Réservations sur les arrivages, arrivée comptée par Babacar, et argent à régler avec le client.

ALTER TABLE commande DROP CONSTRAINT commande_statut_check;
ALTER TABLE commande ADD CONSTRAINT commande_statut_check
    CHECK (statut IN ('NOUVELLE','AVANCE_ATTENDUE','RESERVEE','CONFIRMEE','LIVREE','TERMINEE','ANNULEE'));

-- L'arrivage qui garde les poulets de cette commande. Vide : rien n'est gardé, ou ils sont déjà sortis du stock.
ALTER TABLE commande
    ADD reservee_sur_id bigint REFERENCES offre,
    ADD CONSTRAINT reservee_sur_un_arrivage CHECK (statut <> 'RESERVEE' OR reservee_sur_id IS NOT NULL),
    ADD CONSTRAINT garde_avant_confirmation CHECK (reservee_sur_id IS NULL OR statut IN ('AVANCE_ATTENDUE','RESERVEE'));
CREATE INDEX commande_reservee_sur ON commande (reservee_sur_id) WHERE reservee_sur_id IS NOT NULL;

-- Rempli quand Babacar compte les poulets arrivés. Tant que disponible_le reste rempli aussi, il lui reste des réservations à régler.
ALTER TABLE offre
    ADD compte_le timestamptz,
    ADD prevus    int  CHECK (prevus >= 0),
    ADD prevus_le date,
    ADD arrives   int  CHECK (arrives >= 0),
    ADD CONSTRAINT arrivee_complete CHECK (num_nonnulls(compte_le, prevus, prevus_le, arrives) IN (0, 4));

-- « C'est réglé » : combien, quand, et comment si Babacar l'a écrit. Remplace commande.avance_rendue_le.
CREATE TABLE reglement_client (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    commande_id  bigint      NOT NULL REFERENCES commande ON DELETE CASCADE,
    montant      bigint      NOT NULL CHECK (montant > 0),
    note         varchar(120),
    fait_le      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reglement_commande ON reglement_client (commande_id);
INSERT INTO reglement_client (commande_id, montant, fait_le)
SELECT c.id, sum(s.montant), c.avance_rendue_le
FROM commande c JOIN encaissement s ON s.commande_id = c.id AND s.annule_le IS NULL
WHERE c.avance_rendue_le IS NOT NULL GROUP BY c.id;
ALTER TABLE commande DROP CONSTRAINT rendue_si_annulee;
ALTER TABLE commande DROP COLUMN avance_rendue_le;

ALTER TABLE action_annulable DROP CONSTRAINT action_annulable_genre_check;
ALTER TABLE action_annulable ADD CONSTRAINT action_annulable_genre_check
    CHECK (genre IN ('OFFRE','ELEVEUR','AJOUT_OFFRE','AJOUT_ELEVEUR','AJOUT_TYPE','COMMANDE','AJOUT_COMMANDE','ARRIVAGE'));

-- Pour un arrivage, le site montre ce qu'il reste à réserver. Un arrivage compté mais pas encore réglé n'est pas montré.
CREATE OR REPLACE VIEW offre_publique AS
SELECT o.id, t.id AS type_id, t.nom_fr, coalesce(t.nom_wo, t.nom_fr) AS nom_wo, e.zone, o.poids,
       CASE WHEN o.disponible_le IS NULL THEN o.stock
            ELSE greatest(0, o.stock - (SELECT coalesce(sum(c.quantite), 0)::int FROM commande c WHERE c.reservee_sur_id = o.id)) END AS stock,
       o.stock_reference, o.photo_url, o.photo_illustration, o.disponible_le, o.stock_verifie_le
FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
WHERE o.visible AND e.actif AND NOT o.exemple AND NOT e.exemple
  AND (o.disponible_le IS NULL OR o.compte_le IS NULL AND o.disponible_le >= (now() AT TIME ZONE 'Africa/Dakar')::date);
