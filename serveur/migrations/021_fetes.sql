-- Les fêtes, une ligne chacune. Babacar les active et les arrête : le site ne choisit jamais tout seul.
-- Les anciennes colonnes « fete_ » de « reglage » restent, avec ce qu'elles contiennent. Le site ne les lit plus.
CREATE TABLE fete (
    id           int PRIMARY KEY,
    code         varchar(12) NOT NULL UNIQUE CHECK (code IN ('FIN_ANNEE','KORITE','TABASKI','MAGAL','GAMOU','ANNIVERSAIRE','AUTRE')),
    nom_fr       varchar(80),
    nom_wo       varchar(80),
    texte_fr     varchar(240),
    texte_wo     varchar(240),
    jour         date,
    confirmee    boolean NOT NULL DEFAULT false,
    rappel_jours int NOT NULL DEFAULT 30 CHECK (rappel_jours BETWEEN 1 AND 90),
    pas_avant    date,
    active       boolean NOT NULL DEFAULT false
);
-- Une seule fête active à la fois, même si deux téléphones appuient ensemble.
CREATE UNIQUE INDEX fete_une_seule ON fete (active) WHERE active;

-- Dates de 2027 données par Fallou, à confirmer par Babacar.
INSERT INTO fete (id, code, jour) VALUES (1, 'FIN_ANNEE', NULL), (2, 'KORITE', '2027-03-10'), (3, 'TABASKI', '2027-05-17'), (4, 'MAGAL', '2027-07-23'), (5, 'GAMOU', '2027-08-14'), (6, 'ANNIVERSAIRE', NULL), (7, 'AUTRE', NULL);

-- Une fête déjà préparée dans l'ancien réglage est reprise. Elle reste active seulement si elle est sur le site aujourd'hui.
WITH d AS (SELECT (now() AT TIME ZONE 'Africa/Dakar')::date AS jour),
     r AS (SELECT reglage.*, d.jour AS auj, CASE fete_titre_fr WHEN 'Les fêtes de fin d’année approchent' THEN 1 WHEN 'La Korité approche' THEN 2 WHEN 'Le Gamou approche' THEN 5 ELSE 7 END AS f
             FROM reglage, d WHERE fete_titre_fr IS NOT NULL AND fete_debut IS NOT NULL AND fete_fin >= d.jour)
UPDATE fete SET nom_fr = CASE WHEN r.f = 7 THEN r.fete_titre_fr END, nom_wo = CASE WHEN r.f = 7 THEN r.fete_titre_wo END,
       texte_fr = nullif(r.fete_texte_fr, 'Dites à Babacar combien de poulets il vous faut, et pour quel jour.'), texte_wo = nullif(r.fete_texte_wo, 'Waxal Babacar ñaata ginaar nga soxla, ak ban bés.'),
       jour = CASE WHEN r.f = 1 THEN make_date(extract(year FROM r.auj)::int, 12, 31) ELSE r.fete_fin END, active = r.fete_debut <= r.auj
  FROM r WHERE fete.id = r.f;

ALTER TABLE action_annulable DROP CONSTRAINT action_annulable_genre_check;
ALTER TABLE action_annulable ADD CONSTRAINT action_annulable_genre_check
    CHECK (genre IN ('OFFRE','ELEVEUR','AJOUT_OFFRE','AJOUT_ELEVEUR','AJOUT_TYPE','COMMANDE','AJOUT_COMMANDE','ARRIVAGE','REGLAGE','ATTENTE','AVIS','AJOUT_AVIS','DEMANDE_AVIS','TYPE','FETE'));
