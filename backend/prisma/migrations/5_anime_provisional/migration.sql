-- El título y la portada los envía el navegador. Los que guarda la cuenta demo, cuya contraseña es
-- pública, quedan como provisionales: los sustituye la primera cuenta normal que use ese anime.
ALTER TABLE `Anime` ADD COLUMN `provisional` BOOLEAN NOT NULL DEFAULT false;
