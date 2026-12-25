-- «demo» usa la web con normalidad, pero no escribe en el foro.
ALTER TABLE `Usuario` MODIFY COLUMN `rol` ENUM('user', 'admin', 'demo') NOT NULL DEFAULT 'user';
ALTER TABLE `Usuario` ADD COLUMN `bloqueado_foro` BOOLEAN NOT NULL DEFAULT false;

-- Al borrar una cuenta, sus hilos y mensajes se quedan sin autor: así no se pierden las respuestas ajenas.
CREATE TABLE `Foro_Hilo` (
    `id_hilo` INTEGER NOT NULL AUTO_INCREMENT,
    `id_anime` INTEGER NOT NULL,
    `id_usuario` INTEGER NULL,
    `titulo` VARCHAR(120) NOT NULL,
    `cerrado` BOOLEAN NOT NULL DEFAULT false,
    `fecha` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ultima_actividad` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_hilos_anime`(`id_anime`, `ultima_actividad`, `id_hilo`),
    INDEX `id_usuario`(`id_usuario`),
    PRIMARY KEY (`id_hilo`),
    CONSTRAINT `Foro_Hilo_ibfk_1` FOREIGN KEY (`id_anime`) REFERENCES `Anime`(`id_anime`) ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT `Foro_Hilo_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `Usuario`(`id_usuario`) ON DELETE SET NULL ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- El mensaje que abre el hilo es el único con es_respuesta = false. Se ordena por fecha y no solo
-- por ID porque en TiDB los ID no siempre crecen en el orden en que se insertan.
CREATE TABLE `Foro_Mensaje` (
    `id_mensaje` INTEGER NOT NULL AUTO_INCREMENT,
    `id_hilo` INTEGER NOT NULL,
    `id_usuario` INTEGER NULL,
    `texto` TEXT NOT NULL,
    `es_respuesta` BOOLEAN NOT NULL DEFAULT true,
    `estado` ENUM('visible', 'eliminado', 'oculto') NOT NULL DEFAULT 'visible',
    `fecha` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `fecha_edicion` TIMESTAMP(3) NULL,

    INDEX `idx_mensajes_hilo`(`id_hilo`, `es_respuesta`, `fecha`, `id_mensaje`),
    INDEX `id_usuario`(`id_usuario`),
    PRIMARY KEY (`id_mensaje`),
    CONSTRAINT `Foro_Mensaje_ibfk_1` FOREIGN KEY (`id_hilo`) REFERENCES `Foro_Hilo`(`id_hilo`) ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT `Foro_Mensaje_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `Usuario`(`id_usuario`) ON DELETE SET NULL ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- El índice único impide reportar dos veces el mismo mensaje.
CREATE TABLE `Foro_Reporte` (
    `id_reporte` INTEGER NOT NULL AUTO_INCREMENT,
    `id_mensaje` INTEGER NOT NULL,
    `id_usuario` INTEGER NOT NULL,
    `motivo` VARCHAR(300) NOT NULL,
    `estado` ENUM('pendiente', 'atendido', 'descartado') NOT NULL DEFAULT 'pendiente',
    `fecha` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uq_reporte`(`id_mensaje`, `id_usuario`),
    INDEX `idx_reportes_estado`(`estado`, `fecha`),
    INDEX `id_usuario`(`id_usuario`),
    PRIMARY KEY (`id_reporte`),
    CONSTRAINT `Foro_Reporte_ibfk_1` FOREIGN KEY (`id_mensaje`) REFERENCES `Foro_Mensaje`(`id_mensaje`) ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT `Foro_Reporte_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `Usuario`(`id_usuario`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
