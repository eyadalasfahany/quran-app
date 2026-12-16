<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Packs;

use PDO;

/**
 * Writes one tajweed overlay pack file (ADR 0121 Part B). Its own PDO, like SvgMushafPackWriter, so the page bytes are bound as blobs.
 */
final class TajweedPackWriter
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
            throw new \RuntimeException('Could not create the directory for the tajweed pack.');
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
            CREATE TABLE pages (page INTEGER PRIMARY KEY, tqp BLOB NOT NULL, origin_x REAL NOT NULL, origin_y REAL NOT NULL);
            CREATE TABLE runs (
              page INTEGER NOT NULL, first INTEGER NOT NULL, count INTEGER NOT NULL, colour INTEGER NOT NULL,
              surah INTEGER NOT NULL, ayah INTEGER NOT NULL, position INTEGER NOT NULL,
              PRIMARY KEY (page, first)
            ) WITHOUT ROWID;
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

    /**
     * The blob is stored exactly as given: it is already encoded, and is never re-encoded here.
     *
     * @param  float  $originX  The raw viewBox min-x.
     * @param  float  $originY  The raw viewBox min-y.
     */
    public function insertPage(int $page, string $tqp, float $originX, float $originY): void
    {
        $statement = $this->connection()->prepare('INSERT INTO pages (page, tqp, origin_x, origin_y) VALUES (?, ?, ?, ?)');
        $statement->bindValue(1, $page, PDO::PARAM_INT);
        $statement->bindValue(2, $tqp, PDO::PARAM_LOB);
        $statement->bindValue(3, $originX);
        $statement->bindValue(4, $originY);
        $statement->execute();
    }

    /**
     * @param  array{page: int, first: int, count: int, colour: int, surah: int, ayah: int, position: int}  $row
     */
    public function insertRun(array $row): void
    {
        $statement = $this->connection()->prepare('INSERT INTO runs (page, first, count, colour, surah, ayah, position) VALUES (?, ?, ?, ?, ?, ?, ?)');
        $statement->execute([$row['page'], $row['first'], $row['count'], $row['colour'], $row['surah'], $row['ayah'], $row['position']]);
    }

    public function close(): void
    {
        $this->pdo = null;
    }

    private function connection(): PDO
    {
        if ($this->pdo === null) {
            throw new \LogicException('The tajweed pack writer is closed.');
        }

        return $this->pdo;
    }
}
