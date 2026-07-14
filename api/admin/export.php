<?php
/** GET /api/admin/export.php — telecharge la liste d'emails en CSV. */

require __DIR__ . '/../lib/db.php';

require_method('GET');
require_admin();

$rows = db()->query('SELECT email, added_at FROM emails ORDER BY added_at')->fetchAll();

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="emails-' . date('Y-m-d') . '.csv"');

$out = fopen('php://output', 'w');
// BOM UTF-8 pour ouverture directe dans Excel
fwrite($out, "\xEF\xBB\xBF");
fputcsv($out, ['email', 'date_ajout'], ';', '"', '\\');
foreach ($rows as $row) {
    fputcsv($out, [$row['email'], $row['added_at']], ';', '"', '\\');
}
fclose($out);
exit;
