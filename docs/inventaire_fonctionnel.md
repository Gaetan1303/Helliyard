# Traçabilité de migration
Chemins relatifs à apps/api/src/game sauf indication. T = comportement couvert par une suite passée, P = partie seulement, C = code non exécuté ici, D = décrit sans implémentation identifiée, ? = à arbitrer. T ne valide pas toutes les branches. Toutes les lignes restent à migrer sauf le sous-ensemble de trajet indiqué. Voir aussi l’index technique pour les fichiers, dépendances et tests voisins.

Source | Fonction et dépendance | État et test de référence | Cible et première vérification contre le risque
---|---|---|---
state, lifecycle, systems/characterRegistry, persistence | identité, création, codec et migrations domain | T characterRegistry, rollback | Entities/Persistence, comparer les alias et restaurer sans collision
onboarding, systems/narrative, dialogue | prologue et choix content | T prologue, dialogue | Narrative, rejouer les embranchements sans sauter une étape
systems/buildingSystem, materials, workshop, crafting | donjon, stocks et recettes domain | T crafting, gameState | Economy/Resources/Crafting, comparer soldes et refus atomiques
systems/characters, allies, packages/domain/src/occupants | population et affectations | P characterCore | Population, vérifier unicité des occupants
progression, soul, systems/hero, packages/domain/src/equipment | budgets, héritages, compétences et objets | T progressionLedger, heritages, equipment | Characters, comparer points et modificateurs après recharge
sins, packages/lust, npc, relations | corruption, liens et accès | P sins, hypnosis, suspicion-events | Sins/Lust/Relations, rejouer les gardes et reçus
raid, systems/endDay, packages/sim/src/{battleSim,raidSim}, packages/domain/src/traps | économie puis invasion, dégâts et capture | T gameloop, raidSim, trapRework | Combat/Raids, figer RNG et ordre avant portage
world/{activities,rules}, packages/content/src/worldMap | routes et retour via city/state | T world, tranche initiale limitée aux deux routes sûres | World, comparer minutes, visites et contacts
city, urban, packages/sim/src/city | services, gouvernement, incidents et combats | P city, takeover, combat | City, préserver fermeture et accès PNJ
missions | agents, réseau et vigilance | T intelligence, counterintelligence, runtime | Missions, vérifier retour, durée et double récompense
packages/content/src/{soulFactions,geography}, world | données de factions, lieux et enquêtes | P world | Diplomacy/Quests, comparer déverrouillages
guerre territoriale et dimensions unifiées | dépendances de campagne à définir | ? aucun test complet identifié | Warfare/Dimensions, attendre les règles
commands, dto, packages/contracts, apps/web | actions et présentation | T http-server, world-pages | Electron, comparer choix et disponibilités
Game-Unity Assets/_Project/Scripts/{Core,Animation,UI,World} | entrée, rendu et scènes Unity | P AnimPlayerTests (copie locale) | Unity, isoler la caméra et tester la recharge
Game-Unity Scripts/{Party,Combat,Player,Enemies,Allies,Dungeon} | progression, combat temps réel et génération | P HealthTests, PartyModelTests, DungeonGeneratorTests | extraire le visuel, éviter un second calcul
pont historique Go commun | communication des deux jeux | D absent des deux arbres | adaptateur séparé, tester perte du processus
