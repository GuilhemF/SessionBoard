<?php
/** GET /api/sessions.php?month=YYYY-MM — sessions du mois avec derniere inscription. */

require __DIR__ . '/lib/db.php';

require_method('GET');
$month = month_param();
$pdo = db();
ensure_month_sessions($pdo, $month);

$stmt = $pdo->prepare(
    "SELECT id, date, is_locked FROM sessions WHERE date LIKE ? ORDER BY date"
);
$stmt->execute([$month . '-%']);

$sessions = [];
foreach ($stmt->fetchAll() as $row) {
    $sessions[] = [
        'id' => (int) $row['id'],
        'date' => $row['date'],
        'is_locked' => (bool) $row['is_locked'],
        'locked' => effective_lock($row['date'], (int) $row['is_locked']),
        'last' => last_inscription($pdo, (int) $row['id']),
    ];
}

json_out(['month' => $month, 'sessions' => $sessions]);
