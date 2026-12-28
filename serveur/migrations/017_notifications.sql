-- Notifications de Babacar. L'abonnement d'un téléphone suit sa session : déconnecté, il ne reçoit plus rien.
-- La table existait depuis le début, encore jamais remplie.
ALTER TABLE abonnement_notification ADD COLUMN session char(64) NOT NULL REFERENCES session ON DELETE CASCADE;

-- Le dernier jour où le rappel du matin est parti : une seule fois par jour, même si le serveur redémarre.
ALTER TABLE reglage ADD COLUMN rappel_envoye_le date;

-- Vrai seulement sur la base de la version d'essai en ligne : le vrai site refuse de démarrer dessus.
ALTER TABLE reglage ADD COLUMN essai boolean NOT NULL DEFAULT false;
