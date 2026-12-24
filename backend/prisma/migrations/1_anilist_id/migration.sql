-- mal_id se conserva, pero deja de ser único: dos fichas de AniList pueden compartirlo.
ALTER TABLE `Anime` ADD COLUMN `anilist_id` INTEGER NULL;
CREATE UNIQUE INDEX `anilist_id` ON `Anime`(`anilist_id`);
DROP INDEX `mal_id` ON `Anime`;
CREATE INDEX `mal_id` ON `Anime`(`mal_id`);
