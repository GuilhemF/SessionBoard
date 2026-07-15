<?php
/**
 * Installation / reset du compte admin.
 * A ouvrir une fois dans le navigateur apres upload, puis SUPPRIMER ce fichier.
 *
 * Volontairement SANS garde-fou : chaque soumission ecrase le compte admin
 * existant, ce qui permet de reinitialiser un mot de passe perdu en reuploadant
 * simplement ce fichier. Il tente de se supprimer lui-meme apres coup ; si les
 * permissions l'en empechent, supprimez-le manuellement.
 */

require __DIR__ . '/lib/db.php';

$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $password = (string) ($_POST['password'] ?? '');
    $pdo->exec('DELETE FROM admin');
    $pdo->prepare('INSERT INTO admin (password_hash) VALUES (?)')
        ->execute([password_hash($password, PASSWORD_DEFAULT)]);
    $done = true;
    $selfDeleted = @unlink(__FILE__);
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
<?php if (!empty($done)): ?>
  <p class="msg">Compte admin défini. Connectez-vous sur <a href="/admin/">/admin</a>.</p>
  <?php if (!empty($selfDeleted)): ?>
    <p class="msg">Ce fichier (<code>api/install.php</code>) s'est supprimé automatiquement.</p>
  <?php else: ?>
    <p class="msg err"><strong>Supprimez maintenant ce fichier</strong> (<code>api/install.php</code>) du serveur : tant qu'il est en ligne, n'importe qui peut réinitialiser le mot de passe admin.</p>
  <?php endif; ?>
<?php else: ?>
  <p>Choisissez le mot de passe admin. <strong>Attention</strong> : ceci écrase le compte admin existant.</p>
  <form method="post">
    <input type="password" name="password" required autofocus>
    <button type="submit">Définir le mot de passe admin</button>
  </form>
<?php endif; ?>
