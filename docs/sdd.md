# Conception logicielle v1
## Composants
ID | Entrées et interface | Sortie et dépendance | Défaut, contrainte, contrôle
---|---|---|---
K | état + destination | arrivée et minute via règles pures | route ou temps, comparer oracle TS
S | échéances en minutes, identifiants stables | événements ordonnés sur horloge K | doublon, pause, reprise et égalité
R | graine entière | séquence 32 bits portable | comparer SeededRandom
P | commandes validées, chemin local | journal et vue K après écriture | conflit ou disque, rejouer après panne
B | stdin JSON par ligne | stdout v1 via P | erreur de protocole, test processus
E | IPC preload limité | DTO B et fichier de projection | perte du fils, test de lancement
U | JSON projeté par E | affichage Unity et accusé | version ou état périmé, test .NET
W | mêmes scénarios K sous Node | résultats Go wasm | dérive, même suite

## Données et exécution
Identifiants opaques sensibles à la casse. Une position référence un lieu du catalogue. Visites sans doublon et contacts indexés par ID historique. Les états de campagne à étendre sont décrits dans la matrice. Une entité historique devra garder la paire registre et identifiant, distincte du libellé, avec correspondance explicite lors d’un changement de registre. Captif, résident et raider sont des rôles à rattacher après vérification des références. Ne pas fusionner deux homonymes.

Au démarrage, créer la journée isolée à Helliyard à la minute 480 si le fichier est absent. Sinon contrôler les versions et rejouer les commandes dans leur ordre d’acceptation. Le client lit puis demande par exemple
```json
{"v":1,"type":"travel","id":"a1","revision":0,"to":"city"}
```
Le premier événement d’arrivée doit indiquer city et 525. Le moteur vérifie l’itinéraire direct et le retour, puis met à jour position, visites et contacts. Une révision obsolète échoue. Une répétition identique retrouve son reçu, la réutilisation divergente échoue. Un seul propriétaire par fichier, aucune mutation parallèle. Le client désactive les commandes pendant la requête. Seul un succès durable déclenche une projection. À la fermeture, couper le flux après la dernière réponse. Après interruption relire la sauvegarde, ignorer les temporaires et refuser un journal invalide. Une migration future écrit dans un nouveau slot, compare le rejeu, puis propose la bascule. Conserver l’original pour retour arrière.

## Qualification
Tests unitaires sur les limites, ordre et RNG. Contrat sur le vrai processus, intégration avec réouverture et injection de panne, comparaison des fixtures TS en natif et WASM. Tester le Player avec et sans accusé, puis le paquet installé sans outils de développement. Avant import, corpus v1/v2/v3 incluant raid suspendu, alias et soldes bigint obligatoire.
Objectifs proposés à mesurer sur Windows x64, 30 lancements à froid et 100 commandes sur profils isolés, p95 : démarrage desktop sous 5 s hors Player, chargement sous 500 ms, sauvegarde sous 200 ms, résolution pure sous 10 ms, retour UI sous 300 ms, mémoire privée desktop + Go sous 500 Mio. Après arrêt forcé, retrouver 100 % des réponses acquittées et aucune demi-opération. Ces budgets ne constituent pas des résultats.
