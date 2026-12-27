# Registre et cycle de vie
Les relations v1 exécutées sont la position courante, les visites uniques ordonnées, les contacts connus et les arrivées du journal. Les clés des contacts restent celles de surface.knownNpcs. La valeur peut désigner un district (city-gate) ou un lieu (hameau-des-passeurs). La dernière arrivée référence une visite et l’horloge porte sa minute. La révision est le nombre de trajets acceptés. Une lecture ou un échec ne la modifie jamais.

## Modèle de migration proposé
La clé externe est un couple (registre source, ID opaque). Conserver les ID d’instance et les références de catalogue dans des champs distincts. Aucune correspondance de nom. Créer une table d’alias vérifiée lors de l’import, conserver les clés remplacées et interdire l’ambiguïté. Chaque modification porte la révision, le motif et les clés touchées. La suppression logique conserve les références historiques. Ces extensions ne sont pas encore des commandes disponibles.

Registre | Relations et contraintes de reprise
---|---
You, Person, Raider, captif, esclave | conserver la clé du personnage et les ID de rôles séparés, vérifier les liens du registre historique avant et après conversion. Une capture modifie un rôle sans recréer la personne.
Relations et états sociaux | deux références orientées vers les personnes, valeurs et paliers historiques, conserver la chronologie des effets
Donjon, installation, salle | room.dungeonId doit résoudre le parent. Conserver kind, tier de 1 à 3 et les occupants
Monstre et piège | occupant.id distinct de monsterId ou trapId. Réserve et placement exclusifs, préserver les PV, les états, armed et les ticks restants
Ressources | propriétaire et clé de catalogue, conserver le bigint décimal sans passage par Number
Faction, territoire, dimension | conserver les références de contenu et leur contexte. Aucune annexion ni transition de dimension déduite des noms
Événement, opération, mission | ID de commande et ordre du journal distincts de l’ID métier. Conserver agent, échéance, interruption, réservations et reçu de résolution
Lieux et districts | IDs de geography.ts et worldMap.ts. Un trajet sûr exige une arête et un retour possible, puis inscrit les contacts de destination

Les états autorisés des rôles et les conversions de ticks restent sous contrôle des validateurs Game-Reprise jusqu’à caractérisation. Tout import incomplet doit échouer sans publication.
