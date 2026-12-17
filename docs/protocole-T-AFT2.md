# Protocole T-AFT2 : le vrai temps de mise au point (GR III 2.10)

Date : 2026-12-17. But : lire sur la photo **le temps entre le début de l'AF et la confirmation (bip, cadre vert)**, en centièmes de
seconde, pour vérifier la méthode avant la ligne de menu « Dim-light AF » (T-AFT3). Étude : `docs/film-mode-notes.md`, sections
« Recherche AF ».

## Le fichier

`fwdc239b.bin` T-AFT2 (votre build habituel : 13 films Ilford / Kodak, mode pellicule, boutons, AF rapide en basse lumière, plus le
chronomètre). **Différences avec votre build d'usage** : pas de veille sur une touche, molette arrière active (le chronomètre utilise la
mémoire de la veille). Revenir ensuite au build d'usage T-SLP7.

## Étapes

1. Flasher le fichier (copié par mes soins à la racine de la carte), puis l'enlever de la carte.
2. Réglages : **Date Imprint activé**, mode **P**, **AF-S**, zone **Spot au centre** (ou votre réglage centré habituel), bip de
   mise au point activé si possible (pour l'entendre ; le chronomètre marche aussi sans).
3. **Lumière normale, 3 photos** : viser un objet net à 1 à 2 m ; entre chaque photo, viser d'abord au loin (demi-appui, relâcher),
   revenir sur l'objet, **demi-appui jusqu'au bip, puis appui complet**.
4. **Lumière faible, 3 photos** (pièce sombre, une lampe tamisée) : même geste.
5. Remettre la carte dans le lecteur du Mac et me le dire : je lis les photos moi-même.

## Ce qui est imprimé (pour information)

Après la date, des groupes de deux chiffres, par paires : le premier groupe = **étiquette × 10 + secondes**, le second =
**centièmes**. Exemple : `11 23` = étiquette 1, 1,23 s.

- **1** : début « AF en cours » → « net » (le moment du bip) ;
- **4** : durée totale de « AF en cours » ;
- **2** : recherche de Ricoh, début → résultat réussi (code 0) ; **3** : même chose, autre code (échec probable).

L'anneau garde les 7 derniers groupes : le premier groupe d'une photo peut être la fin de la mesure précédente.
