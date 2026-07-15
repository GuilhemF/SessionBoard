<?php
/**
 * POST /api/admin/set-session.php {session_id, prenom, theme}
 * Edition admin du contenu d'une seance, y compris les dates passees ou
 * verrouillees (le verrouillage ne s'applique qu'aux inscriptions publiques).
 *
 * - prenom + theme fournis : ajoute une inscription qui devient l'actuelle
 *   (historique conserve, coherent avec le modele "derniere ligne = actuelle").
 * - prenom et theme vides : vide la seance (supprime ses inscriptions), meme si
 *   quelqu'un s'etait inscrit.
 */

require __DIR__ . '/../lib/db.php';

require_method('POST');
require_admin();
$data = read_json();

$sessionId = (int) ($data['session_id'] ?? 0);
$prenom = trim((string) ($data['prenom'] ?? ''));
$theme = trim((string) ($data['theme'] ?? ''));

$pdo = db();
$stmt = $pdo->prepare('SELECT id FROM sessions WHERE id = ?');
$stmt->execute([$sessionId]);
if (!$stmt->fetch()) {
    json_error('Séance introuvable.', 404);
}

// Vider la seance : les deux champs vides.
if ($prenom === '' && $theme === '') {
    $pdo->prepare('DELETE FROM inscriptions WHERE session_id = ?')
        ->execute([$sessionId]);
    json_out(['ok' => true, 'cleared' => true]);
}

// Sinon, edition : les deux champs sont requis.
if ($prenom === '' || $theme === '') {
    json_error('Renseignez le prénom et le thème, ou laissez les deux vides pour vider la séance.', 400);
}
if (mb_strlen($prenom) > 60 || mb_strlen($theme) > 120) {
    json_error('Prénom ou thème trop long.', 400);
}

$pdo->prepare(
    'INSERT INTO inscriptions (session_id, prenom, theme, created_at) VALUES (?, ?, ?, ?)'
)->execute([$sessionId, $prenom, $theme, date('c')]);

json_out(['ok' => true], 201);
