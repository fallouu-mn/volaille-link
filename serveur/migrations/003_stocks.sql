-- Étape 2 : stocks, arrivages et actions annulables.

ALTER TABLE offre ADD CONSTRAINT prix_vente_au_dessus CHECK (prix_vente > prix_eleveur);

-- La jauge ne déborde jamais : la référence monte avec le stock, quelle que soit la requête qui le change.
UPDATE offre SET stock_reference = stock WHERE stock > stock_reference;
CREATE FUNCTION suivre_stock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.stock_reference := greatest(NEW.stock_reference, NEW.stock);
    RETURN NEW;
END $$;
CREATE TRIGGER offre_reference BEFORE INSERT OR UPDATE ON offre FOR EACH ROW EXECUTE FUNCTION suivre_stock();

-- Ce qu'il faut pour revenir en arrière pendant 30 secondes. Contient des données privées : effacé après un jour.
CREATE TABLE action_annulable (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    genre       varchar(16) NOT NULL CHECK (genre IN ('OFFRE','ELEVEUR','AJOUT_OFFRE','AJOUT_ELEVEUR','AJOUT_TYPE')),
    cible_id    bigint      NOT NULL,
    avant       jsonb       NOT NULL DEFAULT '{}',
    apres       jsonb       NOT NULL DEFAULT '{}',
    faite_le    timestamptz NOT NULL DEFAULT now(),
    annulee_le  timestamptz
);

-- Un arrivage dont la date est passée attend la confirmation de Babacar. D'ici là, le site public ne le montre pas.
-- Un arrivage garde sa date (disponible_le) tant qu'il n'est pas confirmé : il ne compte donc jamais dans le total disponible.
CREATE OR REPLACE VIEW offre_publique AS
SELECT o.id, t.id AS type_id, t.nom_fr, coalesce(t.nom_wo, t.nom_fr) AS nom_wo, e.zone, o.poids, o.stock,
       o.stock_reference, o.photo_url, o.photo_illustration, o.disponible_le, o.stock_verifie_le
FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
WHERE o.visible AND e.actif AND (o.disponible_le IS NULL OR o.disponible_le >= (now() AT TIME ZONE 'Africa/Dakar')::date);
