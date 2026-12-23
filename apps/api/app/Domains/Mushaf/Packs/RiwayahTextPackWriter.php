<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Packs;

use App\Domains\Mushaf\Records\RiwayahTextVerse;
use PDO;

/**
 * Writes one riwayah text pack file (ADR 0100): the meta table, one row per ayah and the font. Its own PDO, like the SVG mushaf
 * writers, so the font bytes are bound as a blob. Text is bound as given: it is never normalised or re-encoded.
 */
final class RiwayahTextPackWriter
{
    private ?PDO $pdo;

    private function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
    }

    public static function create(string $path): self
    {
        $directory = dirname($path);

        if (! is_dir($directory) && ! mkdir($directory, 0775, true) && ! is_dir($directory)) {
            throw new \RuntimeException('Could not create the directory for the riwayah text pack.');
        }

        $pdo = new PDO('sqlite:'.$path, options: [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $pdo->exec('PRAGMA journal_mode = DELETE');
        $pdo->exec('PRAGMA foreign_keys = OFF');

        return new self($pdo);
    }

    public function begin(): void
    {
        $this->connection()->beginTransaction();
    }

    public function commit(): void
    {
        $this->connection()->commit();
    }

    public function createSchema(): void
    {
        $this->connection()->exec(<<<'SQL'
            CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
            CREATE TABLE verses (
              surah INTEGER NOT NULL, ayah INTEGER NOT NULL,
              text TEXT NOT NULL, mark TEXT NOT NULL,
              page INTEGER NOT NULL, juz INTEGER NOT NULL,
              hafs_first INTEGER NOT NULL, hafs_last INTEGER NOT NULL, hafs_words TEXT NOT NULL,
              PRIMARY KEY (surah, ayah)
            ) WITHOUT ROWID;
            CREATE TABLE font (name TEXT PRIMARY KEY, bytes BLOB NOT NULL);
            SQL);
    }

    /**
     * @param  array<string, string>  $values
     */
    public function writeMeta(array $values): void
    {
        $statement = $this->connection()->prepare('INSERT INTO meta (key, value) VALUES (?, ?)');

        foreach ($values as $key => $value) {
            $statement->execute([$key, $value]);
        }
    }

    public function insertVerse(RiwayahTextVerse $verse): void
    {
        $statement = $this->connection()->prepare('INSERT INTO verses (surah, ayah, text, mark, page, juz, hafs_first, hafs_last, hafs_words) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $statement->execute([
            $verse->surah,
            $verse->ayah,
            $verse->text,
            $verse->mark,
            $verse->page,
            $verse->juz,
            $verse->hafsFirst,
            $verse->hafsLast,
            $verse->hafsWords,
        ]);
    }

    /**
     * The font bytes are stored exactly as released; they are never re-encoded or subset here.
     */
    public function insertFont(string $name, string $bytes): void
    {
        $statement = $this->connection()->prepare('INSERT INTO font (name, bytes) VALUES (?, ?)');
        $statement->bindValue(1, $name);
        $statement->bindValue(2, $bytes, PDO::PARAM_LOB);
        $statement->execute();
    }

    public function close(): void
    {
        $this->pdo = null;
    }

    private function connection(): PDO
    {
        if ($this->pdo === null) {
            throw new \LogicException('The riwayah text pack writer is closed.');
        }

        return $this->pdo;
    }
}
