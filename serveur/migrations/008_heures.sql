-- Babacar répond de 8 h à minuit (24). Des heures qu'il aurait déjà changées lui-même restent les siennes.
ALTER TABLE reglage ALTER heure_fin SET DEFAULT 24;
UPDATE reglage SET heure_fin = 24 WHERE heure_debut = 8 AND heure_fin = 20;
