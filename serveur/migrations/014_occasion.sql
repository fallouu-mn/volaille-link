-- L'occasion choisie par le client sur le site, s'il en a choisi une. Elle aide Babacar à le conseiller.
ALTER TABLE commande
    ADD occasion text CHECK (occasion IN ('FAMILLE', 'ANNIVERSAIRE', 'BAPTEME', 'MARIAGE', 'PRO'));
