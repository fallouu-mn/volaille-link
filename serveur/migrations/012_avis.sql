-- Un avis peut venir d'un ancien client, sans commande sur le site : Babacar écrit alors le genre et la zone.
-- Montrer le nom demande un accord à part. Sans lui, le nom ne sort jamais de l'espace.
ALTER TABLE avis
    ALTER commande_id DROP NOT NULL,
    ADD genre      varchar(20) CHECK (genre IN ('PARTICULIER','RESTAURANT','HOTEL','TRAITEUR')),
    ADD zone       varchar(80),
    ADD nom        varchar(120),
    ADD accord_nom boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT avis_nom_avec_accord CHECK (NOT accord_nom OR nom IS NOT NULL),
    ADD CONSTRAINT avis_sans_commande CHECK (commande_id IS NOT NULL OR (genre IS NOT NULL AND zone IS NOT NULL));

-- Quand Babacar a demandé un avis : on ne demande pas deux fois.
ALTER TABLE commande ADD avis_demande_le timestamptz;

ALTER TABLE action_annulable DROP CONSTRAINT action_annulable_genre_check;
ALTER TABLE action_annulable ADD CONSTRAINT action_annulable_genre_check
    CHECK (genre IN ('OFFRE','ELEVEUR','AJOUT_OFFRE','AJOUT_ELEVEUR','AJOUT_TYPE','COMMANDE','AJOUT_COMMANDE','ARRIVAGE','REGLAGE','ATTENTE','AVIS','AJOUT_AVIS','DEMANDE_AVIS'));
