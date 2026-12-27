-- Connexion de Babacar : sessions et essais ratés.

-- Le jeton du cookie n'est jamais gardé, seulement son empreinte SHA-256.
CREATE TABLE session (
    empreinte          char(64)    PRIMARY KEY,
    administrateur_id  bigint      NOT NULL REFERENCES administrateur ON DELETE CASCADE,
    cree_le            timestamptz NOT NULL DEFAULT now(),
    vue_le             timestamptz NOT NULL DEFAULT now()
);

-- Le blocage vise l'adresse internet, pas le compte : le numéro de Babacar est public.
CREATE TABLE essai_connexion (
    adresse     varchar(64) PRIMARY KEY,
    essais      int         NOT NULL,
    dernier_le  timestamptz NOT NULL DEFAULT now()
);

-- Remplacées par essai_connexion.
ALTER TABLE administrateur DROP COLUMN echecs, DROP COLUMN bloque_jusqu_a;
