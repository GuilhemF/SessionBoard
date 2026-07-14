<?php
/**
 * GET  /api/admin/emails.php                    — liste des emails
 * POST /api/admin/emails.php {action:"delete", id} — suppression manuelle
 */

require __DIR__ . '/../lib/db.php';

require_admin();
$method = $_SERVER['REQUEST_METHOD'] ?? '';

if ($method === 'GET') {
    $rows = db()->query('SELECT id, email, added_at FROM emails ORDER BY added_at DESC')->fetchAll();
    $emails = array_map(static fn(array $r) => [
        'id' => (int) $r['id'],
        'email' => $r['email'],
        'added_at' => $r['added_at'],
    ], $rows);
    json_out(['emails' => $emails]);
}

if ($method === 'POST') {
    $data = read_json();
    if (($data['action'] ?? '') !== 'delete') {
        json_error('Action inconnue.', 400);
    }
    $id = (int) ($data['id'] ?? 0);
    $stmt = db()->prepare('DELETE FROM emails WHERE id = ?');
    $stmt->execute([$id]);
    if ($stmt->rowCount() === 0) {
        json_error('Email introuvable.', 404);
    }
    json_out(['ok' => true]);
}

json_error('Méthode non autorisée.', 405);
