# SessionBoard

Application de gestion des inscriptions aux seances recurrentes d'un groupe (deux soirs par semaine, par defaut lundi et jeudi). Elle remplace un planning papier : chacun scanne un QR code affiche en seance et s'inscrit sur une date, sans compte ni login.

- **Front** : Astro (build 100 % statique) + islands React pour les parties interactives, Tailwind CSS 4, composants facon shadcn entierement personnalises
- **Back** : PHP natif (aucun framework), API REST sous `/api`
- **Base** : SQLite via PDO, fichier unique non accessible en HTTP
- **Hebergement cible** : mutualise OVH (Apache + PHP), aucun Node en production

## Fonctionnalites

### Page publique `/`
- Tableau du mois, une ligne par date (facon planning papier), navigation libre vers les mois passes et futurs (les dates passees sont en lecture seule)
- Date libre : bouton « S'inscrire » ouvre un formulaire (prenom + theme, select de themes usuels ou theme libre)
- Date prise : affiche le dernier inscrit ; « Remplacer » permet de s'inscrire par-dessus (ecrasement, avec avertissement)
- Date verrouillee (par l'admin ou parce que passee) : inscription desactivee
- Section « Recevoir les infos par email » : un seul champ, comportement toggle (email inconnu = inscription, email deja en base = desinscription)

### Impression / PDF
- Pas de page dediee : un bouton « Imprimer / Enregistrer en PDF » sur le planning declenche `window.print()` (CSS `@media print` dedie, pas de generation PDF cote serveur). La feuille imprimable est integree a la page (masquee a l'ecran, visible seulement a l'impression).
- Le titre du document est force a `AAAA-MM-planning` le temps de l'impression : le PDF enregistre par le navigateur s'appelle donc `2026-07-planning.pdf`.
- Mise en page sur **un seul A4**, calquee sur le planning papier d'origine, dans l'ordre : banner (optionnel) > titre centre (mois) > texte haut editable centre > tableau bordure/centre (jour / date / theme / animateur, **sans colonne statut**) > phrase d'invitation + QR code centres > coordonnees editables centrees.
- Assets deposes a la racine du site (voir « Assets a deposer » plus bas) : `banner.png`, `qrcode.png` (optionnels), `header.md`, `footer.md` (textes editables).

### Espace admin `/admin/`
- Login par mot de passe unique (hash bcrypt en base, session PHP)
- Pour chaque date : historique complet des inscriptions, y compris celles ecrasees (badge « Actuelle » / « Ecrasee » avec horodatage)
- Verrouillage / deverrouillage par date (les dates passees sont verrouillees d'office)
- Configuration des jours recurrents (simple toggle, sauvegarde immediate) : les dates du mois — passe ou futur — se generent ensuite automatiquement des qu'un mois est consulte, sans action manuelle
- Liste des emails, suppression manuelle, export CSV (separateur `;`, BOM UTF-8 pour Excel)

### Hors perimetre (volontairement)
- Pas de generation dynamique de QR code (fichier image fourni manuellement)
- Pas d'envoi d'emails : la liste sert uniquement a l'export CSV
- Pas de deploiement automatise : upload manuel par FTP/SFTP

## Arborescence

```
sessionboard/
├── src/                     Front Astro + React
│   ├── pages/               index, imprimer, admin
│   ├── components/          Islands (PublicCalendar, PrintSheet, AdminApp, EmailSignup)
│   │   └── ui/              Composants de base (Button, Field, Sheet, icons)
│   ├── lib/                 Client API, helpers dates, cn()
│   └── styles/global.css    Design tokens Tailwind 4 (@theme) + CSS print
├── public/                  Assets statiques (favicon, .htaccess, qrcode.png a ajouter)
├── api/                     API PHP (a uploader telle quelle)
│   ├── lib/db.php           Bootstrap : PDO, creation du schema, helpers
│   ├── sessions.php         GET  seances d'un mois (public)
│   ├── inscriptions.php     POST inscription / ecrasement
│   ├── emails.php           POST toggle inscription liste email
│   ├── install.php          Installation / reset du mdp admin (s'auto-supprime ; a verifier)
│   └── admin/               login, logout, me, sessions (historique), lock,
│                            weekdays (config jours recurrents), emails, export (CSV)
├── data/                    Base SQLite (creee automatiquement) + .htaccess de blocage
└── dist/                    Build statique genere par `npm run build`
```

## Modele de donnees (SQLite)

```sql
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL UNIQUE,       -- YYYY-MM-DD
  is_locked INTEGER DEFAULT 0
);

CREATE TABLE inscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  prenom TEXT NOT NULL,
  theme TEXT NOT NULL,
  created_at TEXT NOT NULL,        -- ISO datetime
  FOREIGN KEY (session_id) REFERENCES sessions(id)
);

CREATE TABLE admin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  password_hash TEXT NOT NULL
);

CREATE TABLE emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  added_at TEXT NOT NULL
);

-- Ajout par rapport au schema initial : memorise le choix des jours recurrents
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

Regle d'affichage cle : la page publique ne montre que la **derniere** ligne de `inscriptions` pour une date (tri `created_at DESC`). Une nouvelle inscription n'efface rien : elle s'ajoute, et l'admin voit tout l'historique (qui a ecrase qui, et quand).

Le schema est cree automatiquement au premier appel API (`CREATE TABLE IF NOT EXISTS`). Aucune migration a lancer.

### Generation automatique des dates

Il n'y a pas de bouton « generer » : chaque fois qu'un mois est consulte (page publique ou admin, passe ou futur), le back-end cree en base les dates manquantes qui correspondent aux jours recurrents configures (`ensure_month_sessions()` dans `api/lib/db.php`, appelee par `sessions.php` et `admin/sessions.php`). L'operation est idempotente (`INSERT OR IGNORE` sur la colonne `date`, qui est `UNIQUE`) et bornee a une fenetre de -36/+24 mois autour du mois courant pour eviter qu'une requete publique avec un mois arbitraire ne remplisse la base indefiniment.

Par defaut (avant toute configuration), les jours recurrents sont lundi et jeudi — l'application fonctionne donc immediatement apres l'installation, sans configuration prealable. L'admin peut changer ces jours a tout moment (`/api/admin/weekdays.php`) ; le changement s'applique au prochain chargement de chaque mois, sans toucher aux dates deja generees.

## API

| Endpoint | Methode | Auth | Description |
|---|---|---|---|
| `/api/sessions.php?month=YYYY-MM` | GET | non | Seances du mois + derniere inscription |
| `/api/inscriptions.php` | POST | non | `{session_id, prenom, theme}` ; refuse si date verrouillee ou passee |
| `/api/emails.php` | POST | non | `{email}` ; toggle inscription/desinscription |
| `/api/admin/login.php` | POST | non | `{password}` ; ouvre la session |
| `/api/admin/logout.php` | POST | oui | Ferme la session |
| `/api/admin/me.php` | GET | non | `{authenticated: bool}` |
| `/api/admin/sessions.php?month=` | GET | oui | Seances + historique complet + jours recurrents (genere les dates manquantes du mois au passage) |
| `/api/admin/lock.php` | POST | oui | `{session_id, locked}` |
| `/api/admin/weekdays.php` | POST | oui | `{weekdays:[1..7]}` ; configure les jours recurrents (1 = lundi). Ne cree aucune date : la generation est automatique et paresseuse (voir plus haut) |
| `/api/admin/emails.php` | GET / POST | oui | Liste / `{action:"delete", id}` |
| `/api/admin/export.php` | GET | oui | Telechargement CSV |

Les erreurs sont renvoyees en JSON : `{"error": "message"}` avec le code HTTP approprie.

## Developpement local

Prerequis : Node 20+, PHP 8+ avec `pdo_sqlite` (inclus par defaut). Aucun MAMP/WAMP requis : PHP embarque un serveur web suffisant pour ce projet.

### Developpement actif (hot-reload)

```bash
npm install
npm run api    # terminal 1 : PHP sur 127.0.0.1:8788 (sert /api)
npm run dev    # terminal 2 : Astro sur localhost:4321, proxy /api -> PHP
```

Puis ouvrir `http://localhost:4321/api/install.php` une fois pour creer la base et le mot de passe admin. Les modifications dans `src/` se rechargent automatiquement ; les modifications dans `api/` sont prises en compte immediatement (PHP n'a pas de cache).

### Tester le build de production tel qu'il sera deploye

Pour verifier le site exactement comme il se comportera une fois uploade (chemins absolus resolus a la racine du domaine), il faut servir `dist/` a la racine — pas dans un sous-dossier (evite le probleme classique de CSS/JS en 404 quand on depose le site dans un sous-dossier d'un serveur local type MAMP).

```bash
npm run build
ln -sf "$(pwd)/api" dist/api      # lien symbolique, pas une copie
ln -sf "$(pwd)/data" dist/data
php -S 127.0.0.1:8888 -t dist
```

Puis ouvrir `http://127.0.0.1:8888/` (style, calendrier, API et install.php fonctionnent tous a la racine, comme en prod). Attention : `npm run build` vide `dist/` a chaque execution et supprime ces liens symboliques — il faut relancer les deux `ln -sf` apres chaque rebuild.

## Build et deploiement (OVH mutualise)

```bash
npm run build   # genere dist/
```

Aucun script de deploiement : l'upload se fait manuellement (FTP/SFTP). Structure a obtenir sur le serveur (`www/` = racine web) :

```
www/
├── index.html, admin/, _astro/, ...             <- contenu de dist/
├── .htaccess                                     <- inclus dans dist/ (cache assets + noindex)
├── robots.txt                                    <- inclus dans dist/ (blocage robots IA)
├── qrcode.png, banner.png                        <- assets impression, optionnels (voir ci-dessous)
├── header.md, footer.md                          <- textes editables de l'impression (voir ci-dessous)
├── api/                                          <- dossier api/ du projet
└── data/                                         <- dossier data/ avec son .htaccess
```

Etapes :

1. Uploader le **contenu** de `dist/` a la racine de `www/`
2. Uploader le dossier `api/` tel quel dans `www/api/`
3. Uploader le dossier `data/` (il contient un `.htaccess` qui bloque tout acces HTTP direct a la base ; la base elle-meme sera creee automatiquement)
4. Ouvrir `https://votre-domaine/api/install.php`, choisir le mot de passe admin. Le fichier tente de **se supprimer automatiquement** apres coup ; s'il indique qu'il n'a pas pu (permissions), **supprimer `api/install.php` du serveur** manuellement
5. Se connecter sur `/admin/`, cocher les jours recurrents et generer les dates du mois

**Reset du mot de passe admin (mdp perdu) :** re-uploader `api/install.php` et le rouvrir. C'est **volontaire** : le fichier n'a pas de garde-fou et **ecrase** le compte admin existant a chaque soumission, ce qui permet de reinitialiser un mot de passe perdu sans toucher aux autres donnees (seule la table `admin` est reecrite). En contrepartie, tant qu'il est en ligne c'est une porte de reset ouverte a tous : il tente de se supprimer seul, mais **verifier qu'il a bien disparu** apres usage.

### Deplacer la base hors de la racine web (recommande)

Par defaut la base vit dans `www/data/` (protegee par `.htaccess`). Pour la sortir completement de la racine web, creer `www/api/config.php` :

```php
<?php
define('SB_DB_PATH', '/home/votrecompte/data/sessionboard.db');
```

Le dossier doit etre accessible en ecriture par PHP.

### Assets a deposer (impression)

Convention type « screenshot de theme WordPress » : deposer manuellement les fichiers a la racine de `www/` (en dev, dans `public/`). Tous sont optionnels et geres avec un fallback silencieux : un asset absent est simplement masque, le reste de la feuille s'imprime normalement. La feuille est calibree pour tenir sur **un seul A4** (largeur utile 186 mm, marges 12 mm).

- **`qrcode.png`** — QR code vers l'URL publique du site. Affiche a 26 x 26 mm. Resolution ideale : **600 x 600 px** (carre), noir pur sur fond blanc ou transparent, en conservant la zone de silence. Le minimum a 300 DPI est ~310 px ; 600 px assure un scan net.
  Genere via [qrcode-monkey.com](https://www.qrcode-monkey.com/) (ou en ligne de commande : `qrencode -o qrcode.png -s 16 "https://votre-domaine/"`).
- **`banner.png`** — banniere/logo en haut de la feuille. Affichee pleine largeur (jusqu'a 186 mm), hauteur plafonnee a 42 mm, mise a l'echelle en conservant le ratio (`object-fit: contain`). Resolution ideale a 300 DPI : **~2200 px de large, jusqu'a ~500 px de haut**. PNG, fond transparent accepte.
- **`header.md`** — texte editable affiche en haut (horaires, adresses). Markdown (gras, liens, listes...).
- **`footer.md`** — texte editable affiche en bas (coordonnees du groupe). Markdown.

Les `.md` sont recuperes cote client au moment de l'affichage : les modifier ne demande aucune reconstruction ni passage par l'API. Un gabarit par defaut est fourni dans `public/`.

### Vocabulaire (wording.md)

Certains libelles de l'appli peuvent etre adaptes sans toucher au code, via un fichier `wording.md` optionnel a la racine (ignore par git). Il liste des correspondances `source : cible` ; la casse, le pluriel et les accents sont deduits automatiquement. Sans ce fichier, les libelles par defaut sont conserves. Voir `wording.example.md` pour le format. Applique au build : relancer `npm run build` apres modification.

## Design

Direction artistique « encre et papier » definie dans `src/styles/global.css` (`@theme`) :

- Typographies auto-hebergees via Fontsource : **Bricolage Grotesque** (titres, numeraux des dates) et **Outfit** (interface)
- Palette : fond creme `#f6f3ec`, encre `#182420`, accent pin `#1d5b45`, ambre (badges « aujourd'hui », historique), terracotta (erreurs, verrouillage)
- Micro-interactions : entree en cascade des cartes (`--i` + delai), bottom-sheet mobile pour le formulaire, animation de confirmation, transitions hover/press sur tous les elements interactifs
- `prefers-reduced-motion` respecte ; mobile-first (usage principal : scan du QR code en seance)

## Securite

- Mot de passe admin hache (`password_hash` / `password_verify`, bcrypt)
- Session PHP `httponly` + `SameSite=Lax`, regeneree au login
- Base SQLite inaccessible en HTTP (`data/.htaccess`, ou hors racine web via `config.php`)
- Toutes les requetes SQL sont preparees ; entrees validees et bornees cote serveur
- Le verrouillage (admin ou date passee) est applique cote serveur, pas seulement dans l'interface
- Site volontairement non reference (anonymat) : tout est en `noindex` (meta robots + en-tete `X-Robots-Tag` sur toutes les reponses) et `robots.txt` bloque les robots IA. Pas de mot de passe HTTP (htpasswd) : le site reste accessible par URL directe, il n'apparait simplement pas sur Google ni dans les moteurs IA. Ces protections reposent sur le respect volontaire des conventions par les robots.
