# Tests sur le boîtier : convergence avec GR Mod 0.9.4 (2026-12-01)

Deux firmwares, un par boîtier, à tester en une seule séance. Chacun a été vérifié avant envoi : construit, relu et
reconnu par l'application, contrôlé à l'émulateur (voir `docs/fusion-0.9.md`).

Avant chaque flash : batterie chargée, copie du firmware officiel à portée de main, carte formatée dans l'appareil.
Copier `fwdc239b.bin` (GR III) ou `fwdc248b.bin` (GR IV Monochrome) à la racine de la carte, puis
Menu > Setup > Firmware Update.

À noter si un point échoue : le numéro du point, ce qui s'affiche, une photo de l'écran si possible.

---

## T-FUS-GR3 : GR III 2.10

Fichier : `T-FUS-GR3-firmware.zip` (`fwdc239b.bin`, SHA-256 commençant par `3e4a7b08ffe23afa`).
Remplace T-SLP2 (ne pas flasher l'ancien T-SLP1).

Contenu : mode pellicule, **13 films noir et blanc** (Ilford, Kodak : Delta 100 à Tri-X 400, avec leurs codes de film),
ratio 65:24, date imprimée, sans vidéo, touches WB / Macro / Hold, **Sleep Mode sur une touche**, **AF plus rapide en
basse lumière** (option de GR Mod 0.9.4).

### Veille
| # | Action | Résultat attendu |
| --- | --- | --- |
| 1 | Fn Button Settings : Fn | « Sleep Mode » est proposée, avec une icône en croissant de lune ; l'affecter à Fn |
| 2 | En visée, appuyer sur Fn | L'écran s'éteint |
| 3 | Relâcher Fn | L'écran reste éteint |
| 4 | Appuyer sur une autre touche (mi-course, molette, ADJ, Fn de nouveau) | L'écran se rallume aussitôt ; refaire 2 à 4 avec plusieurs touches |
| 5 | En lecture, dans le menu | Fn ne met pas en veille |
| 6 | Rouleau en cours (U, Film Roll Mode On, 2 vues prises) : veille puis réveil | Compteur et rouleau intacts, **pas de rembobinage** |
| 7 | Setup > Sleep Mode sur Off, puis Fn | La veille se fait quand même |
| 8 | Rouleau en cours : formater la carte | Les rouleaux sont rembobinés (comportement normal, non-régression) |

### Films noir et blanc
| # | Action | Résultat attendu |
| --- | --- | --- |
| 9 | Appareil en français : Image Control | Les films s'appellent Delta 100, Delta 400, ... Tri-X 400 (**pas** « Film 1 ») |
| 10 | Une photo avec Tri-X 400, une avec Pan F 50, même scène colorée | Photos en noir et blanc ; rendus différents (contraste, grain) |
| 11 | Charger un rouleau avec un de ces films, prendre une vue | Fichier nommé avec le code du film (par exemple `TRIX0001.JPG`) |
| 12 | Date imprimée | Elle s'imprime normalement sur une photo noir et blanc |

### AF en basse lumière (28 mm, jamais essayé sur un GR III)
| # | Action | Résultat attendu |
| --- | --- | --- |
| 13 | Pièce sombre, sujet peu contrasté : mise au point à mi-course, 5 fois | Mise au point trouvée, aussi vite ou plus vite qu'avec ton firmware habituel |
| 14 | Même chose en plein jour | Pas de différence, pas de faux positifs (photo nette) |

### Non-régression rapide
| # | Action | Résultat attendu |
| --- | --- | --- |
| 15 | Mode pellicule : rouleau, Film Advance, Rewind | Comme avant |
| 16 | Touches WB, Macro, une ligne Hold | Comme avant |
| 17 | Lecture après une photo | Ouvre sur la dernière photo |
| 18 | Rouleau chargé : Image Control, Aspect Ratio | Lignes masquées pendant le rouleau |
| 19 | Menus | Pas d'onglet vidéo |

---

## T-FUS-MONO : GR IV Monochrome 1.11

Fichier : `T-FUS-MONO-firmware.zip` (`fwdc248b.bin`, SHA-256 commençant par `e967bcd8285c6af2`).

Contenu : **6 recettes noir et blanc** (Tri-X 400, HP5 400, Delta 3200, T-Max 100, Pan F 50, Acros 100), sans vidéo,
boutons personnalisés et lignes Hold, ratio 65:24 et ordre du menu 3:2, 65:24, 1:1, 16:9, 4:3, batterie en
pourcentage, et les nouveautés de GR Mod 0.9.4 : **repères de cadrage**, **distances en pieds**, **reconnaissance du
sujet pour l'AF**, **protection d'une photo par le bouton de verrouillage**.
(La balance des blancs par look et l'halation sur tous les looks ne se combinent pas avec les recettes : non testées ici.)

### Nos fonctions (non-régression)
| # | Action | Résultat attendu |
| --- | --- | --- |
| 1 | Image Control | Les 6 recettes après les looks du Monochrome, avec leur nom et leur icône |
| 2 | Une photo avec chaque recette, même scène | 6 rendus différents ; ombres non bouchées |
| 3 | Réglages d'une recette (contraste, netteté, grain) | Gardés par recette |
| 4 | Veille puis réveil, changer d'Image Control | **Pas de gel** (bogue corrigé en 1.3.4) |
| 5 | Développement RAW dans l'appareil avec une recette | Fonctionne |
| 6 | Fn Button Setting | Lignes Hold sous Fn, ISO, Drive, 4e touche, Macro ; ligne Macro Button ; toutes les fonctions sur toutes les touches |
| 7 | Une fonction sur un Hold (appui long) | Elle s'exécute à l'appui long, l'appui court garde la sienne |
| 8 | Levier ADJ | Red Filter proposé |
| 9 | Menus, sélecteur | Pas d'onglet vidéo, pas de Still/Movie |
| 10 | Aspect Ratio | Ordre 3:2, 65:24, 1:1, 16:9, 4:3 |
| 11 | Icône de batterie | Un chiffre (10 à 100) |

### Nouveautés de GR Mod 0.9.4
| # | Action | Résultat attendu |
| --- | --- | --- |
| 12 | Grid Style : 3x3 | Un cadre 65:24 blanc, l'extérieur assombri, et la section d'or en jaune dans le cadre |
| 13 | Grid Style : 4x4 | Des coins verts à 90 % de l'image (zone de sécurité), une grille 3x3 en tirets dedans, une croix rouge au centre |
| 14 | Grid Style : Off | Plus rien |
| 15 | Snap Focus Distance | Distances en pieds (1ft à 16ft) |
| 16 | Mise au point manuelle | Échelle en pieds et pouces |
| 17 | AF photo sur une personne ou un animal hors du centre (sans détection de visage) | La zone d'AF va sur le sujet |
| 18 | Lecture d'une photo, appuyer sur le bouton de verrouillage | La photo est protégée (icône de protection) ; de nouveau : protection retirée |

---

## Résultats

### T-FUS-GR3 (2026-12-13)
- Points 1 à 8 (veille) : **échec**. Fn réglé sur « Sleep Mode » : écran éteint en revenant en visée ; Fn ou Menu le
  rallument tant qu'ils sont enfoncés, il se rééteint au relâchement ; menu inaccessible. Récupéré en remettant une autre
  fonction sur Fn. Analyse dans `docs/film-mode-notes.md` (« T-FUS-GR3 : la veille bloque l'appareil »).
- Points 9 à 12 (films noir et blanc) : **validés**. Noms en français dans Image Control, photos en noir et blanc aux rendus
  distincts, fichiers au code du film, date imprimée.
- Points 13 à 19 : **validés**. **AF plus rapide en basse lumière sur le GR III (28 mm)**, premier essai de `dimLightAf`
  sur ce boîtier (l'amont l'avait mesuré sur un GR IIIx) ; pas de différence en plein jour. Mode pellicule, touches WB /
  Macro / Hold, dernière photo en lecture, verrouillage du rouleau, absence de vidéo : comme avant.

### Veille sur une touche : T-SLP3 à T-SLP6 (2026-12-13 / 14)
- T-SLP3 : écran éteint puis rallumé aussitôt (deux événements par appui). T-SLP4 : écran noir à l'allumage et après chaque
  photo (remises à zéro de l'appareil). T-SLP5 : veille correcte mais réveil spontané (minuterie avec Sleep Mode Off).
- **T-SLP6 : validé.** Journal 86 86 86 80 85 83 84. Détails dans `docs/film-mode-notes.md`.
- **T-SLP7 : validé** (molette arrière coupée, Fn retenu ; veille sur l'appui long de Fn avec AE-Lock sur l'appui court).
