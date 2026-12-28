-- Étape 6, partie 5 : Babacar met lui-même ses photos et son message vocal.

-- Le message vocal ne va jamais sans son texte, dans les deux langues : tout le monde ne peut pas écouter.
ALTER TABLE reglage
    ADD vocal_texte_fr varchar(600),
    ADD vocal_texte_wo varchar(600),
    -- Vide : le site garde la phrase écrite dans partage/textes.ts.
    ADD babacar_depuis int CHECK (babacar_depuis BETWEEN 1950 AND 2100),
    ADD CONSTRAINT vocal_avec_texte CHECK (vocal_url IS NULL OR vocal_texte_fr <> '' AND vocal_texte_wo <> '' AND vocal_texte_fr IS NOT NULL AND vocal_texte_wo IS NOT NULL);

-- Chaque fichier envoyé chez Cloudinary, noté AVANT l'envoi : rien n'y reste oublié.
CREATE TABLE fichier (
    nom         varchar(40) PRIMARY KEY,
    genre       varchar(5)  NOT NULL CHECK (genre IN ('image','video')),
    envoye_le   timestamptz NOT NULL DEFAULT now(),
    -- La première fois qu'il a servi. Vide : choisi, mais jamais publié.
    utilise_le  timestamptz,
    -- Remplacé ou jamais publié : il ne peut plus servir, il attend d'être supprimé.
    condamne_le timestamptz
);
