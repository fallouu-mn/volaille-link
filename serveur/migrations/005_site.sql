-- Étape 4 : site public, « Prévenez-moi », limite des envois et effacement d'un client.

-- Le même envoi reçu deux fois (mauvaise connexion) redonne la même commande.
ALTER TABLE commande ADD cle_envoi uuid UNIQUE;
CREATE INDEX commande_offre_demandee ON commande (offre_demandee_id) WHERE offre_demandee_id IS NOT NULL;

-- Babacar écrira au client dans la langue choisie sur le site.
ALTER TABLE attente_retour ADD langue char(2) NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr','wo'));

-- Nombre d'envois par adresse internet et par numéro, sur une heure. Effacé ensuite.
CREATE TABLE envoi_public (
    cle     varchar(80) PRIMARY KEY,
    envois  int         NOT NULL,
    debut   timestamptz NOT NULL DEFAULT now()
);

-- Vide : la page présente Babacar sans photo.
ALTER TABLE reglage ADD babacar_photo_url varchar(500);

-- Un client effacé garde sa ligne pour les comptes, sans nom ni numéro.
ALTER TABLE client
    ALTER telephone DROP NOT NULL,
    ADD efface_le timestamptz,
    ADD CONSTRAINT numero_ou_efface CHECK ((telephone IS NULL) = (efface_le IS NOT NULL));
