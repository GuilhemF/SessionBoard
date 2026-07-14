<?php
/**
 * POST /api/inscriptions.php {session_id, prenom, theme}
 * Ajoute une inscription (l'historique est conserve : la derniere ligne "ecrase"
 * visuellement la precedente sur la page publique).
 */

require __DIR__ . '/lib/db.php';

require_method('POST');
$data = read_json();

$sessionId = (int) ($data['session_id'] ?? 0);
$prenom = trim((string) ($data['prenom'] ?? ''));
$theme = trim((string) ($data['theme'] ?? ''));

if ($sessionId <= 0 || $prenom === '' || $theme === '') {
    json_error('Prénom et thème sont requis.', 400);
}
if (mb_strlen($prenom) > 60 || mb_strlen($theme) > 120) {
    json_error('Prénom ou thème trop long.', 400);
}

$pdo = db();
$stmt = $pdo->prepare('SELECT date, is_locked FROM sessions WHERE id = ?');
$stmt->execute([$sessionId]);
$session = $stmt->fetch();

if (!$session) {
    json_error('Séance introuvable.', 404);
}
if (effective_lock($session['date'], (int) $session['is_locked'])) {
    json_error('Cette date est verrouillée, inscription impossible.', 403);
}

$stmt = $pdo->prepare(
    'INSERT INTO inscriptions (session_id, prenom, theme, created_at) VALUES (?, ?, ?, ?)'
);
$stmt->execute([$sessionId, $prenom, $theme, date('c')]);

json_out(['ok' => true], 201);
