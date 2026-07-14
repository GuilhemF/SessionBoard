<?php
/**
 * Premiere installation : cree les tables et le compte admin unique.
 * A ouvrir une fois dans le navigateur apres upload, puis SUPPRIMER ce fichier.
 * Refuse de s'executer si un compte admin existe deja.
 */

require __DIR__ . '/lib/db.php';

$pdo = db();
$hasAdmin = (bool) $pdo->query('SELECT COUNT(*) FROM admin')->fetchColumn();

if ($_SERVER['REQUEST_METHOD'] === 'POST' && !$hasAdmin) {
    $password = (string) ($_POST['password'] ?? '');
    if (strlen($password) < 8) {
        $error = 'Le mot de passe doit faire au moins 8 caractères.';
    } else {
        $pdo->prepare('INSERT INTO admin (password_hash) VALUES (?)')
            ->execute([password_hash($password, PASSWORD_DEFAULT)]);
        $done = true;
    }
}

header('Content-Type: text/html; charset=utf-8');
?>
<!doctype html>
<html lang="fr">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Installation</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 26rem; margin: 4rem auto; padding: 0 1rem; color: #182420; }
  input, button { font: inherit; padding: .6rem .8rem; border-radius: .5rem; border: 1px solid #bbb; width: 100%; box-sizing: border-box; }
  button { background: #1d5b45; color: #fff; border: none; margin-top: .75rem; cursor: pointer; }
  .msg { padding: .75rem 1rem; border-radius: .5rem; background: #e3efe7; margin-bottom: 1rem; }
  .err { background: #f3e2dc; }
</style>
<h1>Installation</h1>
<?php if ($hasAdmin): ?>
  <p class="msg">Un compte admin existe déjà. Rien à faire — supprimez ce fichier (<code>api/install.php</code>) du serveur.</p>
<?php elseif (!empty($done)): ?>
  <p class="msg">Compte admin créé. <strong>Supprimez maintenant ce fichier</strong> (<code>api/install.php</code>) du serveur, puis connectez-vous sur <a href="/admin/">/admin</a>.</p>
<?php else: ?>
  <?php if (!empty($error)): ?><p class="msg err"><?= htmlspecialchars($error) ?></p><?php endif; ?>
  <p>Base créée. Choisissez le mot de passe admin (8 caractères minimum) :</p>
  <form method="post">
    <input type="password" name="password" minlength="8" required autofocus>
    <button type="submit">Créer le compte admin</button>
  </form>
<?php endif; ?>
