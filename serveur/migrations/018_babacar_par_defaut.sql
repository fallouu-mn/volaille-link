-- La photo et le vocal de Babacar livrés avec le site. Sans rien dans les réglages, le site les montre ; s'il touche « Retirer », ils disparaissent aussi.
ALTER TABLE reglage
    ADD babacar_photo_retiree boolean NOT NULL DEFAULT false,
    ADD vocal_retire boolean NOT NULL DEFAULT false;
