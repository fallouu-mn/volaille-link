-- Étape 5 : Babacar au travail et en livraison, en plus de son visage. Vide : le site s'affiche sans.
ALTER TABLE reglage
    ADD babacar_travail_url varchar(500),
    ADD babacar_livraison_url varchar(500);
