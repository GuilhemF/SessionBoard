<?php
/** POST /api/admin/login.php {password} */

require __DIR__ . '/../lib/db.php';

require_method('POST');
$data = read_json();
$password = (string) ($data['password'] ?? '');

$row = db()->query('SELECT password_hash FROM admin ORDER BY id LIMIT 1')->fetch();
if (!$row) {
    json_error("Aucun compte admin configuré. Lancez d'abord api/install.php.", 409);
}

if (!password_verify($password, $row['password_hash'])) {
    usleep(400000); // freine les tentatives en rafale
    json_error('Mot de passe incorrect.', 401);
}

start_admin_session();
session_regenerate_id(true);
$_SESSION['admin'] = true;
json_out(['ok' => true]);
