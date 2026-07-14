<?php
/**
 * GET /api/admin/sessions.php?month=YYYY-MM
 * Sessions du mois avec historique complet des inscriptions, plus la
 * configuration des jours recurrents.
 */

require __DIR__ . '/../lib/db.php';

require_method('GET');
require_admin();
$month = month_param();
$pdo = db();
ensure_month_sessions($pdo, $month);

$stmt = $pdo->prepare('SELECT id, date, is_locked FROM sessions WHERE date LIKE ? ORDER BY date');
$stmt->execute([$month . '-%']);

$histStmt = $pdo->prepare(
    'SELECT id, prenom, theme, created_at FROM inscriptions
     WHERE session_id = ? ORDER BY created_at DESC, id DESC'
);

$sessions = [];
foreach ($stmt->fetchAll() as $row) {
    $histStmt->execute([(int) $row['id']]);
    $history = array_map(static fn(array $h) => [
        'id' => (int) $h['id'],
        'prenom' => $h['prenom'],
        'theme' => $h['theme'],
        'created_at' => $h['created_at'],
    ], $histStmt->fetchAll());

    $sessions[] = [
        'id' => (int) $row['id'],
        'date' => $row['date'],
        'is_locked' => (bool) $row['is_locked'],
        'locked' => effective_lock($row['date'], (int) $row['is_locked']),
        'last' => $history[0] ?? null,
        'history' => $history,
    ];
}

$weekdaysRow = $pdo->prepare('SELECT value FROM settings WHERE key = ?');
$weekdaysRow->execute(['recurring_weekdays']);
$value = $weekdaysRow->fetchColumn();
$weekdays = $value ? json_decode($value, true) : [1, 4]; // defaut lundi/jeudi (1=lundi ... 7=dimanche)

json_out(['month' => $month, 'weekdays' => $weekdays, 'sessions' => $sessions]);
