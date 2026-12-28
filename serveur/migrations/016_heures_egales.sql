-- Babacar peut répondre à toute heure : la même heure au début et à la fin.
-- L'ancienne règle (« la fin après le début ») n'avait pas de nom : on la retrouve par les deux colonnes qu'elle compare.
DO $$
DECLARE regle text;
BEGIN
    SELECT c.conname INTO STRICT regle FROM pg_constraint c
    WHERE c.conrelid = 'reglage'::regclass AND c.contype = 'c'
      AND c.conkey @> ARRAY(SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = 'reglage'::regclass AND a.attname IN ('heure_debut', 'heure_fin'));
    EXECUTE format('ALTER TABLE reglage DROP CONSTRAINT %I', regle);
END $$;
ALTER TABLE reglage ADD CONSTRAINT reglage_heures CHECK (heure_fin >= heure_debut);
