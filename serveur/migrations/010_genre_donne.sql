-- Le genre choisi dans cette commande, comme le nom. Sans lui, le message d'un numéro déjà connu
-- reprenait le genre de l'ancienne fiche : ni ce que le client venait de choisir, ni ce qu'il voyait à l'écran.
ALTER TABLE commande ADD genre_donne varchar(20) CHECK (genre_donne IN ('PARTICULIER','RESTAURANT','HOTEL','TRAITEUR'));
