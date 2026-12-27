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
 Renderer->>Preload: destination et révision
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
Le trajet normal termine dans la transaction. L’ordonnanceur teste séparément les pauses. Aucune interruption fictive de gameplay.
## Sauvegarde
```mermaid
flowchart LR
  Validation --> Copie --> Temporaire --> Sync --> Renommage --> Publication
  Journal --> Relecture --> Validation
```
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
