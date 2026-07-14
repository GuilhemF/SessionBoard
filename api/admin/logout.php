<?php
/** POST /api/admin/logout.php */

require __DIR__ . '/../lib/db.php';

require_method('POST');
start_admin_session();
$_SESSION = [];
session_destroy();
json_out(['ok' => true]);
