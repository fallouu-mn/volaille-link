-- « Mes poulets » : ce que le client lit sur chaque poulet, et ceux que Babacar cache un moment. Rien n'est effacé.
ALTER TABLE type_poulet
    ADD description_fr varchar(200),
    ADD description_wo varchar(200),
    ADD photo_url      varchar(500),
    ADD rare           boolean NOT NULL DEFAULT false,
    ADD masque         boolean NOT NULL DEFAULT false;

-- Un avis corrigé garde ses premiers mots, pour Babacar seul. Vide : il n'a jamais été corrigé.
ALTER TABLE avis
    ADD texte_premier text,
    ADD modifie_le    timestamptz;

ALTER TABLE action_annulable DROP CONSTRAINT action_annulable_genre_check;
ALTER TABLE action_annulable ADD CONSTRAINT action_annulable_genre_check
    CHECK (genre IN ('OFFRE','ELEVEUR','AJOUT_OFFRE','AJOUT_ELEVEUR','AJOUT_TYPE','COMMANDE','AJOUT_COMMANDE','ARRIVAGE','REGLAGE','ATTENTE','AVIS','AJOUT_AVIS','DEMANDE_AVIS','TYPE'));

CREATE OR REPLACE VIEW offre_publique AS
SELECT o.id, t.id AS type_id, t.nom_fr, coalesce(t.nom_wo, t.nom_fr) AS nom_wo, e.zone, o.poids,
       CASE WHEN o.disponible_le IS NULL THEN o.stock
            ELSE greatest(0, o.stock - (SELECT coalesce(sum(c.quantite), 0)::int FROM commande c WHERE c.reservee_sur_id = o.id)) END AS stock,
       o.stock_reference, o.photo_url, o.photo_illustration, o.disponible_le, o.stock_verifie_le
FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
WHERE o.visible AND e.actif AND NOT o.exemple AND NOT e.exemple AND NOT t.masque
  AND o.retire_le IS NULL AND e.retire_le IS NULL AND t.retire_le IS NULL
  AND (o.disponible_le IS NULL OR o.compte_le IS NULL AND o.disponible_le >= (now() AT TIME ZONE 'Africa/Dakar')::date);
