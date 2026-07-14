<?php
/** GET /api/admin/me.php — statut de la session admin. */

require __DIR__ . '/../lib/db.php';

require_method('GET');
start_admin_session();
json_out(['authenticated' => !empty($_SESSION['admin'])]);
