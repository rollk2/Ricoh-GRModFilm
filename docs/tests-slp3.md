# T-SLP3 : GR III 2.10, veille sur une touche, corrigée (firmware d'essai avec journal)

Fichier : `fwdc239b.bin`, SHA-256 commençant par `00376922e5b5fc99`.
Même contenu que T-FUS-GR3 (films noir et blanc, AF en basse lumière, mode pellicule), avec la veille refaite :
l'appareil s'endort au **relâchement** de la touche, et la touche qui le réveille ne le rendort plus.
**Journal** : pour cet essai, la date imprimée est remplacée par les 7 derniers codes de la veille (le plus ancien à gauche) :
80 = mise en veille, 81 = relâchement de la touche qui a réveillé (ignoré, c'est voulu), 82 = veille refusée par l'appareil,
83 = un appui réveille l'appareil, 84 = relâchement de cette touche.

Si l'appareil reste bloqué malgré tout : garde Fn enfoncé et appuie sur Menu, ou retire la batterie.

| # | Action | Attendu |
| --- | --- | --- |
| 1 | Flasher, régler l'impression de la date sur On, Fn Button Settings : Fn sur « Sleep Mode » | |
| 2 | Revenir en visée (Menu) | L'écran **reste allumé** |
| 3 | Prendre une photo A | Photo normale ; noter les codes imprimés (sans doute aucun 80) |
| 4 | Appuyer puis relâcher Fn | L'écran s'éteint au relâchement |
| 5 | Appuyer sur Fn, relâcher | L'écran se rallume et **reste allumé** |
| 6 | Prendre une photo B | Codes attendus en fin de ligne : 80 83 84 81 |
| 7 | Fn (veille), puis appuyer sur Menu et relâcher | L'écran se rallume et reste allumé ; le menu s'ouvre (au premier ou au second appui) |
| 8 | Fn (veille), puis mi-course du déclencheur | L'écran se rallume et reste allumé |
| 9 | Prendre une photo C | Codes attendus : 80 83 84 (pour la mi-course) |
| 10 | Rouleau en cours : veille puis réveil | Compteur et rouleau intacts |
| 11 | Setup > Sleep Mode sur Off, puis Fn | La veille se fait quand même |
| 12 | En lecture et dans le menu : Fn | Pas de veille |

Envoie-moi les photos A, B et C (ou juste leurs codes) avec les numéros des points qui échouent.
