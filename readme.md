# HELLiYARD
Première tranche Windows x64 de la fusion. À 8 h, posez un collet au troisième étage, partez en ville, explorez les rues basses et vérifiez la rumeur de Pierre-Muette. Le retour à Helliyard se termine à 9 h 55 avec 900 pièces. Le Hameau des Passeurs reste accessible. Go décide des trajets disponibles et des minutes consommées. À la réouverture, les visites, contacts et arrivées sont rejoués. La projection Unity affiche la destination et l’heure reçues. Cette journée isolée se termine quand aucun aller-retour sûr n’est possible. Aucune sauvegarde de campagne n’est importée ou modifiée.

## Démarrer
Versions vérifiées localement : Node 25.5.0, Go 1.26.0, SDK .NET 10.0.301 pour les tests. Depuis la racine dans PowerShell :

```powershell
npm.cmd ci
npm.cmd start
```

Pour afficher la scène séparée, utiliser Unity 6000.5.3f1 avec licence active et support Windows. La construction du Player est nécessaire une seule fois puis après chaque changement C#.

```powershell
powershell.exe -NoProfile -File tools/unity.ps1
npm.cmd run start:unity
```

Le script fabrique un projet isolé dans .unity-build et un Player dans dist/Player. Le chemin de l’éditeur se règle avec -Editor. Electron transmet le chemin du répertoire temporaire via --bridge. Unity lit state.json et écrit la révision reçue dans ack. À la fermeture, Electron écrit stop puis attend le processus. Si le Player disparaît, le jeu continue. Relancer l’application pour resynchroniser. Les scènes historiques et leurs contrôleurs restent séparés.

## Sauvegarde et protocole
Fichier journey.save dans le répertoire userData d’Electron. Pour une autre journée sans toucher à la précédente, définir `$env:HELLIYARD_SLOT='sortie2'` avant le démarrage. Les processus partageant un fichier local utilisent son voisin `.lock`. Laisser ce fichier en place. Dans le terminal, après npm run build :

```powershell
@('{"v":1,"type":"read"}','{"v":1,"type":"travel","id":"a1","revision":0,"to":"city"}') | .\dist\helliyard.exe -save sortie.save
```

Le premier trajet du fichier neuf donne la minute 525. Le même ID et la même intention renvoient le reçu historique. Les erreurs bad_request, stale_revision, id_conflict, unsupported_route, save_failed ou un motif métier laissent le journal inchangé. Electron conserve l’identifiant pendant la reprise et relit le dernier état après confirmation. Les boutons permettent de réessayer ou de relire sans écrire. En cas de journal invalide, conserver une copie et examiner stderr. Aucun effacement automatique.

## Vérifier
```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test
npm.cmd run wasm
node tools/smoke.cjs
powershell.exe -NoProfile -File tools/measure.ps1
dotnet build tests/UnityCheck.csproj
$env:HELLIYARD_PLAYER=(Resolve-Path dist/Player/Surface.exe).Path
node tools/smoke.cjs
```

La commande WASM produit dist/preview.wasm pour l’hôte Go js/wasm de même version. Son argument JSON est par exemple `{"v":1,"destinations":["city","helliyard"]}`. Sortie : événements du préfixe valide et erreur éventuelle. Aucun droit d’écriture dans la partie. tools/wasm.cjs réduit l’environnement transmis au runtime pour respecter la taille des arguments Go.

Les contrôles de référence facultatifs nécessitent les deux dépôts propres comme voisins au SHA audité. Avec les dépendances historiques installées, `npm.cmd run oracle` régénère les vecteurs de voyage et les six états de la boucle dans `backend/kernel/loop.json` via Game-Reprise. Vérifier leur diff avant adoption. `node tools/inventory.mjs` indexe les deux arbres. `powershell.exe -NoProfile -File tools/reference-unity.ps1` extrait le projet Unity du commit fixé et lance EditMode. La copie GitHub échoue à compiler en raison de trois fichiers ignorés. Avec -WithLocalLibrary, 87 tests sur 88 réussissent. Détails dans l’audit Unity.

## Documents
Les noms de fichiers Markdown s’écrivent en minuscules, avec un tiret bas entre les mots. Exemple : `audit_game_unity.md`.

- [Bilan et preuves](docs/livraison.md) · [Jeu](docs/gdd.md) · [Arbitrages](docs/decisions_en_attente.md)
- [Audit Game-Reprise](docs/audit_game_reprise.md) · [Audit Game-Unity](docs/audit_game_unity.md)
- [Matrice de migration](docs/inventaire_fonctionnel.md) · [Index technique](docs/inventaire_technique.md)
- [Architecture et flux](docs/architecture.md) · [Conception](docs/sdd.md) · [Modèle](docs/modele.md) · [Décisions](docs/adr.md) · [Contrat](contracts/v1.json)
