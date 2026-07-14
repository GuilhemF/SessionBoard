<?php
/**
 * Bootstrap commun de l'API : PDO SQLite, schema, helpers JSON et session admin.
 * Chemin de la base surchargable via api/config.php (define('SB_DB_PATH', ...)).
 */

declare(strict_types=1);

date_default_timezone_set('Europe/Paris');

$configFile = __DIR__ . '/../config.php';
if (is_file($configFile)) {
    require $configFile;
}
if (!defined('SB_DB_PATH')) {
    define('SB_DB_PATH', __DIR__ . '/../../data/sessionboard.db');
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $dir = dirname(SB_DB_PATH);
    if (!is_dir($dir)) {
        mkdir($dir, 0775, true);
    }

    $pdo = new PDO('sqlite:' . SB_DB_PATH, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA journal_mode = WAL');
    $pdo->exec('PRAGMA foreign_keys = ON');

    $pdo->exec('CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL UNIQUE,
        is_locked INTEGER DEFAULT 0
    )');
    $pdo->exec('CREATE TABLE IF NOT EXISTS inscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL,
        prenom TEXT NOT NULL,
        theme TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (session_id) REFERENCES sessions(id)
    )');
    $pdo->exec('CREATE TABLE IF NOT EXISTS admin (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        password_hash TEXT NOT NULL
    )');
    $pdo->exec('CREATE TABLE IF NOT EXISTS emails (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        added_at TEXT NOT NULL
    )');
    $pdo->exec('CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )');

    return $pdo;
}

function json_out(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(string $message, int $status): never
{
    json_out(['error' => $message], $status);
}

function read_json(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw ?: '', true);
    if (!is_array($data)) {
        json_error('Corps JSON invalide.', 400);
    }
    return $data;
}

function require_method(string $method): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) {
        json_error('Méthode non autorisée.', 405);
    }
}

function start_admin_session(): void
{
    session_name('sbadmin');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    session_start();
}

function require_admin(): void
{
    start_admin_session();
    if (empty($_SESSION['admin'])) {
        json_error('Authentification requise.', 401);
    }
}

function today(): string
{
    return date('Y-m-d');
}

/** Valide un parametre mois "YYYY-MM" et le renvoie, sinon 400. */
function month_param(): string
{
    $month = $_GET['month'] ?? '';
    if (!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month)) {
        json_error('Paramètre month attendu au format YYYY-MM.', 400);
    }
    return $month;
}

/** Une session est effectivement verrouillee si l'admin l'a verrouillee ou si la date est passee. */
function effective_lock(string $date, int $isLocked): bool
{
    return $isLocked === 1 || $date < today();
}

/**
 * Cree en base les sessions manquantes du mois pour les jours recurrents
 * configures (reglage "recurring_weekdays", 1=lundi ... 7=dimanche ; [1,4] par
 * defaut si jamais configure). Idempotent (INSERT OR IGNORE sur date UNIQUE).
 * Bornee a une fenetre raisonnable pour eviter qu'un appel public avec un mois
 * arbitraire ne remplisse la base indefiniment.
 */
function ensure_month_sessions(PDO $pdo, string $month): void
{
    [$year, $mon] = array_map('intval', explode('-', $month));
    $target = new DateTimeImmutable(sprintf('%04d-%02d-01', $year, $mon));
    $now = new DateTimeImmutable('first day of this month');
    $diffMonths = ((int) $target->format('Y') - (int) $now->format('Y')) * 12
        + ((int) $target->format('n') - (int) $now->format('n'));
    if ($diffMonths < -36 || $diffMonths > 24) {
        return;
    }

    $value = $pdo->query("SELECT value FROM settings WHERE key = 'recurring_weekdays'")
        ->fetchColumn();
    $weekdays = $value ? json_decode($value, true) : [1, 4];
    if (!is_array($weekdays) || $weekdays === []) {
        return;
    }

    $insert = $pdo->prepare('INSERT OR IGNORE INTO sessions (date) VALUES (?)');
    $daysInMonth = (int) $target->format('t');
    for ($day = 1; $day <= $daysInMonth; $day++) {
        $date = sprintf('%04d-%02d-%02d', $year, $mon, $day);
        $isoWeekday = (int) (new DateTimeImmutable($date))->format('N');
        if (in_array($isoWeekday, $weekdays, true)) {
            $insert->execute([$date]);
        }
    }
}

/** Derniere inscription d'une session, ou null. */
function last_inscription(PDO $pdo, int $sessionId): ?array
{
    $stmt = $pdo->prepare(
        'SELECT prenom, theme, created_at FROM inscriptions
         WHERE session_id = ? ORDER BY created_at DESC, id DESC LIMIT 1'
    );
    $stmt->execute([$sessionId]);
    $row = $stmt->fetch();
    return $row ?: null;
}
