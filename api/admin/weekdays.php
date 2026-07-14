<?php
/**
 * POST /api/admin/weekdays.php {weekdays: [1,4]}
 * Configure les jours recurrents du groupe (1 = lundi ... 7 = dimanche).
 * La generation des dates elle-meme est automatique et paresseuse : elle a
 * lieu a chaque lecture d'un mois (voir ensure_month_sessions dans lib/db.php).
 */

require __DIR__ . '/../lib/db.php';

require_method('POST');
require_admin();
$data = read_json();

$weekdays = $data['weekdays'] ?? [];
if (!is_array($weekdays) || $weekdays === []) {
    json_error('Choisissez au moins un jour de la semaine.', 400);
}
$weekdays = array_values(array_unique(array_map('intval', $weekdays)));
sort($weekdays);
foreach ($weekdays as $wd) {
    if ($wd < 1 || $wd > 7) {
        json_error('Jour de semaine invalide (1 = lundi ... 7 = dimanche).', 400);
    }
}

db()->prepare('INSERT INTO settings (key, value) VALUES (?, ?)
               ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    ->execute(['recurring_weekdays', json_encode($weekdays)]);

json_out(['ok' => true]);
