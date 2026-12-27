-- Étape 3 : commandes, avances à rendre, sommes barrées et données d'exemple.

ALTER TABLE commande
    ADD origine           varchar(10)  NOT NULL DEFAULT 'SITE' CHECK (origine IN ('SITE','TELEPHONE','VISITE')),
    -- Le nom donné pour cette commande. La fiche du client garde le sien.
    ADD nom_donne         varchar(120),
    -- Hors de Dakar, 0 F veut dire « pas encore décidé », sauf si Babacar a choisi « Offerte ».
    ADD livraison_offerte boolean      NOT NULL DEFAULT false,
    ADD annulee_le        timestamptz,
    ADD avance_rendue_le  timestamptz,
    ADD exemple           boolean      NOT NULL DEFAULT false,
    ADD CONSTRAINT offerte_sans_montant CHECK (NOT livraison_offerte OR livraison_client = 0 AND region <> 'DAKAR'),
    ADD CONSTRAINT livraison_decidee CHECK (statut IN ('NOUVELLE','ANNULEE') OR region = 'DAKAR' OR livraison_client > 0 OR livraison_offerte),
    ADD CONSTRAINT livree_datee CHECK (statut NOT IN ('LIVREE','TERMINEE') OR livree_le IS NOT NULL),
    ADD CONSTRAINT rendue_si_annulee CHECK (avance_rendue_le IS NULL OR statut = 'ANNULEE');
-- VL-0001, VL-0002… Après VL-9999 vient VL-10000 : l'ancienne règle coupait à quatre chiffres.
CREATE FUNCTION nouvelle_reference() RETURNS text LANGUAGE sql VOLATILE AS $$
    SELECT 'VL-' || lpad(n::text, greatest(4, length(n::text)), '0') FROM nextval('commande_reference') AS n
$$;
ALTER TABLE commande ALTER reference SET DEFAULT nouvelle_reference();
CREATE INDEX commande_client ON commande (client_id);
CREATE INDEX commande_livree ON commande (livree_le) WHERE livree_le IS NOT NULL;

-- Une somme notée par erreur est barrée, jamais effacée : la date et la raison restent.
ALTER TABLE encaissement
    ADD raison varchar(120),
    ADD CONSTRAINT barree_avec_raison CHECK ((annule_le IS NULL) = (raison IS NULL));
CREATE INDEX encaissement_commande ON encaissement (commande_id);

-- Données de « npm run demo » : marquées une par une, pour les enlever sans toucher aux vraies.
ALTER TABLE eleveur ADD exemple boolean NOT NULL DEFAULT false;
ALTER TABLE offre   ADD exemple boolean NOT NULL DEFAULT false;
ALTER TABLE client  ADD exemple boolean NOT NULL DEFAULT false;

ALTER TABLE action_annulable DROP CONSTRAINT action_annulable_genre_check;
ALTER TABLE action_annulable ADD CONSTRAINT action_annulable_genre_check
    CHECK (genre IN ('OFFRE','ELEVEUR','AJOUT_OFFRE','AJOUT_ELEVEUR','AJOUT_TYPE','COMMANDE','AJOUT_COMMANDE'));

-- Les exemples ne sont jamais sur le site public.
CREATE OR REPLACE VIEW offre_publique AS
SELECT o.id, t.id AS type_id, t.nom_fr, coalesce(t.nom_wo, t.nom_fr) AS nom_wo, e.zone, o.poids, o.stock,
       o.stock_reference, o.photo_url, o.photo_illustration, o.disponible_le, o.stock_verifie_le
FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
WHERE o.visible AND e.actif AND NOT o.exemple AND NOT e.exemple
  AND (o.disponible_le IS NULL OR o.disponible_le >= (now() AT TIME ZONE 'Africa/Dakar')::date);
