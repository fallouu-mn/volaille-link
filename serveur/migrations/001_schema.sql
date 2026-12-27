-- Volaille Link : schéma de départ. Montants en francs CFA, entiers.

CREATE TABLE administrateur (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    telephone       varchar(16)  NOT NULL UNIQUE CHECK (telephone ~ '^\+2217[0-9]{8}$'),
    mot_de_passe    varchar(255) NOT NULL,
    echecs          int          NOT NULL DEFAULT 0,
    bloque_jusqu_a  timestamptz,
    cree_le         timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE type_poulet (
    id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom_fr  varchar(60) NOT NULL UNIQUE,
    nom_wo  varchar(60),
    ordre   int NOT NULL DEFAULT 0
);
INSERT INTO type_poulet (nom_fr, nom_wo, ordre) VALUES
    ('Poulet de chair', 'Ginaaru yàpp', 1), ('Poulet du pays', 'Ginaaru réew mi', 2),
    ('Poulet fermier', 'Ginaaru tool', 3), ('Coquelet', 'Ginaar gu ndaw', 4);

-- PRIVÉ : seule la zone peut sortir vers le site public.
CREATE TABLE eleveur (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom         varchar(120) NOT NULL,
    telephone   varchar(16),
    adresse     varchar(255),
    zone        varchar(80)  NOT NULL,
    notes       text,
    actif       boolean      NOT NULL DEFAULT true,
    cree_le     timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE offre (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type_id           bigint      NOT NULL REFERENCES type_poulet,
    eleveur_id        bigint      NOT NULL REFERENCES eleveur,
    poids             varchar(40),
    stock             int         NOT NULL CHECK (stock >= 0),
    stock_reference   int         NOT NULL CHECK (stock_reference > 0),
    prix_eleveur      bigint      NOT NULL CHECK (prix_eleveur > 0),
    prix_vente        bigint      NOT NULL CHECK (prix_vente > 0),
    photo_url         varchar(500),
    photo_illustration boolean    NOT NULL DEFAULT false,
    disponible_le     date,
    visible           boolean     NOT NULL DEFAULT true,
    stock_verifie_le  timestamptz NOT NULL DEFAULT now(),
    cree_le           timestamptz NOT NULL DEFAULT now(),
    version           bigint      NOT NULL DEFAULT 0
);
CREATE INDEX offre_visible ON offre (visible, type_id);

CREATE TABLE client (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom        varchar(120) NOT NULL,
    telephone  varchar(16)  NOT NULL UNIQUE,
    genre      varchar(20)  NOT NULL CHECK (genre IN ('PARTICULIER','RESTAURANT','HOTEL','TRAITEUR')),
    cree_le    timestamptz  NOT NULL DEFAULT now()
);

CREATE SEQUENCE commande_reference START 1;

CREATE TABLE commande (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference         varchar(12)  NOT NULL UNIQUE DEFAULT 'VL-' || lpad(nextval('commande_reference')::text, 4, '0'),
    client_id         bigint       NOT NULL REFERENCES client,
    type_id           bigint       REFERENCES type_poulet,
    offre_demandee_id bigint       REFERENCES offre,
    quantite          int          NOT NULL CHECK (quantite > 0),
    pret_a_cuire      boolean      NOT NULL DEFAULT false,
    lieu              varchar(160) NOT NULL,
    region            varchar(14)  NOT NULL CHECK (region IN ('DAKAR','AUTRE_REGION')),
    date_souhaitee    date,
    langue            char(2)      NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr','wo')),
    statut            varchar(16)  NOT NULL DEFAULT 'NOUVELLE'
                      CHECK (statut IN ('NOUVELLE','AVANCE_ATTENDUE','CONFIRMEE','LIVREE','TERMINEE','ANNULEE')),
    prix_vente        bigint       CHECK (prix_vente > 0),
    livraison_client  bigint       NOT NULL DEFAULT 0 CHECK (livraison_client >= 0),
    frais_transport   bigint       NOT NULL DEFAULT 0 CHECK (frais_transport >= 0),
    seuil_avance      int          NOT NULL DEFAULT 50 CHECK (seuil_avance > 0),
    cree_le           timestamptz  NOT NULL DEFAULT now(),
    confirmee_le      timestamptz,
    livree_le         timestamptz,
    version           bigint       NOT NULL DEFAULT 0,
    CONSTRAINT livraison_gratuite_a_dakar CHECK (region <> 'DAKAR' OR livraison_client = 0),
    CONSTRAINT prix_fixe_avant_accord CHECK (statut IN ('NOUVELLE','ANNULEE') OR prix_vente IS NOT NULL)
);
CREATE INDEX commande_statut ON commande (statut, cree_le DESC);

-- Le prix de l'éleveur est copié ici : il ne bouge plus, même si l'offre change ensuite.
CREATE TABLE commande_part (
    commande_id   bigint NOT NULL REFERENCES commande ON DELETE CASCADE,
    offre_id      bigint NOT NULL REFERENCES offre,
    quantite      int    NOT NULL CHECK (quantite > 0),
    prix_eleveur  bigint NOT NULL CHECK (prix_eleveur > 0),
    PRIMARY KEY (commande_id, offre_id)
);

CREATE TABLE encaissement (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    commande_id  bigint      NOT NULL REFERENCES commande,
    montant      bigint      NOT NULL CHECK (montant > 0),
    nature       varchar(8)  NOT NULL CHECK (nature IN ('AVANCE','SOLDE')),
    moyen        varchar(16) NOT NULL CHECK (moyen IN ('ESPECES','WAVE','ORANGE_MONEY','MIXX','CARTE','CHEQUE')),
    recu_le      timestamptz NOT NULL DEFAULT now(),
    annule_le    timestamptz
);

-- Toute variation du stock laisse une ligne ici, dans la même transaction.
CREATE TABLE mouvement_stock (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    offre_id     bigint      NOT NULL REFERENCES offre,
    variation    int         NOT NULL CHECK (variation <> 0),
    motif        varchar(12) NOT NULL CHECK (motif IN ('CREATION','CORRECTION','COMMANDE','ANNULATION')),
    commande_id  bigint      REFERENCES commande,
    fait_le      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mouvement_offre ON mouvement_stock (offre_id, fait_le DESC);

CREATE TABLE attente_retour (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    offre_id     bigint       NOT NULL REFERENCES offre,
    nom          varchar(120) NOT NULL,
    telephone    varchar(16)  NOT NULL,
    demande_le   timestamptz  NOT NULL DEFAULT now(),
    prevenu_le   timestamptz
);
CREATE UNIQUE INDEX attente_unique ON attente_retour (offre_id, telephone) WHERE prevenu_le IS NULL;

CREATE TABLE avis (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    commande_id  bigint      NOT NULL REFERENCES commande,
    texte        text        NOT NULL,
    accord       boolean     NOT NULL DEFAULT false,
    publie       boolean     NOT NULL DEFAULT false,
    recu_le      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT avis_publie_avec_accord CHECK (NOT publie OR accord)
);

-- Une seule ligne de réglages.
CREATE TABLE reglage (
    id               int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    whatsapp         varchar(16) NOT NULL DEFAULT '+221774836390',
    heure_debut      int  NOT NULL DEFAULT 8  CHECK (heure_debut BETWEEN 0 AND 23),
    heure_fin        int  NOT NULL DEFAULT 20 CHECK (heure_fin BETWEEN 1 AND 24),
    rappel_a         time NOT NULL DEFAULT '07:30',
    seuil_avance     int  NOT NULL DEFAULT 50 CHECK (seuil_avance > 0),
    moyens_paiement  varchar(120) NOT NULL DEFAULT 'ESPECES,WAVE,ORANGE_MONEY,MIXX,CARTE,CHEQUE',
    fete_titre_fr    varchar(80),
    fete_titre_wo    varchar(80),
    fete_texte_fr    varchar(240),
    fete_texte_wo    varchar(240),
    fete_debut       date,
    fete_fin         date,
    vocal_url        varchar(500),
    CHECK (heure_fin > heure_debut),
    CHECK (fete_fin IS NULL OR fete_debut IS NOT NULL AND fete_fin >= fete_debut)
);
INSERT INTO reglage DEFAULT VALUES;

CREATE TABLE abonnement_notification (
    id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    adresse   varchar(700) NOT NULL UNIQUE,
    cle       varchar(200) NOT NULL,
    secret    varchar(100) NOT NULL,
    cree_le   timestamptz  NOT NULL DEFAULT now()
);

-- La SEULE source de lecture des offres pour le site public. Aucun prix, aucun éleveur.
CREATE VIEW offre_publique AS
SELECT o.id, t.id AS type_id, t.nom_fr, coalesce(t.nom_wo, t.nom_fr) AS nom_wo, e.zone, o.poids, o.stock,
       o.stock_reference, o.photo_url, o.photo_illustration, o.disponible_le, o.stock_verifie_le
FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
WHERE o.visible AND e.actif;
