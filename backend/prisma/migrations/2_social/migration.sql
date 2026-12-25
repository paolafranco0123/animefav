-- Nombre de usuario público. Las cuentas que ya existen reciben uno provisional que pueden cambiar.
-- Admite NULL para que la versión anterior del backend siga registrando usuarios durante el despliegue.
ALTER TABLE `Usuario` ADD COLUMN `username` VARCHAR(20) NULL;
UPDATE `Usuario` SET `username` = CONCAT('usuario', `id_usuario`);
CREATE UNIQUE INDEX `username` ON `Usuario`(`username`);

-- Todas las listas, también las que ya existen, empiezan siendo privadas.
ALTER TABLE `Lista` ADD COLUMN `publica` BOOLEAN NOT NULL DEFAULT false;

-- La clave primaria impide seguir dos veces a la misma persona.
CREATE TABLE `Seguidor` (
    `id_seguidor` INTEGER NOT NULL,
    `id_seguido` INTEGER NOT NULL,
    `fecha` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `id_seguido`(`id_seguido`),
    PRIMARY KEY (`id_seguidor`, `id_seguido`),
    CONSTRAINT `Seguidor_ibfk_1` FOREIGN KEY (`id_seguidor`) REFERENCES `Usuario`(`id_usuario`) ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT `Seguidor_ibfk_2` FOREIGN KEY (`id_seguido`) REFERENCES `Usuario`(`id_usuario`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
