-- Un avis peut être gardé sans être publié. La date de chaque accord du client est gardée ; un accord retiré n'a plus de date.
ALTER TABLE avis
    ADD accord_le     timestamptz,
    ADD accord_nom_le timestamptz;
UPDATE avis SET accord_nom = accord_nom AND accord, accord_le = CASE WHEN accord THEN recu_le END, accord_nom_le = CASE WHEN accord_nom AND accord THEN recu_le END;
ALTER TABLE avis
    ADD CONSTRAINT avis_date_accord CHECK (accord = (accord_le IS NOT NULL)),
    ADD CONSTRAINT avis_date_accord_nom CHECK (accord_nom = (accord_nom_le IS NOT NULL)),
    ADD CONSTRAINT avis_nom_apres_accord CHECK (accord OR NOT accord_nom);
