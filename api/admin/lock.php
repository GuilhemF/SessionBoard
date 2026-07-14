<?php
/** POST /api/admin/lock.php {session_id, locked} — verrouille/deverrouille une date. */

require __DIR__ . '/../lib/db.php';

require_method('POST');
require_admin();
$data = read_json();

$sessionId = (int) ($data['session_id'] ?? 0);
$locked = (bool) ($data['locked'] ?? false);

$pdo = db();
$stmt = $pdo->prepare('SELECT date FROM sessions WHERE id = ?');
$stmt->execute([$sessionId]);
$session = $stmt->fetch();

if (!$session) {
    json_error('Séance introuvable.', 404);
}
if ($session['date'] < today()) {
    json_error('Les dates passées sont verrouillées automatiquement.', 400);
}

$pdo->prepare('UPDATE sessions SET is_locked = ? WHERE id = ?')
    ->execute([$locked ? 1 : 0, $sessionId]);
json_out(['ok' => true]);
