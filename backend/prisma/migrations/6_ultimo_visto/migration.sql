-- Cuándo se sumó el último episodio, para poner primero lo que se está viendo.
ALTER TABLE `Lista_Anime` ADD COLUMN `ultimo_visto` TIMESTAMP(0) NULL;
