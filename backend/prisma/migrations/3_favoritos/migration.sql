-- Anime y personaje favoritos: como mucho uno de cada tipo por usuario. Sin favorito no hay fila.
CREATE TABLE `Favorito` (
    `id_usuario` INTEGER NOT NULL,
    `tipo` ENUM('anime', 'personaje') NOT NULL,
    `anilist_id` INTEGER NOT NULL,
    `nombre` VARCHAR(255) NOT NULL,
    `imagen` VARCHAR(500) NULL,

    PRIMARY KEY (`id_usuario`, `tipo`),
    CONSTRAINT `Favorito_ibfk_1` FOREIGN KEY (`id_usuario`) REFERENCES `Usuario`(`id_usuario`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
