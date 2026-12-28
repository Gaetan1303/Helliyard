# Architecture du premier lot
Les diagrammes décrivent le périmètre v1. Le backend peut tourner seul. Un seul processus desktop par profil. Les systèmes futurs et leurs frontières sont dans inventaire_fonctionnel.md. Les deux dépôts d’origine restent indépendants et les scènes de combat historiques restent isolées.

## Vue générale
```mermaid
flowchart LR
  UI[Electron] -->|intentions| Go
  Go --> Journal
  Go -->|DTO| UI
  UI -. projection optionnelle .-> Unity
```
## Dépendances
```mermaid
flowchart TD
  cmd --> store
  store --> kernel
  wasm --> kernel
  desktop --> contrats
  adapterCS --> contrats
```
## Commandes
```mermaid
sequenceDiagram
 Renderer->>Preload: action, identifiant et révision
 Preload->>Main: IPC limité
 Main->>Go: JSON v1 avec identifiant
 Go->>Go: contrôler reçu, révision, trajet et retour
 Go-->>Main: état ou erreur
 Main-->>Renderer: DTO
```
## Événements
```mermaid
flowchart LR
  Arrival --> Journal --> Réponse --> Electron --> Affichage
  Electron -. état .-> Projection
```
## Opération
```mermaid
stateDiagram-v2
 [*] --> Planifiée
 Planifiée --> EnCours: budget disponible
 EnCours --> Interrompue
 Interrompue --> EnCours
 EnCours --> Résolue: échéance
 Résolue --> [*]
```
Toute opération en file, même suspendue, empêche les trajets et activités instantanées. Le trajet normal se termine dans la transaction. L’ordonnanceur teste séparément les pauses. Aucune interruption fictive de gameplay.
## Sauvegarde
```mermaid
flowchart LR
  Validation --> Copie --> Temporaire --> Sync --> Renommage --> Publication
  Journal --> Relecture --> Validation
```
Le verrou exclusif porte sur le fichier voisin .lock, stable pendant le remplacement du journal. Chaque processus relit et valide le disque sous verrou avant de traiter une commande ou une lecture. La fermeture du descripteur libère le verrou, y compris à la fin du processus. Deux intentions distinctes pour la même révision produisent une seule écriture. La seconde reçoit stale_revision. Cette garantie concerne les clients coopératifs sur disque local. Une coupure de courant et la synchronisation entre machines restent hors test.

Electron valide les trames avec `contracts/request_v1.json` et `contracts/response_v1.json`. Une trame illisible, la sortie du processus ou cinq secondes sans réponse déclenchent une seule nouvelle tentative sur un processus neuf. Le reçu idempotent peut être ancien. Une lecture séparée fournit la projection courante. L’identifiant reste en mémoire dans la fenêtre jusqu’à la reprise ou à la relecture.

## Mesures Windows

Le script `tools/measure.ps1` lance 20 processus Go successifs et utilise un fichier neuf par processus. Il mesure le premier aller-retour sur les flux standard après lancement puis 16 voyages entre Helliyard et la Ville, synchronisation disque incluse. Sur le poste local avec Go 1.26.0, les 20 premières lectures donnent 21,06 ms de médiane et 26,54 ms au 95e centile. Les 320 écritures donnent respectivement 2,74 et 4,50 ms. Le maximum des pics de mémoire résidente est de 7,35 Mio pour Go seul. Le journal est court et rejoué intégralement. Ces valeurs ne permettent aucune comparaison avec C# ou Rust ni extrapolation à une campagne.

## Processus
```mermaid
sequenceDiagram
 Electron->>Go: démarrer et lire
 Electron->>Unity: lancer avec dossier privé si configuré
 Electron->>Unity: publier état
 Unity-->>Electron: accusé visuel
 Electron->>Unity: arrêt
 Electron->>Go: fin du flux
```
## Construction
```mermaid
flowchart LR
 Go --> Exécutable
 TS --> JS
 JS --> Electron
 Exécutable --> Electron
 CSharp --> Player[Player Unity optionnel]
 Go --> WASM
```
La distribution de développement assemble les sorties locales. Pour la livraison, placer les binaires hors archive asar, vérifier les licences, signer et tester hors ligne avant publication. Aucun installateur livré. Les paramètres sont locaux au lancement. Les diagnostics partent sur stderr, sans contenu de sauvegarde. Isoler les rendus, refuser la navigation externe et limiter les entrées avant décodage. La copie du journal coûte O(n) par écriture. Mesurer avant de généraliser. Voir adr.md et sdd.md pour compatibilité, erreurs et tests.
