-- Les lots : l'âge, coq ou poule, et une note pour Babacar seul. Le poids reste dans la colonne « poids », les anciens compris.
-- ne_vers : le jour où ils seraient nés, d'après l'âge donné. L'âge affiché avance donc tout seul.
-- cle_ajout : le même envoi reçu deux fois n'ajoute pas les lots deux fois.
ALTER TABLE offre
    ADD ne_vers date,
    ADD sexe varchar(5) CHECK (sexe IN ('COQ', 'POULE')),
    ADD note varchar(500),
    ADD cle_ajout uuid;
CREATE INDEX offre_cle_ajout ON offre (cle_ajout) WHERE cle_ajout IS NOT NULL;

-- Le poids choisi par le client, copié dans la commande : il ne bouge plus, même si le lot change ensuite.
ALTER TABLE commande ADD poids varchar(40);
UPDATE commande c SET poids = o.poids FROM offre o WHERE o.id = c.offre_demandee_id AND o.type_id = c.type_id AND o.poids IS NOT NULL;

ALTER TABLE action_annulable DROP CONSTRAINT action_annulable_genre_check;
ALTER TABLE action_annulable ADD CONSTRAINT action_annulable_genre_check
    CHECK (genre IN ('OFFRE','ELEVEUR','AJOUT_OFFRE','AJOUT_ELEVEUR','AJOUT_TYPE','COMMANDE','AJOUT_COMMANDE','ARRIVAGE','REGLAGE','ATTENTE','AVIS','AJOUT_AVIS','DEMANDE_AVIS','TYPE','FETE','AJOUT_LOTS'));

-- Deux colonnes de plus pour le client, calculées ici : l'âge en semaines (le jour de l'arrivée pour un arrivage), et coq ou poule. Ni la note, ni les prix.
CREATE OR REPLACE VIEW offre_publique AS
SELECT o.id, t.id AS type_id, t.nom_fr, coalesce(t.nom_wo, t.nom_fr) AS nom_wo, e.zone, o.poids,
       CASE WHEN o.disponible_le IS NULL THEN o.stock
            ELSE greatest(0, o.stock - (SELECT coalesce(sum(c.quantite), 0)::int FROM commande c WHERE c.reservee_sur_id = o.id)) END AS stock,
       o.stock_reference, o.photo_url, o.photo_illustration, o.disponible_le, o.stock_verifie_le,
       CASE WHEN o.ne_vers IS NOT NULL THEN greatest(1, (greatest((now() AT TIME ZONE 'Africa/Dakar')::date, o.disponible_le) - o.ne_vers) / 7) END AS age_semaines, o.sexe
FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
WHERE o.visible AND e.actif AND NOT o.exemple AND NOT e.exemple AND NOT t.masque
  AND o.retire_le IS NULL AND e.retire_le IS NULL AND t.retire_le IS NULL
  AND (o.disponible_le IS NULL OR o.compte_le IS NULL AND o.disponible_le >= (now() AT TIME ZONE 'Africa/Dakar')::date);
