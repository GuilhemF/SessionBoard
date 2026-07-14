<?php
/**
 * POST /api/emails.php {email} — comportement toggle :
 * email absent de la base -> inscription ; email deja present -> desinscription.
 */

require __DIR__ . '/lib/db.php';

require_method('POST');
$data = read_json();

$email = strtolower(trim((string) ($data['email'] ?? '')));
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 254) {
    json_error('Adresse email invalide.', 400);
}

$pdo = db();
$stmt = $pdo->prepare('SELECT id FROM emails WHERE email = ?');
$stmt->execute([$email]);
$existing = $stmt->fetch();

if ($existing) {
    $pdo->prepare('DELETE FROM emails WHERE id = ?')->execute([$existing['id']]);
    json_out(['action' => 'unsubscribed']);
}

$pdo->prepare('INSERT INTO emails (email, added_at) VALUES (?, ?)')
    ->execute([$email, date('c')]);
json_out(['action' => 'subscribed'], 201);
