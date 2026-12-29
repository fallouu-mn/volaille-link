-- « Supprimer » partout. Ce qui a déjà servi à une commande disparaît des listes et du site, mais garde sa ligne :
-- les anciennes commandes et les comptes restent justes. Vide : rien n'est supprimé.
ALTER TABLE type_poulet ADD retire_le timestamptz;
ALTER TABLE eleveur     ADD retire_le timestamptz;
ALTER TABLE offre       ADD retire_le timestamptz;

CREATE OR REPLACE VIEW offre_publique AS
SELECT o.id, t.id AS type_id, t.nom_fr, coalesce(t.nom_wo, t.nom_fr) AS nom_wo, e.zone, o.poids,
       CASE WHEN o.disponible_le IS NULL THEN o.stock
            ELSE greatest(0, o.stock - (SELECT coalesce(sum(c.quantite), 0)::int FROM commande c WHERE c.reservee_sur_id = o.id)) END AS stock,
       o.stock_reference, o.photo_url, o.photo_illustration, o.disponible_le, o.stock_verifie_le
FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
WHERE o.visible AND e.actif AND NOT o.exemple AND NOT e.exemple
  AND o.retire_le IS NULL AND e.retire_le IS NULL AND t.retire_le IS NULL
  AND (o.disponible_le IS NULL OR o.compte_le IS NULL AND o.disponible_le >= (now() AT TIME ZONE 'Africa/Dakar')::date);
