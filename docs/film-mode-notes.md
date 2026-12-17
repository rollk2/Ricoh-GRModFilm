# Mode pellicule : notes de cartographie

Journal des découvertes pour GR III 2.10 (fwdc239b.bin) et GR IIIx 1.60 (fwdc243b.bin).
Chaque entrée donne l'adresse, la fonction, la preuve et le niveau de certitude.

Niveaux de certitude :
- **Testé** : vérifié sur le boîtier.
- **Émulé** : code officiel exécuté dans Unicorn, résultat observé.
- **Statique** : lu dans le code désassemblé, pas exécuté.
- **Supposé** : déduction plausible, à vérifier.

## Phase 2.1 : octets de stockage du rouleau (2026-10-27)

### Résultat

**0x9b1, 0x9b2, 0x9b3** de l'enregistrement des réglages sont libres. Ce sont les trois octets de
bourrage entre le drapeau 0x9b0 (champ mot de 0x9ac) et le champ octet 0x9b4. Leur situation est la
même que celle de 0x9a9 à 0x9ab (après le drapeau 0x9a8 du champ mot 0x9a4), que GR Mod utilise
pour l'image d'extinction et qui sont testés sur boîtier.

Certitude : **statique et émulé**, identique sur GR III 2.10 et GR IIIx 1.60. **À confirmer sur le
boîtier** (persistance après extinction).

Proposition d'usage, à décider en phase 4 :
- 0x9b1 : bit 7 = rouleau chargé, bits 0 à 6 = numéro de la vue à prendre (1 à 72).
- 0x9b2 et 0x9b3 : numéro du dossier du rouleau (100 à 999), demi-mot petit-boutiste, aligné.

Réserve, moins examinée : 0x905 à 0x907 (après le drapeau 0x904 du champ mot 0x900).

### Méthode et preuves

Outil : `tools/gr3x/settings_layout_probe.py --rtos <rtos> --report <json>` (environ 1 min 30).
Le RTOS s'extrait avec `node tools/gr3x/inspect.mjs <firmware.bin> --rtos <sortie>`.

1. **Carte des champs (émulé).** La fusion avec les valeurs d'usine, `0x53246df8` (elle se termine
   par un saut vers `0x5324075c`), copie la valeur d'usine d'un champ quand son drapeau est
   non nul. Chaque champ est une paire { valeur ; u8 drapeau }. Exécutée dans Unicorn avec un seul
   octet à 1 à la fois (et des valeurs d'usine 0xff puis 0x5a), elle donne tous les champs :
   **1043 champs**, et **253 octets** qui ne sont ni valeur ni drapeau (bourrage). Voisinage :

   | Offset | Contenu |
   |---|---|
   | 0x99f / 0x9a0 | champ octet, drapeau (SetupMovieTransmit) |
   | 0x9a1 à 0x9a3 | bourrage, pris par GR Mod (flou, date, image d'extinction) |
   | 0x9a4 à 0x9a7 / 0x9a8 | champ mot (SetupAutoPowerOff), drapeau |
   | 0x9a9 à 0x9ab | bourrage, pris par GR Mod (image d'extinction) |
   | 0x9ac à 0x9af / 0x9b0 | champ mot, drapeau |
   | **0x9b1 à 0x9b3** | **bourrage, libre** |
   | 0x9b4 / 0x9b5 | champ octet, drapeau |

   La fin de la fusion (`0x5324075c`) recopie 23 autres champs selon des drapeaux de
   l'enregistrement en cours (0xaee, 0xaf0...). Elle ne touche pas 0x9b1 à 0x9b3.

2. **Accès dans tout le programme (statique).** Balayage linéaire de 0x53000000 à 0x53b00000 :
   chaque accès mémoire à offset immédiat (toutes tailles, y compris les offsets obtenus par `add`
   ou par une constante dans un registre). Un accès est dit « par pointeur d'enregistrement »
   quand sa base a été lue à [objet, #4 à #0x20] (enregistrement en cours ou copies stockées) ou
   à `*0x55063f34`. Contrôles : le ratio (0x4c2), le film (0x1c2) et les touches ADJ (0x918) ont
   bien des accès par pointeur d'enregistrement.
   - 0x9b1 à 0x9b3 : **aucun accès exact par pointeur d'enregistrement**. Seulement deux
     lectures de mot à +0x9b0 (`0x53520d0c`, `0x53738148`), exactement le profil de 0x9a1 à 0x9a3
     et 0x9a9 à 0x9ab (lectures de mot à +0x9a0 et +0x9a8 par `0x534524b0`, `0x53693edc`,
     `0x53738130`).
   - Les 40 instructions qui touchent 0x9b1 à 0x9b3 quelle que soit leur base ont été revues à la
     main. Ce sont des données lues comme du code (0x530ff20c, 0x5391..., 0x5395..., 0x5399...,
     0x539c..., 0x539d..., 0x539e..., 0x53a1..., 0x53a2...) ou d'autres objets, reconnaissables à
     une forme incompatible avec l'enregistrement : mots écrits à 0x9a0, 0x9a4, 0x9a8, 0x9ac,
     0x9b0 (`0x5343b490`, `0x5350ebbc`, `0x5350f5a8`, `0x53645188`, `0x53816634`), qui
     écraseraient aussi les octets de GR Mod testés sur boîtier ; demi-mots à 0x9ae, 0x9b0, 0x9b2
     (`0x5364b14c`, `0x5364b164`) ; octets à 0x9ac, 0x9ad (`0x535156bc`) ; pointeur membre à
     +0x9b0 d'un objet du pipeline d'image (`0x53520d0c`, lu par `0x535159cc`, `0x53516c84`,
     `0x53519894`...) ; champ de bits dans un mot à +0x9b0 (`0x537da83c`, `0x537da85c`).
   - Limite connue : un pointeur d'enregistrement reçu en paramètre n'est pas suivi. Ces accès
     tombent dans la revue manuelle ci-dessus, puisqu'elle couvre toutes les bases.

3. **Opérations en bloc (statique, et émulé pour le constructeur).**

   | Adresse | Fonction | Effet sur 0x9b1 à 0x9b3 | Certitude |
   |---|---|---|---|
   | `0x5323f424` | constructeur des valeurs d'usine : memset 0 de 0xb28 octets, puis champ par champ, puis memcpy de 0xb26 octets (`0x532406b4`) et post-traitement `0x5323f328` | mis à 0 | émulé jusqu'au post-traitement |
   | `0x532406fc` | renvoie l'enregistrement d'usine (construit une fois, gardé à +0x24 de l'objet) | | statique |
   | `0x5324b284` | chargement : enregistrements du stockage (enregistrements 9 et 10 de `0x53828014`), sinon valeurs d'usine | copiés en bloc | statique |
   | `0x5323f274` | sauvegarde (à l'extinction) | copiés en bloc | statique |
   | `0x5324b760` | enregistrer les réglages en cours dans le mode n (1 à 6) : memcpy de 0xb26 octets, puis fusion | copiés vers le mode n | statique |
   | `0x53279fa8` | rappel du mode n : si le mode actif est 0, copie l'enregistrement en cours vers la copie 0 ; puis copie le mode n vers l'enregistrement en cours (`0x5327a004`) | copiés depuis le mode n | statique |
   | `0x5327a134` | remise de la copie 0 aux valeurs d'usine | mis à 0 | statique |
   | `0x5327b35c` | autre copie entière (après recopie de 0xb12 à 0xb24) | copiés | statique, rôle à préciser |

   Les copies de 0xb26 octets laissent 0xb26 et 0xb27 de côté. 0x9b1 à 0x9b3 sont bien copiés.

### Conséquences pour la conception

- **Le numéro du mode actif** est l'octet pointé par le premier mot de `UserDataModel`
  (`ldr r3,[r0]; ldrb r3,[r3]` dans `0x53279fa8`). Statique.
- **Quitter un mode U pour un autre ne sauvegarde pas l'état du mode quitté.** Seul le mode 0 est
  recopié avant un rappel. Il faut donc écrire l'état du rouleau à la fois dans l'enregistrement en
  cours (+4) et dans la copie stockée du mode actif (+8 + 4n). Confirme le conseil de Maxwooow.
- « Enregistrer dans U » (`0x5324b760`) copiera le rouleau en cours dans le mode choisi. Cas à
  traiter en phase 4 : interdire l'enregistrement pendant un rouleau, ou remettre l'état du
  mode cible.
- Le garde-fou (`guard.ts`) ne touche pas ces octets. Il pourra valider l'état du rouleau (vue
  au plus égale à la longueur du rouleau, sinon rouleau déchargé).
- Sauvegarde à l'extinction seulement : retirer la batterie fait perdre l'état depuis l'allumage.

## Phase 2.2 : build de test des octets du rouleau (2026-10-27)

But : confirmer sur le boîtier que 0x9b1 à 0x9b3 survivent à l'extinction, et observer ce que
font les modes U et les BOX de réglages. Build de test uniquement, jamais une version publiée.

- Module : `core/src/fw/gr3x/film-probe.ts` (option `filmProbe` de `buildGr3xAdjResearch`, round 10
  avec date incrustée obligatoire, révision `T10-FILMPROBE`).
- Construction : `node --experimental-transform-types tools/gr3x/build-film-probe.mjs <fwdc239b.bin officiel> <nouveau dossier>`
  (round 10, date incrustée, sans film, un ratio ajouté XPan 65:24 car le constructeur en exige un).
- Vérification : `core/test/gr3x-film-probe.test.ts` et `tools/gr3x/film_probe_check.py`.

Fonctionnement, dans l'enregistrement en cours seulement :

| Octet | Compteur | Incrémenté |
|---|---|---|
| 0x9b1 | démarrages | après le chargement des réglages (crochet sous le garde-fou) |
| 0x9b2 | photos | chaque fois que l'incrustation demande l'heure (une fois par JPEG encodé) |
| 0x9b3 | extinctions | juste avant la sauvegarde des réglages |

L'incrustation affiche, au style long, `20SS.MM.01 OO:PP` : SS démarrages (modulo 100), MM numéro
du mode actif + 1 (01 pour les réglages du boîtier, 02 à 07 pour un mode rappelé), OO extinctions
(modulo 24), PP photos (modulo 60). L'horloge de remplacement est passée au module de date par son
contexte (`get_time`) ; sans enregistrement chargé, c'est l'horloge du boîtier.

Vérifié en émulateur (certitude : émulé) : le chargement et la sauvegarde passent par toute la
chaîne de crochets du build (garde-fou à l'extérieur, sonde dessous, chargement et sauvegarde
natifs remplacés), +1 au bon octet de l'enregistrement en cours, rien d'autre ne change, rien
n'est écrit sans enregistrement ; la sauvegarde native voit bien le compteur déjà incrémenté.
L'horloge : 2304 cas (toutes les valeurs d'octet, modes 0 à 200 et absent), valeurs toujours dans
les bornes du module de date. Contre-épreuves : la sonde échoue si on attend le mauvais octet.
Non vérifié : le module de date lui-même avec cette horloge (inchangé, testé sur boîtier), le
démarrage réel, les menus.

Questions que le test doit trancher sur le boîtier :
1. Les trois octets survivent-ils à une extinction normale ? (attendu : oui)
2. Le compteur de photos avance-t-il de 1 par déclenchement, ou plus (encodages multiples) ?
   Avance-t-il au développement RAW intégré ? (utile pour la phase 3 : compter les captures)
3. Que deviennent les compteurs en passant sur une BOX / un mode U, puis en revenant ?
4. Retrait de la batterie sans éteindre : perte depuis l'allumage ? (attendu : oui)

### Résultats sur le boîtier (GR III 2.10, build T10-FILMPROBE, 2026-10-27)

Certitude : **testé**, relevés de l'utilisateur.

| Cas | Observation | Conclusion |
|---|---|---|
| A1, A2 | `2001.01.01 00:01` puis PP = 02 | conforme |
| A3 | pas de rafale ; 3e et 4e photos : PP +1 chacune | un encodage par photo simple |
| B1, B2 | SS +1, OO +1, PP continue | **0x9b1 à 0x9b3 survivent à l'extinction : octets validés** |
| B3 | extinction automatique puis réveil : SS et OO inchangés, PP +1 | la mise en veille n'est pas une extinction : **aucune sauvegarde** |
| B4 | batterie retirée boîtier allumé : SS, OO et PP identiques à la photo d'avant | pas de sauvegarde ; l'état depuis l'allumage est perdu |
| C1 | RAW+JPEG : PP +1 | un encodage |
| C2 | développement RAW intégré : PP +1, puis +1 à la photo suivante | **le développement compte comme un encodage** (conseil de Maxwooow confirmé) |
| C3 | lecture et zoom : PP +1 à la photo suivante seulement | la lecture n'encode pas |
| C4 | multi-exposition, 3 vues superposées : PP +6 | **2 encodages par vue en multi-exposition** : l'encodeur ne peut pas servir de compteur |
| D1 | U1 : MM = 04 | U1 rappelle la copie 3 |
| D2 | retour sur P : compteurs de P retrouvés | la copie 0 est restaurée au retour (comme lu dans `0x53279fa8`) |
| D3 | U1 : PP repart de la valeur de U1, MM = 04 ; U2 : MM = 03 | U2 rappelle la copie 2 ; chaque mode a ses propres octets |
| D4 | sur U1, extinction puis rallumage : PP +1 | l'état de U1 tient après extinction (SS, OO à préciser) |
| D5 | sur P (`2001.04.01 01:02` avant), enregistrement dans BOX5 puis rappel de BOX5 par le menu : `2005.01.01 04:33` | le rappel par le menu recopie la BOX dans les réglages du boîtier (mode 0) avec nos octets ; MM reste 01 |
| U3 | `2006.06.01 05:35` | U3 rappelle la copie 5, qui contient les compteurs enregistrés dans BOX5 à l'étape D5 (puis +1 démarrage, +1 extinction, +2 photos) |

Conséquences :
- **Brique « octet de stockage » validée.** 0x9b1 à 0x9b3 sont persistants et propres à chaque mode.
- **Sauvegarde :** la veille automatique ne sauvegarde pas. Le mode pellicule devra déclencher
  lui-même une sauvegarde (au moins à chaque avance du film), sinon une batterie qui se vide en
  veille fait perdre le rouleau.
- **Détection d'une prise de vue :** ni le nombre d'encodages (développement RAW, 2 par vue en
  multi-exposition) ni l'encodeur ne conviennent. Il faut un point propre à la capture (phase 2.3).
- **Modes et BOX (testé, interprétation forte) :** les 7 copies stockées de l'objet des réglages
  sont la copie 0 (réglages du boîtier, sauvegardés avant un rappel) et **BOX1 à BOX6** (copies 1
  à 6, `0x5324b760` « enregistrer dans la BOX n »). Les positions U1, U2, U3 de la molette
  rappellent chacune une BOX choisie par l'utilisateur : ici U1 = BOX3, U2 = BOX2, U3 = BOX5.
  L'octet « mode actif » contient le numéro de la BOX rappelée (0 sur P, Av, Tv, M...).
- **Rappel d'une BOX par le menu :** recopie la BOX dans les réglages du boîtier (mode 0), état du
  rouleau compris. À traiter en phase 4 (rouleau dupliqué entre la BOX et le mode 0).

## Phase 2.3 : détection d'une prise de vue, étape 1 (recherche statique, 2026-10-27)

### Résultat

Candidat : **`SetShootingInfoResultBeforeExpose` (`0x534322d8`)**, au début de chaque exposition
d'une photo. GR Mod s'y accroche déjà (orientation de la date incrustée, `datestamp.ts`, testé sur
boîtier depuis le round 8). Certitude : **statique** ; à confirmer par un build de test.

### Chaîne d'appels (fichier source d'après les assertions : `src/FECaptureProcess.cpp`)

| Adresse | Rôle | Preuve |
|---|---|---|
| `0x5342da08` | méthode virtuelle de réception des messages du processus de capture (table `0x53c1a1dc`, précédée des noms `OnRelease`, `OnReleaseContinuous`) ; aiguille selon l'identifiant du message | table de méthodes, `switch` sur r3 |
| `0x5342ac64` | préparation d'une photo : appelle `0x53434200(exposition, 0)` | appel depuis `0x5342dce4` |
| `0x53434200` | fixe le **type d'exposition** : `[[exposition + 0x20] + 0x24] = 1 - argument` | `eor r0,r1,#1 ; str r0,[r4,#0x24]` |
| `0x5342adb4` | lance l'exposition : `0x534323d0(objet + 0x48)` | appel depuis `0x5342dbe0` |
| `0x534323d0` | `StartStillExpopsureProcess` (sic) | chaîne d'assertion |
| `0x534324f4` | n'appelle `BeforeExpose` **que si le type vaut 1** | `cmp r3,#1 ; bne` avant `bl 0x534322d8` |

Les autres chemins vers `StartStillExpopsureProcess` mettent le type à 0, donc n'appellent pas
`BeforeExpose` :
- `0x534325e8`, **`SlowShutterNrProcess`** (seconde exposition, obturateur fermé, de la réduction
  du bruit en pose longue) : `str r2(0),[ip,#0x24]` ;
- `0x53430cd8`, calibration du bruit : `0x53434200(…, 1)`, donc type 0 ;
- `0x5342fa80`, calibration liée au Pixel Mapping (`IsPixelMappingProcessView`) : ne fixe pas le
  type lui-même (il garde la valeur précédente). Fonction de menu, hors prise de vue normale.

Le développement RAW intégré ne passe pas par une exposition : il n'appelle pas `BeforeExpose`.

### Ce qui reste à confirmer sur le boîtier

Photo simple (+1), développement RAW (+0), multi-exposition 3 vues (+3), pose longue avec
réduction du bruit (+1), et facultativement Pixel Mapping (attendu +0, à vérifier).

## Phase 2.3 : étapes 2 et 3, build de test des expositions (2026-10-27)

- Variante `filmProbe: 'exposures'` (révision `T10-FILMPROBE2`, `--exposures` pour
  `tools/gr3x/build-film-probe.mjs`). PP (0x9b2) compte les expositions : +1 au début du crochet
  déjà posé par la date incrustée sur `SetShootingInfoResultBeforeExpose` (`0x534322d8`), avant
  son code d'orientation. L'horloge de remplacement ne fait plus que lire PP. SS et OO inchangés.
- Le build `T10-FILMPROBE` ressort identique octet pour octet (SHA-256 `46ca299f…`).
- Émulé (`tools/gr3x/film_probe_check.py`) : du crochet jusqu'à la deuxième instruction de la
  fonction d'origine, PP +1 (rien sans enregistrement), r0 à r3, lr, sp intacts, ip = sp,
  mots d'orientation et de film du cadre écrits comme sans la sonde. Contre-épreuves : la sonde
  échoue si l'on intervertit les deux variantes.

### Résultats sur le boîtier (GR III 2.10, build T10-FILMPROBE2, 2026-10-27)

Certitude : **testé**, relevés de l'utilisateur (sur U3, MM = 06).

| Cas | Observation | Conclusion |
|---|---|---|
| P1 | 2 photos JPEG : PP 36 puis 37 | +1 par photo |
| P2 | RAW+JPEG : PP 38 | +1 |
| P3 | JPEG développé depuis le RAW : PP 38 | **le développement RAW ne compte plus** |
| P4 | multi-exposition 3 vues puis Complete : PP 41 | **+3, une par vue** (l'encodeur donnait +6) |
| P5 | poses de 1,3 s puis 5 s : PP 42 puis 43 ; pose longue à ISO 128000 avec réduction du bruit (temps de traitement constaté) : PP 44 | **+1 par pose longue, la dark frame ne compte pas** |
| P6 | non fait (Pixel Mapping) | facultatif |

**Brique « détection d'une prise de vue » validée** : `SetShootingInfoResultBeforeExpose`
(`0x534322d8`) compte une fois par vue, multi-exposition comprise, et ignore le développement RAW.

## Phase 2.4 : verrou et « Complete », étape 1 (recherche statique, 2026-10-27)

Certitude : **statique** pour tout ce qui suit.

### État de la multi-exposition (la condition du verrou)

- **Octet d'état : `+0x6c0` de l'enregistrement de prise de vue en direct** (objet unique
  `0x553458b0`, getter `0x53525d5c`, puis `+0x518`, puis `[0]` ; le même enregistrement dont GR Mod
  lit l'orientation à `+0xc8`). Lecture : `0x535493ac(objet)` (sous mutex, via `0x535512e0`
  `ldrb r0,[r3,#0x6c0]`). Écriture : `0x5354700c(objet, état)` (via `0x53555e68`, qui notifie au
  changement).
- **Valeurs** (`0x5346a850`, au déclenchement, d'après le mode de déclenchement `+0x799`) :
  0 normal ; 1 intervalle (modes 4, 5) ; **2 multi-exposition** (mode 3) ; 3 bracketing (mode 2).
- **Le verrou natif teste « état == 2 »** : 33 appels à `0x535493ac`, dont 18 suivis de
  `cmp r0,#2` et 5 de `sub r0,r0,#2`. Exemples : la disponibilité de 8 fonctions du levier ADJ
  (`0x531a4d38`, fonctions 3, 4, 5, 10, 12, 16, 18, 19 de la table `0x53b39a14`, dont Image Control
  12 et Crop 16) ; la commande distante de multi-exposition (`0x5328eca8`). Étendre le verrou =
  traiter « rouleau chargé » comme l'état 2 **dans les seuls sites d'interface** (à trier : certains
  sites peuvent servir au traitement d'image). Phase 5.

### Phase de la multi-exposition et fin de séquence (« Complete »)

Petite classe (compteur de phase à `+4`), appelée par la machine à états de prise de vue
`ExecuteMessageEvent` (`0x534639d4`) :

| Fonction | Rôle (déduit) | Déclencheur |
|---|---|---|
| `0x5346a850` | déclenchement : phase 1 puis 2, état 2 en multi-exposition | appels `0x534686b4`, `0x53468f50` |
| `0x5346a8d8` | **Retake** : phase 1 → état 0, sinon état 2 | message `0x42411817` |
| `0x5346a910` | **fin de séquence** : phase 0, état 0 | message `0x42411c16` |
| `0x5346a96c` | remise à zéro de l'état | `0x53463190` |

- **Identifiants des messages** : la commande de débogage n° 6 (`MSG_ID_CMD_SHOOTING_MULTI_EXPOSURE_END`)
  envoie `0x42411c16`, la n° 7 (`..._RETAKE`) envoie `0x42411817` (`0x5301f83c`, `0x5301f954`, par
  `0x535157b4`).
- **Côté traitement d'image** (`BEStillImageProcess.cpp`) : `0x535186e0(this, 0)` termine la
  multi-exposition (journal « Multi Exposure End »), `(this, 1)` la reprend (« Multi Exposure
  Retake ») ; répartiteur `0x5351b9e8` (cas 0xb et 0xc) ; il renvoie `0x42411c16` à la fin
  (`0x5351bc8c`). D'autres récepteurs écoutent `0x42411c16` (`HTControl.cpp`, `0x533b0fe8`).
- Candidat pour l'événement « Complete » : **`0x5346a910`** (une fois par séquence terminée).
  À vérifier : extinction en cours de surimpression, changement de mode.
- Non trouvé : le dialogue Next shot / Retake / Complete et ses touches. Piste : la table de
  touches de `QuickViewController` (`0x53b41324`, touches 0x2b4 à 0x2b6 et 0x2c5, 0x2c6 ; la
  fonction `0x531ca7d8` publie l'événement 0xb7).

## Phase 2.4 : étapes 2 et 3, build de test de la séquence (2026-10-27)

- Variante `filmProbe: 'sequence'` (révision `T10-FILMPROBE3`, `--sequence`). Aucun crochet sur
  le chargement ni la sauvegarde. Deux crochets d'entrée : `0x5346a910` (fin de séquence, 0x9b1
  +1) et `0x5346a8d8` (Retake, 0x9b3 +1). Au début de chaque exposition : 0x9b2 +1, et l'état de
  la multi-exposition (`+0x6c0` de l'enregistrement de prise de vue en direct) copié dans l'octet
  `0x55804388` (mot réservé de GR Mod, inutilisé ; builds de test seulement).
- Affichage : `20SS.MM.01 OO:PP` = SS fins de séquence, MM état + 1 à la dernière exposition,
  OO Retake, PP expositions.
- Les builds `T10-FILMPROBE` et `T10-FILMPROBE2` ressortent identiques.
- Émulé : les deux crochets exécutés depuis l'entrée réelle des fonctions (compteur +1, rien
  sans enregistrement, registres intacts, reprise à la deuxième instruction) ; le crochet
  d'exposition avec une chaîne de pointeurs simulée (état et orientation lus, 0 si un pointeur
  manque). Contre-épreuves : la sonde échoue si l'on inverse fin et Retake, ou les variantes.

### Résultats sur le boîtier (GR III 2.10, build T10-FILMPROBE3, 2026-10-27)

Certitude : **testé**, relevés de l'utilisateur (`20SS.MM.01 OO:PP`, SS fins de séquence, MM état
+ 1, OO Retake, PP expositions).

| Cas | Relevé | Lecture |
|---|---|---|
| S1 photo normale | `2005.01.01 04:34` | référence ; MM 01 (état 0) |
| S2 multi-exposition 2 vues + Complete | `2005.03.01 04:36` | PP +2 ; **MM 03 (état 2)** ; SS inchangé sur l'image finale |
| S3 1 vue, Retake, 1 vue, Complete | `2006.03.01 05:38` | **OO +1** ; PP +2 ; SS +1 = la fin de S2, comptée **après** l'encodage de son image finale |
| S4 2 vues puis extinction ; après rallumage, photo normale | `2008.03.01 05:40` puis `2008.01.01 05:41` | l'image superposée est enregistrée à l'extinction ; SS +2 = la fin de S3, puis la fin par extinction (comptée avant l'encodage de l'image) ; rien de plus au rallumage |
| S5 2 vues puis changement de mode ; photo normale | `2009.01.01 05:44` | SS +1 : **le changement de mode termine aussi la séquence**, et l'image superposée est enregistrée (confirmé) ; PP +3 |
| S6 bracketing, intervalle | non fait | facultatif |

Conclusions :
- **État de la multi-exposition validé** : 2 pendant une multi-exposition (MM 03), 0 sinon.
- **`0x5346a910` = une fois par fin de séquence**, quelle qu'en soit la cause : Complete,
  extinction, changement de mode. Pour Complete, il passe après l'encodage de l'image finale.
  C'est l'événement « avance du film » du cahier des charges (l'extinction compte comme une
  avance, comportement voulu).
- **`0x5346a8d8` = Retake** (une fois par Retake).
- Le verrou lui-même (grisé des menus) n'a pas été testé : le build ne le modifie pas.

## Phase 2.5 : tri des lecteurs de l'état de multi-exposition (2026-10-27)

Certitude : **statique**. Deux familles de lecteurs de l'octet d'état `+0x6c0`.

### 1. Par le getter `0x535493ac` (33 appels)

| Catégorie | Fonctions | Rôle (indice) |
|---|---|---|
| Interface : levier ADJ | `0x531a4d38`, `0x531a4d80` | disponibilité de fonctions ADJ (table `0x53b39a14` : 3, 4, 5, 10, 12 Image Control, 16 Crop, 18, 19) |
| Interface : liste Fn | `0x531a6ecc` ← `0x531a6ef4` | `FnListController` |
| Interface : mode de déclenchement | `0x531b307c` (8 appelants) | « does not DriveMode ID », `OnStart` |
| Interface : ratio par touche | `0x5323a080`, `0x5323a1a4` | `ChangeAspectRatio` (`AppEventFunctionModel.cpp`) |
| Interface : fonctions de commutation | `0x53296694` et 12 fonctions `0x53298024` à `0x53299314` | `CaptureReadySwitchFunctionModel` (`GetEventSwitchForAppControl`) |
| Commandes distantes (app, câble) | `0x5328c25c`, `0x5328eca8`, `0x5328edd0`, `0x5328fc1c` | `RemoteCommandModel.cpp`, `DevelopmentCommandModel.cpp` |
| Contrôle à distance (HT) | `0x533b70c8`, `0x533d702c`, `0x533d7054`, `0x533eea8c` | `HTPropertyFactory`, `HTCamEventMonitor`, `RemoteLvBuffer` ; surtout « état == 1 » (intervalle) |
| Affichage | `0x532d5a84` | `LiveViewController::UpdateViewHistogram` |
| Affichage | `0x532a328c` (état == 0) | `CaptureReadyModel` (`DispMediaFatalError`) |
| **Prise de vue et traitement : ne pas toucher** | `0x5346a850` (calcul de l'état), `0x53515900`, `0x53515928`, `0x53517f0c` (`BEStillImageProcess`), `0x535a4ef0` (paramètres de fichier) | |

### 2. Lectures directes `ldrb [x,#0x6c0]`

- **Couche CommonProperty** (`0x53553a58` à `0x535545e0`) : une quarantaine de petites
  fonctions « autorisé = état ≠ 2 », souvent pour certaines valeurs seulement (0, 1, parfois 2) :
  disponibilité **valeur par valeur** d'options de réglages, par paires (réglage en cours / copie
  en `+4`). Elles sont appelées par des fonctions rangées dans une table à `0x540927e8` (deux
  tables de 265 entrées, entrée par défaut `0x5353ed9c` = toujours disponible) ; 65 entrées
  dépendent de l'état. **Les réglages correspondants ne sont pas encore identifiés** (l'index n'est
  pas l'ordre des champs de l'enregistrement ; le film et le ratio n'y figurent pas).
- **Prise de vue et traitement : ne pas toucher** : `0x5342a690`, `0x5343ba60` et `0x5343e670`
  (`LiveViewProcess`, `SelectSensorDriveMode`), `0x5346192c`, `0x5346b514` (28 appelants),
  `0x535141fc` (`IsMaxFolderCheck`), `0x535168f4`, `0x536dc0f4`, `0x536dc860`.

### Conséquence pour la phase 5

Le verrou natif n'est pas un seul test mais **une vingtaine de points d'interface**, plus la
couche CommonProperty. Étendre le verrou = faire voir « état 2 » à ces seuls points quand un
rouleau est chargé, jamais au code de prise de vue.

### Outil annexe

`0x5334688c` et `0x53386230` : réglage par nom pour le débogage (« StillAspectRatio » appelle le
setter du ratio `0x532525a4`, etc.). Permettra de nommer les champs de l'enregistrement.

## Phase 2.6 : le dialogue Next shot / Retake / Complete (2026-10-27)

### Observation sur le boîtier (utilisateur)

**Ouvrir le MENU pendant une multi-exposition revient à faire Complete** : rien n'y est grisé,
la séquence se termine. Le verrou natif ne concerne donc que ce qui reste accessible pendant la
séquence (levier ADJ, Fn, molettes, touches), pas le menu principal. Conséquence pour la phase 5 :
pendant un rouleau, le menu devra être verrouillé par nos soins (lignes grisées ou entrée
bloquée) ; l'hypothèse « étendre la condition native » du cahier des charges ne suffit pas.

### Chaîne Complete / Retake (statique)

| Étage | Complete (fin) | Retake | Preuve |
|---|---|---|---|
| Événement d'interface | **0xb8** | **0xb7** | table de sauts de `0x53227830` (index = événement - 0x34, table `0x53227850`) |
| Action | `0x532270f4` | `0x532270d4` | récupèrent le modèle (`0x5320b19c`) |
| Modèle | `0x5323a080` | `0x5323a1a4` | **seulement si l'état vaut 2** ; écrivent `+0x2e = 1`, `+0x8a3 = 0` |
| Commande vers la capture | `0x42411c16` | `0x42411817` | envoyée par `0x532286dc` |
| Nom de la commande | `CMD_SHOOTING_MULTI_EXPOSURE_END` (index 21) | `..._RETAKE` (index 22) | table de noms `0x540b4444` ; identifiant = `0x4241` + taille + (index + 1) |
| Machine à états | `0x5346a910` | `0x5346a8d8` | testé (`T10-FILMPROBE3`) |

- Qui publie l'événement 0xb7 (Retake) : la commande distante (`0x5328edc4`) et
  `QuickViewController` (`0x531ca7d8`, dans sa table de touches `0x53b41344` : touches 0x2b4,
  0x2b5, 0x2b6 ; la deuxième mène à `0x531ca7d8`). Le dialogue est donc l'**aperçu après la vue**.
- Qui publie l'événement 0xb8 (fin) : la commande distante (`0x5328ed48`) et neuf autres endroits
  (`0x531a4d80`, `0x531a6ef4`, `0x531cb5f4`, `0x531b3838`, `0x532a7c84`, `0x532a7cb0`,
  `0x532a7cdc`, `0x532a7d08`, `0x532a7f6c`) : vraisemblablement les sorties de la prise de vue
  (menu, lecture, levier ADJ, mode de déclenchement...). À identifier une par une.
- **Pour la phase 6** : avancer le film = publier l'événement 0xb8 (ou appeler `0x5323a080`) ;
  surimpression = ne rien faire (le déclencheur reste en multi-exposition).

### Les choix du dialogue (statique)

Table de `QuickViewController` à `0x53b41344` : trois lignes, désignées par leurs **identifiants
de texte** (vérifiés dans la table des textes anglais `0x55002bac`) :

| Texte | Ligne | Fonction | Effet |
|---|---|---|---|
| 0x2b4 | « Next shot » | `0x531ca804` | ferme l'aperçu, rien d'autre |
| 0x2b5 | « Retake shot » | `0x531ca7d8` | publie l'événement 0xb7 |
| 0x2b6 | « Complete » | `0x531cb6a0` | `0x531cb5f4` (drapeau `+0x182`, publie 0xb8), puis ferme |

La table voisine `0x53b41324` (0x2c5 « Cancel », 0x2c6 « Delete ») est le dialogue de suppression.
Publier l'événement 0xb8 : `0x532288b0(0x5320aefc(0x5320ad88()), 0xb8, 0, 0)`.

### Les émetteurs de l'événement 0xb8 (statique, à identifier sur le boîtier)

| N° | Fonction | Indice |
|---|---|---|
| 1 | `0x531a4d80` | si `0x531a4d38` (état 2) ; près des fonctions ADJ |
| 2 | `0x531a6ef4` | liste Fn (`FnListController`) |
| 3 | `0x531b3838` | si `0x531b307c` (état 2) ; mode de déclenchement |
| 4 | `0x531cb5f4` | « Complete » de l'aperçu |
| 5 à 9 | `0x532a7c84`, `0x532a7cb0`, `0x532a7cdc`, `0x532a7d08`, `0x532a7f6c` | `CaptureReadyModel`, notifications 0xaa, 0x89, 0x8b à 0x8d, 0x35, 0x19a (méthode `0x532a8c4c`, table de sauts `0x532a8c70`) |

Build de test `T10-FILMPROBE4` (`--emitters`) : chaque émetteur note son numéro ; la fin côté
modèle (`0x5323a080`, avant l'encodage de l'image finale) le recopie pour l'affichage (10 si aucun
des neuf). Émulé : chaque émetteur et la fin côté modèle exécutés depuis leur entrée réelle
(registres intacts, numéro écrit, reprise normale) ; contre-épreuves : la sonde échoue si l'on
inverse deux émetteurs ou les variantes. Les builds précédents ressortent identiques.

## Phase 2.7 : compteur de vues restantes à l'écran (statique, 2026-10-27)

Chaîne, du calcul à l'écran :

| Étage | Adresse | Rôle |
|---|---|---|
| Calcul | `StillControl/src/AvailableCounter.cpp` (côté traitement) | nombre de vues restantes |
| Message | `0x22080621` = `EVT_SHOOTING_UPDATE_AVAILABLE_COUNT_STILL` (index 32 de la table `0x540b4aa0`, octet bas = index + 1) | vers le modèle de prise de vue |
| Réception | `0x5323a878` (répartiteur du modèle) → `0x53236838` | range le résultat (8 octets) à `+0x3c` du modèle (`0x5320b19c`) |
| Getter | `0x53239e34` : `ldr r0,[r0,#0x3c]; bx lr` | **un seul appelant** |
| Texte | `0x532aa1d4` → `0x532aa140` | « ----- » (texte `0x5407118c`) si `0x5354867c` ou (état du modèle `0x53236f28` == 2 et nombre 0) ; sinon `snprintf(%d)` du nombre plafonné à 99999, tampon de 6 caractères |
| Écran | `LiveViewController` (`0x531714c8`, appel `0x531715b4`) | |

**Point d'accroche pour la phase 7** : `0x532aa1f4`, juste après le getter (r0 = nombre de vues
restantes) : y substituer le numéro de vue quand un rouleau est chargé. Ce chemin ne sert qu'à
l'affichage ; le nombre réel (`+0x3c`) reste intact pour le reste du firmware (carte pleine,
déclenchement). Le tampon de 6 caractères permet aussi « 12/36 ». Certitude : statique ; à
vérifier par un build de test (afficher par exemple le nombre d'expositions).

## Phase 2.8 : dossiers (statique, 2026-10-27)

### Nom de dossier sur 5 caractères : natif

- **Le GR III stocke un nom de dossier de 5 caractères dans ses réglages : `+0x936` à `+0x93a`**
  (champ de 5 octets de la carte, drapeau `0x93c`). Setter `0x5326ca50` (copie dans les huit
  enregistrements, donc réglage global), appelé par `0x5326caa0`, qui transmet ensuite le nom à
  l'enregistrement de prise de vue en direct (`0x5354d138`). Réglage de débogage par nom :
  `SetupFolderName` (`0x53330ba0`, 6 octets copiés).
- **Type de nom : octet `+0x934`** (huit enregistrements), setter `0x53258604`, réglage de
  débogage `SetupFolderNameType` (`0x53330b1c`, chaînes « Date » et « Any » ; valeurs à
  confirmer). Textes du menu : « Folder Name » (0x235, 0x236), contrôleur `FolderNameController`
  (`0x531de4b0`, `UpdateFolderName`).
- Pour le mode pellicule : nom = code du film (`CCHRM`, `LEICA`...), type = nom libre. À vérifier :
  quelle valeur de type utilise le nom libre, et si le menu natif le propose.

### « Create New Folder » : un drapeau

- Texte d'aide 0x2ab : « le dossier est créé à l'enregistrement de la prochaine image ».
- Dialogue : `FolderCreateController` (table de méthodes `0x53b475d8`) ; préparation `0x531e5ec8`
  (contrôleur 0x02000128) ; **validation `0x531e65b0`** : `0x5358515c(0x53584c74(), 1)`, puis le
  message de confirmation (contrôleur 0x02000129).
- `0x53584c74` renvoie l'objet d'informations fichiers (`0x55349808`, initialisé une fois) ;
  `0x5358515c(objet, v)` écrit `v` aux octets `+0x116` et `+0x117` de la structure pointée par
  `[objet + 0x248]`.

### Numéro de dossier en cours (brique 5, candidat)

Même structure (`[objet + 0x248]`) : `0x5358516c` lit un mot à `+0x118` et un demi-mot à
`+0x11c` ; `0x53585188` les écrit ; `0x5358519c` les remet à (−1, 0). Probablement le numéro de
dossier et le numéro de fichier en cours. Certitude : supposé ; à vérifier par un build de test.

### Résultats sur le boîtier (build T10-FILMPROBE4, 2026-10-27)

Certitude : **testé** (2 vues en multi-exposition avant chaque cas ; MM = émetteur + 1).

| Cas | Relevé | Lecture |
|---|---|---|
| E1 « Complete » du dialogue | `2012.01.01 05:51` | MM 01 : la fin **ne passe pas** par la fin du modèle (`0x5323a080`) avant l'encodage ; autre chemin, à trouver |
| E2 MENU | `2014.05.01 05:53` | MM 05 : émetteur 4, **`0x531cb5f4` (aperçu)** |
| E3 Lecture | rien | la séquence continue, le dialogue reste |
| E4 molette de mode | `2015.05.01 05:57` | MM 05 : émetteur 4 |
| E5 Fn | rien | la séquence continue |
| E6 levier ADJ | rien | la séquence continue |
| E7 mode de déclenchement | non fait | |
| E8 extinction | `2019.05.01 05:03` | MM 05 : émetteur 4 |
| E9 retrait de la carte | photo non enregistrée | la surimpression est perdue |

Conclusions : MENU, molette de mode et extinction terminent la séquence par l'aperçu
(`0x531cb5f4` → événement 0xb8 → `0x5323a080`). Lecture, Fn et ADJ ne la terminent pas. « Complete »
dans le dialogue la termine par un autre chemin.

### Build de test T10-FILMPROBE5 (briques 3, 4, 5)

`filmProbe: 'folders'` (`--folders`) :
- compteur à l'écran = nombre d'expositions (crochet `0x532aa1f4`, juste après le getter) ;
- à la fin du modèle (`0x5323a080` : MENU, molette, extinction), nom de dossier `TEST` + lettre
  (`'A' + fins % 26`) par `0x5326caa0`, type « nom libre » (1) par `0x53258604`, drapeau de nouveau
  dossier par `0x5358515c(0x53584c74(), 1)` ;
- incrustation `20YY.MM.01 HH:mm` : YY numéro de dossier candidat (`+0x118`) % 100, MM 1 + drapeau
  `+0x116` + 2 × drapeau `+0x117`, HH fins de séquence % 24, mm numéro de fichier candidat
  (`+0x11c`) % 60.

Émulé : chaque crochet exécuté depuis son site, avec bouchons pour les fonctions appelées (ordre et
arguments vérifiés : nom, type 1, drapeau 1 ; rien sans réglages chargés), compteur à l'écran,
400 cas d'horloge. Contre-épreuves : la sonde échoue si l'on inverse l'ordre des appels.

Attention : le nom et le type de dossier sont des **réglages sauvegardés** ; après le test, les
remettre depuis le menu (nom saisi au clavier virtuel, `SoftwareKeyboardController` `0x531dbce0` ;
type dans la liste `0x531b76c4`).

### Résultats sur le boîtier (build T10-FILMPROBE5, 2026-10-27, en cours)

Arborescence de la carte après le test : `105RICOH` (avant le test), puis `106TESTT` (6823, 6824 :
F1), `107TESTT` (6825, 6826 : F2), `108TESTU` (6827, 6828 : F3), `109TESTV` (6829, 6830 : F4),
`110TESTW` (6831 : F5).

- **Nom de dossier natif et drapeau de nouveau dossier : testés.** Chaque passage par la fin du
  modèle a ouvert un nouveau dossier `NNNTESTx` à l'enregistrement suivant ; **l'image
  superposée est enregistrée dans le nouveau dossier** (drapeau pris en compte avant son
  enregistrement). La numérotation des dossiers continue (106 à 110).
- La lettre retarde d'un cran : le crochet lit le compteur de fins avant `0x5346a910`.
- La fin du modèle (`0x5323a080`) est appelée **aussi hors multi-exposition** (dossier `106TESTT`
  créé avant F1) ; le test de l'état 2 est fait par la fonction d'origine, après le crochet. Le mode
  pellicule devra tester l'état lui-même.
- F4 (Complete du dialogue) a aussi créé un dossier : ce chemin passe par la fin du modèle avant
  l'enregistrement (E1 avait laissé penser le contraire).
- Candidat brique 5 : incrustations de F1 `2099.04.01 19:00` (6823 : mot `+0x118` > 999, deux
  drapeaux levés) et `2001.01.01 19:46` (6824 : `+0x118` = 1, `+0x11c` % 60 = 46, alors que 6824 % 60
  = 44).
- Incrustations de F2 à F5 (photo : YY, MM, mm) : 6825 (107, superposée) 01, 04, 46 ; 6826 (107)
  01, 01, 47 ; 6827 (108, superposée) 01, 04, 47 ; 6828 (108) 01, 01, 48 ; 6829 (109, superposée)
  01, 04, 48 ; 6830 (109) 01, 01, 49 ; 6831 (110, après extinction) 01, 04, 49.
- **Brique 5, lecture : testée.** Le demi-mot `[0x53584c74() + 0x248] + 0x11c` est le **numéro du
  dossier en cours** (106 % 60 = 46, etc.) ; il garde l'ancien dossier tant que la demande de
  nouveau dossier est en attente, et change à l'enregistrement qui crée le nouveau dossier. Les
  octets `+0x116` et `+0x117` sont la **demande de nouveau dossier en attente** (levés au moment de
  l'image superposée, à 0 ensuite). Le mot `+0x118` vaut 1 (−1 juste après le flash, photo 6823) :
  rôle à préciser. Reste à tester : **écrire** un ancien numéro pour y revenir.
- **Brique 3 : testée.** Compteur à l'écran pendant `T10-FILMPROBE5` : 81, 82, 83, 84, une photo
  à chaque fois. Le crochet `0x532aa1f4` remplace bien l'affichage des vues restantes, sans gêner
  le déclenchement.

### Brique 5, écriture : le candidat n'est pas la commande (statique, 2026-10-27)

- `0x53585188` (écriture de `+0x118` et `+0x11c`) a **un seul appelant**, `0x535b2ac4`, dans le
  service de création DCF (`ContentsControl/Camera/DCF/src/DcfContentsCreateService.cpp`, appelé
  par `0x535b2cbc` et `0x535b2e8c`, « namingInfo »). Il calcule d'abord le nom de l'objet à créer
  (`0x535b6858`), puis, si une condition (`0x53585150`) est vraie, **recopie** dans `+0x118` /
  `+0x11c` le résultat (mot `[service + 0x38]`, numéro de dossier) ; sinon il les remet à
  (−1, 0) (`0x5358519c`). S'il faut créer un dossier, il le crée (heure par `0x536b6510`) puis
  baisse les drapeaux (`0x5358513c(info, 0)`, `0x5358515c(info, 0)`).
- Conclusion : `+0x11c` est un **compte rendu** du dossier du dernier objet créé, pas la variable
  qui choisit le dossier du suivant. L'écrire ne ferait probablement rien.
- Le choix du dossier se fait dans le calcul du nom DCF : `0x535b6858` aiguille entre trois
  stratégies (`0x535b6678`, `0x535b66e0`, `0x535b67dc`) selon deux octets de la description de
  nommage (`+0x15`, `+0x0`) ; chaînes voisines « GetDirectoryType », « dataCreationTime » ;
  `0x535b6964` compare des noms de dossiers (préfixe « _ », numéro sur deux chiffres). À étudier.
- Correction (phase 2.9) : `0x535b6858` ne choisit rien, elle **met en forme** le nom à partir d'un
  numéro reçu en `r2` (voir ci-dessous).

## Phase 2.9 : choix du dossier d'une photo (statique, 2026-10-27)

Chaîne de création d'un fichier, toutes dans `DcfContentsCreateService.cpp` :

- `CreateContents` `0x535b3070` (et `CreateVirtualContents` `0x535b32d8`, 4e argument 1) appelle
  `SetFilePath` `0x535b2e8c(service, nommage, chemin, ...)` avec `chemin` = requête + `0xc`. Dans
  `chemin` : demi-mot `+4` = **numéro de dossier**, demi-mot `+6` = numéro de fichier. Certitude :
  forte (lecture du code).
- `SetFilePath` : si `chemin+4` vaut **0**, le numéro est choisi par `GetTargetDirectoryNumber`
  `0x535b21c8` (chaîne de log), le dossier est créé s'il diffère du dossier visé
  (`0x535b2ac4`), puis le numéro est écrit dans `chemin+4`. Si `chemin+4` **n'est pas 0**, il est
  pris tel quel : contrôle de plage (100 à 999), recherche dans la base des dossiers
  (`0x535b7480`) ; **s'il existe, rien n'est créé**, sinon il est créé avec le nom en cours.
- Base des dossiers : objet `X = [[service + 8] + 8]`. `X + 0x10` : table de 900 pointeurs
  (dossiers 100 à 999, index = numéro − 100). `X + 0x28` : index du **plus petit** dossier,
  `X + 0x2a` : index du **plus grand** (accesseurs `0x535b5bc4`, `0x535b5b98` ; « suivant » /
  « précédent » `0x535b5bd4` / `0x535b5c5c` bouclent de l'un à l'autre). `X + 0x4a` : numéro
  réservé par une demande de nouveau dossier.
- Dossier visé (`0x535b5ba8`) : le **plus grand** dossier existant, ou 0 si `X + 0x4a` l'a
  dépassé (on crée alors `max(plus grand, X + 0x4a) + 1`, `0x535b5ce0`). C'est la règle DCF
  habituelle : **il n'existe pas de variable « dossier en cours »** à réécrire.
- Le chemin vers un dossier existant est construit à partir de **son propre nom** dans la base
  (`0x535b756c` → `0x535b74c0`, nom par la méthode `+8` de l'entrée), qui charge aussi la liste de
  ses fichiers dans `[service + 0xc]`.
- Numéro de fichier (`0x535b1efc`) : si `chemin+6` vaut 0, compteur continu des réglages
  (`0x53584db8`) + 1, au moins le suivant libre du dossier (`0x535b7184`). Il continue donc la
  numérotation même dans un ancien dossier.
- `0x535b6858` : mise en forme du nom (3 chiffres + suffixe) ; `0x535b6678` nom fourni par la
  description, `0x535b66e0` forme date `NNN_MMDD`, `0x535b67dc` nom libre des réglages
  (`0x53585200`).
- Conséquence pour la brique 5 : pour revenir dans un ancien dossier, il suffit d'écrire son
  numéro dans `chemin+4` à l'entrée de `SetFilePath` quand il vaut 0. Octets identiques sur IIIx
  1.60 à cet endroit.

### Build de test T10-FILMPROBE6 (brique 5, écriture)

- Crochet à l'entrée de `SetFilePath` (`mov ip,sp` remplacé). Si `chemin+4` vaut 0 **et** qu'un
  mode U est rappelé (octet de mode `*(u8*)*(0x55063f30)` non nul), il écrit le **plus petit**
  dossier existant (`X + 0x28` + 100), seulement si son entrée de table n'est pas vide. Tous les
  registres sont conservés. Pas de compteur, horloge normale.
- Vérifié en émulateur (`tools/gr3x/film_probe_check.py`, 36 cas : modes 1 à 255, index 0 à 899 ;
  aucun effet si dossier déjà fourni, mode 0, pas de modèle, pointeur nul ou mal aligné, index
  hors plage, entrée vide) ; contre-épreuves (mauvais dossier attendu, mode 0) détectées. La
  fonction native elle-même n'est pas exécutée en émulateur.
- Attendu sur le boîtier : en P, Av, etc., les photos vont dans le dossier le plus élevé ; en U1,
  U2, U3, dans le plus ancien dossier, avec la numérotation continue.

### Résultats sur le boîtier (build T10-FILMPROBE6, 2026-10-27)

Dossiers au départ : `100RICOH`, `101RICOH`. Contenu à la fin (capture de l'utilisateur) :
`100RICOH` : `_R016838.DNG`, `_R016839.DNG`, `_R016840.DNG` + `.JPG`, `_R016841.JPG`,
`_R016842.JPG`, `R0016844.JPG` ; `101RICOH` : `R0016837.JPG` ; `102RICOH` (créé à 22:10) :
`R0016843.JPG`, `R0016845.JPG`. (`_R` : espace couleur Adobe RGB de la BOX de U1.)

- R1 (P) : 6837 dans `101`, le plus élevé. Conforme.
- R2 à R4 (U1 : RAW, RAW+JPEG, multi-exposition) : 6838 à 6842 dans `100`, le plus ancien,
  numérotation continue, DNG et JPEG ensemble. Conforme. R6 (U2, après extinction) : 6844 dans
  `100`. Conforme.
- **Brique 5, écriture : testée.** Imposer le numéro de dossier à l'entrée de `SetFilePath` fait
  enregistrer dans un ancien dossier existant, sans erreur, nom du dossier respecté.
- **Effet de bord** : R5 (retour en P après U1) a **créé `102RICOH`** au lieu d'écrire dans
  `101`. R6 (P après la photo U2) va dans `102` sans nouveau dossier. Pistes statiques : dans
  `GetTargetDirectoryNumber`, un nouveau dossier est pris si la demande `+0x116` est levée ou si
  le bit du dossier visé est mis dans la table de bits `[info + 0x248] + 0x10 + emplacement * 0x80`
  (`0x535853a4`) ; ces deux marques sont posées par `0x535a83a4` (« GetDcfInformationService »,
  appelée par `0x535a84f8`) selon les drapeaux de l'entrée du dossier visé (octet `+0xe`, bits 1
  et 2) et une analyse de ses fichiers (`0x535a81b8`). Cause exacte non établie.
- **Suppression** : en lecture, la suppression de 2 photos anciennes a laissé « Data being
  processed » affiché sans fin, alors que les photos ont bien été supprimées
  (`DcfContentsDeleteService`, `0x535b3810`, touche aussi `+0x116` / `+0x117`). Lien avec le
  crochet non établi.

### Effet de bord : d'où vient le nouveau dossier (statique, 2026-10-27)

- `GetTargetDirectoryNumber` (`0x535b21c8`), dossier visé = le plus grand. Pour un dossier au nom
  libre identique au nom en cours (`GetDirectoryType` `0x535b6a48` rend 1 ; 0 = dossier date du
  jour, 2 = autre), il prend un **nouveau dossier** (numéro + 1, `0x535b2148`) si : la description
  de nommage demande la forme date (octet `+0`), ou la demande `+0x116` est levée, ou (octet `+0x16`
  de la description) le bit du dossier est mis dans la table de bits `[info + 0x248] + 0x14 +
  emplacement * 0x80` (lecture `0x535853a4`, écriture `0x5358533c(info, emplacement, dossier, 0/1)`).
- `0x535a83a4` (préparation, appelée par `0x535a84f8`) lève `+0x116` pour le dossier visé si
  l'entrée a le drapeau `+0xe` bit 2, ou, au premier contrôle (bit 1 absent), si son bit est mis
  dans la table ou si l'analyse du **dernier fichier** du dossier (`0x535a81b8` : lecture de ses
  métadonnées, étiquettes `0x6b`, `0xc`, `0x86`, `0x55`) le demande.
- **Piste principale** : à la fermeture d'un fichier créé (`EventCloseCreateContents`,
  `0x535a6b28`), si l'octet `+0x21` de la requête est non nul, le firmware met le bit du **plus
  grand dossier** (`0x535b7424`) et non du dossier où le fichier a été écrit. Une photo écrite dans
  `100` avec ce drapeau marque donc `101`, et la photo suivante en P part dans un nouveau dossier.
  Qui pose `+0x21` (RAW ? multi-exposition ?) : non trouvé (la requête est remise à zéro en
  `0x5359c4e4`). Certitude : moyenne.
- La suppression (`DcfContentsDeleteService`, `0x535b3810`) écrit aussi dans cette table et dans
  `+0x116` / `+0x117`.

### Isolement du déclencheur (build T10-FILMPROBE6, 2026-10-27)

Tests D1 à D4 (plus grand dossier au départ : `102`). Résultat (capture de l'utilisateur) :

- D1 : P 6846 (supprimée ensuite en D4), U1 JPEG 6847 dans `100`, P 6848 dans `102`. Pas de
  nouveau dossier.
- D2 : U1 DNG 6849 dans `100`, P 6850 dans `102`. Pas de nouveau dossier.
- D3 : U1 multi-exposition, 6851 et 6852 dans `100`, puis P 6853 dans **`103RICOH`, nouveau**.
- D4 : suppression en P de 6846 (dossier `102`) sans blocage. D5 (suppression dans `100`) non
  fait.
- **Testé : la multi-exposition est le déclencheur**, en accord avec la piste statique (fin d'une
  multi-exposition : le bit du plus grand dossier est mis à la fermeture du fichier, drapeau
  `+0x21` de la requête). Le RAW et le JPEG seul ne déclenchent rien. R4 puis R5 (même suite) avaient
  créé `102`.
- Correction envisagée, un seul mot : en `0x535a6dac`, `mov r2,r7` (plus grand dossier) devient
  `ldrh r2,[r6,#0x10]` (dossier où le fichier a été écrit : chemin de la requête, `+0xc + 4`). En
  usage normal les deux sont égaux, donc rien ne change ; avec un dossier imposé, la marque va sur
  le bon dossier. `r6` est la requête dans toute la fonction ; octets identiques sur IIIx 1.60.

### Build de test T10-FILMPROBE7 (correction de la marque)

- T10-FILMPROBE6 + le mot `0x535a6dac` : `mov r2,r7` (`e1a02007`) devient `ldrh r2,[r6,#0x10]`
  (`e1d621b0`). Aucun code ajouté.
- Vérifié en émulateur : 48 cas (les 36 du crochet, plus 12 sur la marque : r2 = dossier de la
  requête quel que soit le plus grand, autres registres intacts) ; contre-épreuve sur le build
  sans correction détectée. 321 tests passent (5 échecs habituels, fichiers privés GR IV absents).
- Attendu sur le boîtier : une multi-exposition en U puis une photo en P ne crée plus de dossier.

### Résultats sur le boîtier (build T10-FILMPROBE7, 2026-10-27)

Plus grand dossier au départ : `103`. Contenu à la fin (capture de l'utilisateur) :

- E1 : P 6854 dans `103` ; U1 multi-exposition, 6855 et 6856 (`_R`, Adobe RGB) dans `100` ; P 6857
  dans **`104RICOH`, nouveau**. La correction de `0x535a6dac` **ne suffit pas**.
- E2 : P 6858 dans `104` ; U2 multi-exposition, un seul fichier 6859 dans `100` ; P 6860 dans `104`.
  Pas de nouveau dossier.
- E3 / E4 : suppressions dans `100` (6847, 6849) et `101` (6837, dossier `101` disparu, vide)
  sans blocage. Le blocage de la première fois ne se reproduit pas.
- Observation : la multi-exposition en U1 donne toujours **deux fichiers** (R4, D3, E1), en U2 un
  seul. Réglage de la BOX de U1 à identifier.
- Autres poseurs de marques trouvés : `0x535aa224` (dans `0x535a9e18`, dossier lu dans un chemin,
  `0x535b9788`), la suppression `0x535b3908` ; demande `+0x116` / `+0x117` posée par `0x535a5268`
  selon un type de paramètre (2 : `+0x116` seul ; 3 : les deux, si rien n'est en attente).

### Comportement natif de la multi-exposition avec vues intermédiaires (testé, 2026-10-27)

- La BOX de U1 est en multi-exposition « Blended » **avec sauvegarde des vues intermédiaires** :
  d'où deux fichiers par séquence de 2 vues (`_R016855` vue 1, `_R016856` superposition). U2 ne
  sauvegarde pas : un seul fichier.
- T1 (en P, crochet inactif) : séquence avec vues intermédiaires, 6861 et 6862 dans **`105RICOH`,
  nouveau**. T2 (photo simple en P) : 6863 dans **`106RICOH`, nouveau**.
- **Natif** : une séquence qui garde ses vues intermédiaires est isolée dans son propre dossier ;
  le boîtier demande un nouveau dossier avant son premier fichier, et ferme ce dossier après
  (marque à la fermeture, `0x535a6d60`). Le dossier imposé par le crochet laissait la première
  demande en attente : la photo suivante en P la consommait (`102`, `103`, `104`). La correction
  de la marque (T10-FILMPROBE7) traite le second point.

### Build de test T10-FILMPROBE8 (annulation de la demande)

- T10-FILMPROBE7 + : quand le crochet impose le dossier, il annule la demande de nouveau dossier
  en attente (`0x5358513c(0x53584c74(), 0)`, `+0x116` et `+0x117` à 0).
- Vérifié en émulateur (appel fait une fois à chaque dossier imposé, jamais sinon, registres
  intacts) ; contre-épreuve sur le build sans annulation détectée. 322 tests passent (5 échecs
  habituels).
- Effet assumé pour le test : en mode U, « Create New Folder » est annulé par la photo suivante.

### Résultats sur le boîtier (build T10-FILMPROBE8, 2026-10-27)

Plus grand dossier au départ : `106`.

- F1 : P 6864 dans `106` ; U1 (vues intermédiaires) 6865 `.JPG` (vue 1) et 6866 `.DNG`
  (superposition, qualité de la BOX) dans `100` ; P 6867 dans **`107RICOH`, nouveau**. L'annulation
  dans le crochet **ne suffit pas**.
- F2 : U2 6868 dans `100` ; P 6869 dans `107`. Pas de nouveau dossier. Conforme.
- F3 (P, natif) : séquence 6870 à 6872 dans **`108`, nouveau** ; photo simple 6873 dans **`109`,
  nouveau**. Conforme au comportement d'origine : rien de cassé hors des modes U.
- Lecture : la demande qui crée le dossier après la séquence est posée **après** le dernier
  fichier de la séquence (le crochet ne repasse pas ensuite), ou par un autre mécanisme que la
  marque de `0x535a6dac`. Candidat principal : `0x535a5268` (type 2 : `0x5358513c(info, 1)` puis
  `0x5358515c(info, 0)` ; type 3 : les deux à 1), encore en mode U à la fin de la séquence.

### Décision (2026-10-27)

- Seuls U1, U2, U3 portent un rouleau ; P, Av, Tv, M restent libres (cahier des charges mis à jour).
- Voie A : au chargement, le mod force **Save Interim Images à Off** et le verrouille pendant le
  rouleau. Le dossier en trop après une séquence n'apparaît qu'avec ce réglage à On (R4, D3, E1,
  F1 contre R6, E2, F2) : il disparaît à la source. Pas de build T10-FILMPROBE9 (blocage des
  demandes de nouveau dossier abandonné). La correction de la marque (`0x535a6dac`) est gardée.
- Prochaine étape : trouver le champ Save Interim Images dans l'enregistrement des réglages.

### Champ Save Interim Images (statique, 2026-10-27)

- Nom interne (table des propriétés, commande de débogage) : `StillMultiExposureSaveProcess`,
  voisin de `StillMultiExposureCompositeType`. Analyseurs `0x53306c78` (texte vers valeur) et
  `0x533668a0` (valeur vers texte).
- **Octet `+0x482` de l'enregistrement des réglages** ; getter `0x532451d0(UserDataModel)`,
  setter `0x53262990(UserDataModel, valeur)` (écrit l'octet puis prévient la prise de vue,
  `0x5354c744`). La carte des champs le classe comme champ de BOX (drapeau `+0x483`) : chaque
  mode U a le sien.
- Valeurs : **0 `Off`**, 1 `Original`, 2 `Composite`, 3 `OriginalComposite`. Libellés du menu
  (relevés sur le boîtier) : 1 **Unblended** (chaque vue seule), 2 **Blended** (superpositions
  intermédiaires), 3 **Unblended + Blended**, 0 **Off**. U1 est en Blended (2) : après la vue 1, la
  superposition intermédiaire est la vue 1 seule (`_R016855`, « photo normale »), puis la
  superposition finale (`_R016856`). Certitude : forte.
- Pour le chargement : `0x53262990(0x5320b31c(0x5320ad88()), 0)`.

### Décision : une BOX = un rouleau (2026-10-27)

- Ligne de menu « Mode pellicule : On / Off » enregistrée dans la BOX (octet libre de
  l'enregistrement). Démarrage du rouleau à la première vue dans un mode U dont la BOX est sur On ;
  fin de rouleau : nouveau rouleau automatique (nouveau dossier, vue 1) ; Off ou Save Settings sur
  une BOX entamée = rembobiner. Plus de ligne « Charger » ni de chargement provisoire.

## Phase 3.1 : état du rouleau et compteur de vues (2026-10-27)

### Sauvegarde immédiate (statique)

- `0x5323f274` (sauvegarde à l'extinction) écrit chaque copie des réglages dans un **fichier** de la
  mémoire interne : `0x53826c54(stockage, index, taille, données)`, stockage =
  `[0x53828014() + 8]`, nom `APData%02d` (`0x53826bdc`, « src/AppData.cpp »), lecteur interne
  `H:\DOMDTBK`. Index : 0 l'octet de mode (1 octet), **1 l'enregistrement en cours**, **2 + k la
  copie k** (table `0x53b59200` : 2..8), 9 et 10 les propriétés communes. On peut donc écrire un
  seul enregistrement. Certitude : forte (lecture du code), non testé sur le boîtier.
- Save Settings dans la BOX n : `0x5324b760(objet, n)` (memcpy de l'enregistrement en cours vers la
  copie n, puis fusion `0x53246df8`), appelé par `UserModeBoxSelectController`.
- Rappel d'un mode : dans `0x53279fa8`, `r6` garde le mode rappelé de `0x53279fb8` à `0x5327a00c` ;
  l'enregistrement va aux valeurs actives en `0x5327a018`, après la copie (crochet du garde-fou).

### Build de test T11-ROLL1 (`core/src/fw/gr3x/film-roll.ts`)

- Mode pellicule forcé dans U1 à U3 (octet de mode 1 à 6), en attendant la ligne de menu.
- État : `0x9b1` bit 1 rouleau entamé, `0x9b2` vue à prendre ; écrit dans l'enregistrement en cours
  et dans la copie de la BOX active.
- Première exposition (préfixe du crochet d'exposition) : démarre le rouleau, vue 1.
- Fin du modèle `0x5323a080` (état de multi-exposition 2) : vue + 1 ; au-delà de la longueur (ratio
  `+0x4c2` : 3:2 36, 1:1 12, XPan 21, sinon 36) le rouleau se termine ; puis écriture immédiate des
  fichiers 1 et mode + 2.
- Compteur à l'écran : vue à prendre en U (1 avant le démarrage), compte normal ailleurs.
- Save Settings dans la BOX n : rouleau de la BOX n terminé (et celui en cours si n est le mode actif).
- Rappel de U1 à U3 : Save Interim Images (`+0x482`) à Off dans l'enregistrement en cours, par le
  crochet de rappel du garde-fou (option `recallAfter`).
- Vérifié en émulateur (`tools/gr3x/film_roll_check.py`) : 1372 cas (exposition 48, fin 960 dont
  108 avances et 72 fins de rouleau, compteur 192, Save Settings 72, rappel natif 28) ; trois
  contre-épreuves détectées ; sonde du garde-fou adaptée et repassée. 324 tests passent.
- Limites : seules les séquences de multi-exposition font avancer le film (la BOX doit être en
  multi-exposition) ; pas encore de dossier de rouleau, ni de numéro de vue incrusté.

### Résultats sur le boîtier (build T11-ROLL1, 2026-10-28)

- G2 : U1, 2 vues + Complete : **un seul fichier** (6877), compteur 2. Save Interim Images forcé à
  Off au rappel : **testé**.
- G3 : une vue + Complete : 3 (6878) ; MENU sans vue : reste à 3. G4 : P montre le compteur normal,
  retour sur U1 : 3.
- G5 : **retrait de la batterie sans éteindre : 3 retrouvé** ; extinction normale : 3. L'écriture
  immédiate des fichiers `APData` (index 1 et mode + 2) marche : **testée**.
- G6 : U2 a son propre rouleau (1, puis 2), U1 garde 3. G7 : Save Settings dans BOX2 depuis U2 :
  U2 revient à 1 (rembobinage : **testé**).
- G7 suite : Save Settings dans BOX2 **depuis U1** a recopié les réglages en cours (ceux de la BOX3
  rappelée par U1) dans la BOX2 : comportement natif (`0x5324b760` copie l'enregistrement en cours),
  pas un effet du mod. La consigne de test était ambiguë ; l'utilisateur a perdu le monochrome de
  la BOX2.
- G8 : aucun message inhabituel ; les autres BOX intactes.

## Phase 3.2.1 : dossier du rouleau (2026-10-28)

### Conception

- Numéro du dossier du rouleau : `0x9b3` (bits bas) + bits 2 et 3 de `0x9b1` (bits hauts), 10 bits.
  Effacé au démarrage d'un rouleau, à sa fin et au rembobinage.
- Crochet à l'entrée de `SetFilePath` (`0x535b2e8c`), quand le chemin n'a pas déjà un numéro :
  - mode U avec rouleau entamé : le dossier du rouleau s'il existe dans la base des dossiers ; sinon
    le numéro du prochain nouveau dossier donné par le boîtier (`0x535b742c` →
    `max(plus grand, réservé) + 1`, 100 au minimum, 0 au-delà de 999), aussitôt mémorisé comme
    dossier du rouleau (enregistrement en cours et BOX). `SetFilePath` crée un dossier imposé
    absent par le même appel que pour un nouveau dossier natif (`0x535b2ac4(service, numéro,
    nommage, 0)`, en `0x535b3060` au lieu de `0x535b2f2c`) : aucune demande de nouveau dossier
    (`+0x116` / `+0x117`) n'est utilisée. Certitude : forte pour le chemin (lecture du code), non
    testé sur le boîtier ;
  - modes libres (et tout autre cas) : si le plus grand dossier (celui que le boîtier viserait) est
    le dossier d'un rouleau entamé d'une BOX 1 à 6, le prochain nouveau dossier est imposé : les
    photos libres ne vont jamais dans le dossier d'un rouleau (elles ouvrent leur propre dossier,
    qui redevient le plus grand). Sinon rien ne change.
- La marque de dossier de la multi-exposition va sur le dossier écrit (`0x535a6dac`, comme
  T10-FILMPROBE7).
- Le dossier est mémorisé en RAM tout de suite et écrit dans les fichiers à la fin de séquence
  suivante ; un retrait de batterie avant la première fin de séquence d'un rouleau en perd le
  dossier : la photo suivante en ouvre un autre.

### Build de test T11-ROLL2

- T11-ROLL1 + le dossier du rouleau. Vérifié en émulateur (`tools/gr3x/film_roll_check.py`) : 2028
  cas, dont 584 sur `SetFilePath` (modes 0 à 7, rouleau entamé ou non, dossier mémorisé absent,
  hors plage ou existant, prochain numéro 0 ou non, numéro déjà fourni) et 72 sur les modes libres
  face au dossier d'un rouleau ; quatre contre-épreuves détectées ; sonde du garde-fou repassée.

### Résultats sur le boîtier (build T11-ROLL2, 2026-10-28)

Plus grand dossier au départ : `109RICOH`. Toutes les photos de H1 à H9 (6884 à 6893 : P en JPEG
`R00`, U1 en DNG `_R`, U2 en JPEG) sont dans **`109RICOH`** : **aucun dossier créé**, ni pour les
rouleaux (H2, H6, H9) ni pour P (H4). Compteur conforme (H9 : rembobinage puis 2).

- Le code présent dans le build est conforme (désassemblé). Le crochet de `SetFilePath` n'a donc pas
  pris le chemin prévu, ou `SetFilePath` n'a pas utilisé le numéro imposé. Hypothèses : numéro déjà
  fourni à l'entrée pour ces photos, prochain numéro (`0x535b742c`) à 0, ou création refusée puis
  repli. Non tranché statiquement : build de diagnostic proposé (T11-ROLL2D).
- Remarque : les rouleaux de U1 et U2 démarrés sous T11-ROLL1 gardaient dans `0x9b3` et `0x9b1`
  des restes des builds de sonde (compteurs) : leur « dossier » pouvait valoir n'importe quoi. Le
  rouleau de U2 redémarré en H9 avait, lui, un dossier effacé.

### Build de diagnostic T11-ROLL2D

- T11-ROLL2 + enregistrement de ce que voit le crochet de `SetFilePath`, dans des mots libres
  (zone `sbrk` remise à zéro du round 10) : `0x55804390` demi-mot numéro reçu, `+2` chemin
  (1 mode libre inchangé, 2 dossier du rouleau, 3 nouveau dossier imposé, 4 pas de prochain numéro,
  5 numéro déjà fourni, 6 mode libre déplacé hors d'un dossier de rouleau), `+3` résultat de
  `SetFilePath` (la fonction est appelée, adresse de retour gardée en `0x5580438c`), `+4` nombre
  d'appels, `+6` demi-mot prochain numéro demandé.
- Date incrustée : `20YY.MM.DD HH:mm` = YY numéro reçu % 100, MM chemin (+ 6 si réussite),
  DD 1 + appels % 28, HH dossier du rouleau en cours % 24, mm prochain numéro % 60.
- Vérifié en émulateur : 2620 cas (dont 512 de diagnostic et 864 de l'horloge), deux
  contre-épreuves détectées, sonde du garde-fou repassée.

### Résultats sur le boîtier (build T11-ROLL2D, 2026-10-28)

Plus grand dossier au départ : `109`.

| Test | Fichier | Dossier | Date incrustée |
|---|---|---|---|
| I1 P | 6894 | 109 | 2000.01.01 21:00 |
| I2 U1 | 6895 | **110, nouveau** | 2000.11.03 00:00 |
| I3 U1 | 6896 | 110 | 2010.01.05 14:00 |
| I4 P | 6897 | **111, nouveau** | 2010.11.07 21:00 |
| I5 U2 | 6898 | **112, nouveau** | 2011.11.09 20:00 |

- **Les dossiers marchent comme prévu** : nouveau dossier au premier fichier d'un rouleau (U1 110,
  U2 112), retour dans le dossier du rouleau (I3), P déplacé hors du dossier d'un rouleau (I4 : 111).
- Lecture du diagnostic : DD = 1, 3, 5, 7, 9 : **deux appels de `SetFilePath` par photo**, et la date
  est lue **avant** les appels de la photo (I1 : aucun appel encore) ; chaque photo montre donc le
  dernier appel de la photo précédente. Ce dernier appel reçoit un numéro déjà fourni et réussit
  (MM 11 = chemin 5 + 6) ; I3 (MM 01 avec un numéro reçu de 110) reste inexpliqué. HH 14 en I3 = 110
  mémorisé par le rouleau de U1 (110 % 24).
- Pourquoi T11-ROLL2 n'a rien créé : non établi. Le code du dossier est identique dans les deux
  builds (le diagnostic ajoute l'enregistrement et l'appel de la fonction) ; à vérifier que la mise
  à jour T11-ROLL2 a bien été appliquée.

## Phase 3.2.2 : compteur « vue/total » et multi-exposition imposée (2026-10-28)

### Décisions

- Rien n'est incrusté sur la photo. À l'écran, à la place du compteur de vues restantes (en haut à
  droite) : `12/36`, le total selon le format.
- Au rappel d'un mode U, le mode d'entraînement est mis en multi-exposition (comme Save Interim
  Images à Off) : chaque vue passe par une fin de séquence, la prise de vue simple n'a pas à être
  comptée à part.

### Briques (statique)

- Texte du compteur : `0x532aa140(objet, tampon, valeur)` = `snprintf(tampon, 6, "%d", min(valeur,
  99999))` (`0x53141100`, format `0x53d52d54`), ou `-----` dans certains états. « 72/72 » tient en
  5 caractères. Le firmware contient `"%d/%d"` (fin de `"%f, %d/%d"`, `0x53c0ca59`).
- Mode d'entraînement : octet **`+0x472`** (`StillDriveMode`, getter `0x53245190`) : 0 Single,
  1 Continuous, 2 Bracket, **3 MultiExposure**, 4 Interval, 5 IntervalMultiExposure. Setter
  `0x5327b744(UserDataModel, mode)` : écrit l'octet puis applique l'enregistrement
  (`0x532750f8`, comme le rappel) et publie l'événement `0x17b`.

### Build de test T11-ROLL3

- T11-ROLL2 + compteur `vue/total` (le crochet écrit le texte par `snprintf` puis rend la main à
  l'appelant de `0x532aa1d4` ; hors mode U, compte normal) + multi-exposition au rappel ; le
  crochet de `SetFilePath` appelle la fonction comme dans le diagnostic qui a marché (adresse de
  retour en `0x5580438c`).
- Limite : en mode U, le compteur ne montre plus `-----` (carte absente ou pleine).
- Vérifié en émulateur : 2700 cas (dont 768 du compteur), quatre contre-épreuves détectées ;
  sonde du garde-fou adaptée (multi-exposition au rappel) et repassée.

### Résultats sur le boîtier (build T11-ROLL3, 2026-10-28)

- J1 : U1 affiche `3/36`, mode d'entraînement en multi-exposition au rappel : **testé**.
- J2 : 1 vue + Complete : compteur + 1, photo dans `110` (dossier du rouleau de U1).
- J3 : P : compteur normal ; photo dans un nouveau dossier `113` (le plus grand, `112`, est celui
  du rouleau de U2).
- J4 : format 1:1 en U2 : `vue/12`, retour au format d'origine : `vue/36`.
- J5 : mode d'entraînement mis en vue par vue en U1, passage en P puis retour : multi-exposition.
- J6 : le texte `vue/total` tient à l'écran, « calé entre RAW et SD ».
- **Phase 3 (cœur du rouleau sans menu) : testée sur le boîtier.** Demande de l'utilisateur pour la
  suite : l'option « mode pellicule » par BOX (phase 4).

## Phase 4 : ligne de menu « Film Roll Mode » (2026-10-28)

### Emplacement (statique)

- Le constructeur du menu (`0x5319a778`) recopie chaque onglet dans un emplacement fixe de l'objet
  du menu (`0x384` octets, 38 lignes au plus par onglet). L'onglet Still Image Settings
  (`0x53b36dec`) a 38 lignes ; seules ND (13) et HDF (25) dépendent du modèle, et GR Mod a déjà pris
  la place de celle qui manque pour Date Imprint : **plus aucune place**. Onglets : vidéo 18 lignes,
  lecture 16, **Customize Settings (C) 22** (`0x53b3649c`, Save Settings `0x020000e1` en premier,
  pages `[0, 4, 13]`), Setup 30.
- Décision de l'utilisateur : **sous Save Settings, dans Customize Settings**.
- Le contrôleur du menu est construit à chaque ouverture (la fabrique `0x5316f3bc` appelle son
  constructeur `0x5319aa68`) : la fonction de visibilité d'une ligne (comme ND / HDF, appelée par
  `0x5319a720`) est réévaluée à chaque ouverture.
- Griser une ligne : mécanisme non trouvé (les identifiants servent d'index dans des tables). La
  ligne est **masquée** en P, Av, Tv, M par sa fonction de visibilité ; griser reste à étudier.

### Mise en œuvre (`film-roll.ts`, forme 'menu' ; `datestamp.ts`)

- Bit 0 de `0x9b1` = Film Roll Mode de la BOX. Tout le mode pellicule (démarrage, avance, compteur
  `vue/total`, dossier, multi-exposition et Save Interim Images au rappel) ne s'applique qu'aux
  modes U dont l'enregistrement en cours a ce bit.
- Menu C recopié avec la ligne en position 1 (23 lignes, pages `[0, 5, 14]`) ; l'entrée du menu C
  dans la table des onglets (`0x55001ec4`, initialisée depuis `0x5407d404`) pointe la copie.
  Identifiant `0x020001b0` (contrôleur de liste de Horizon Correction, comme les listes de GR Mod).
- Liste Off / On (textes et icônes encadrées du boîtier). Choisir On (en mode U) : bit 0 dans
  l'enregistrement en cours, puis Save Interim Images à Off et multi-exposition par les setters du
  boîtier (`0x53262990`, `0x5327b744`). Choisir Off : bit 0 effacé et rembobinage (rouleau terminé
  dans l'enregistrement en cours et dans la BOX active). La BOX garde sa propre valeur jusqu'à Save
  Settings (qui rembobine aussi).
- Nom en 21 langues ; chaque caractère existe dans les textes du boîtier pour la langue, sauf le
  chinois simplifié : 胶卷 n'existe dans aucun texte, remplacé par 底片模式 (底 et 片 existent dans
  les textes en chinois traditionnel) ; à vérifier à l'écran.

### Build de test T12-MENU1

- Vérifié en émulateur (`tools/gr3x/film_roll_check.py`) : 2900 cas, dont 12 avec Film Roll Mode
  à Off, 16 de visibilité, 32 de valeur courante, 96 de choix de valeur, la ligne et la liste ;
  quatre contre-épreuves détectées ; sonde du garde-fou adaptée et repassée ; menu C recopié vérifié
  (21 lignes officielles dans l'ordre, en-tête inchangé) ; T11-ROLL3 reconstruit identique.

### Résultats sur le boîtier (build T12-MENU1, 2026-10-28)

- K1 : en P, la ligne n'apparaît pas dans Customize Settings. K2 : en U1, la ligne est sous Save
  Settings (U1 Off, U2 On au départ : restes des builds de sonde).
- K3 : Off donne le compteur normal ; On donne `1/36`, multi-exposition et Save Interim Images Off.
- K4, K5 : Save Settings dans la BOX3 puis 1 vue + Complete : nouveau dossier, `2/36`.
- K6 : U3 sur Off : compteur normal, pas de rouleau (la BOX5 est elle-même en multi-exposition).
- K7 : U1, P, U1 : `2/36`. K8 : Off sans Save Settings, puis P et retour : `1/36` (BOX sur On,
  rouleau rembobiné).
- K9 : nom affiché correctement en français, en chinois simplifié (底片模式) et en allemand.
- **Phase 4 : testée sur le boîtier.** Reste : griser la ligne au lieu de la masquer (mécanisme à
  trouver).

### Décision : Off suspend, il ne rembobine plus (2026-10-28)

- Off sans Save Settings ne fait qu'effacer le bit 0 de l'enregistrement en cours : le mode
  pellicule est suspendu dans ce mode U, le rouleau est gardé ; au retour sur la BOX (toujours sur
  On), le même rouleau reprend. Save Settings rembobine toujours. Il faut un moyen de rembobiner à
  la main (proposition à faire). Build `T12-MENU2` (forme 'menu').

## Phase 6 : avance du film par le levier ADJ (statique, 2026-10-28)

- Avancer = l'émetteur 1 (`0x531a4d80`) : si l'état de multi-exposition est 2 (une vue prise), il
  publie l'événement 0xb8 (fin de séquence, comme Complete) ; sinon rien. Pas d'avance sans vue.
- Menu ADJ : `AdjModeController` (table de méthodes `0x53b394e0`, `OnEvent` `0x531a4db8`) ; les
  événements 0x35, 0x89, 0xaa (déclencheur, etc.) y terminent la séquence par l'émetteur 1 ;
  0xce à 0xd8 y font la sélection (`0x531a2a14(this, 0/1)`, `0x531a3bcc(this, 0/1)`, ...).
- `LiveViewController` : table de méthodes `0x53b2f9e8`, `OnEvent` `0x531771c0` (traite quelques
  événements puis transmet aux modèles `0x5320b61c` et `0x5320b25c`, méthode `+8`).
- Touches : `ActionModel::OnEvent` (`0x53221a1c`) reçoit un code de touche (1 à 0x40) et le
  traduit selon l'identifiant du contrôleur courant (`0x53228c4c`) : branchement sur 67
  identifiants vers une fonction de traduction par contrôleur (exemple : `0x53212c38`, touche 4 vers
  l'événement 0xaa, 0x40 vers 0x8f ; table de 64 touches de `0x53212c9c` : 1 à 3 vers 0x35, 4 vers
  0xaa, 5, 7, 0x13 vers 0x86, 0xe, 0x32, 0x39 vers 0xa2, 0x3e vers 0x34, 0x40 vers 0x8f).
  Publier un événement : `0x532288b0(modèle, événement, 0, 0)`.
- Code de la touche du levier ADJ et événement produit en visée : non trouvés statiquement. Build de
  sonde `T12-KEYS` : touche (hors 1 à 4) et événement suivant, affichés par la date incrustée
  (YY touche % 100, MM 1 + touches comptées % 12, HH:mm événement en minutes).
- Émulation : `rear_dial_probe.py` remplace `0x532288b0` par un bouchon ; la sonde du rouleau le
  laisse passer pour vérifier le crochet. 3047 cas, deux contre-épreuves détectées.

### Résultats sur le boîtier (build T12-KEYS, 2026-10-28)

- L1 à L5 (ADJ droite, gauche, enfoncé ; pavé droite ; OK) : année **06** partout, minutes 49 (heure
  cachée par l'écran du dialogue) : la dernière touche notée avant chaque photo est toujours la
  touche 6, quel que soit le geste. Mois : 11, 10, 4, 0, 2 touches notées entre deux lectures (0 pour
  une photo refaite sans toucher à rien : cohérent).
- Lecture : soit une touche 6 arrive juste avant chaque prise de vue, soit les gestes ont des codes
  1 à 4, que la sonde excluait (supposés être le déclencheur). Sonde mal conçue pour isoler un geste.
- Observé : en visée, le levier ADJ à droite / à gauche règle directement la correction
  d'exposition (+0.3 / -0.3) ; enfoncé, il ouvre le menu ADJ ; OK déplace le point de mise au
  point.
- M : Off puis P puis retour sur U1 : `8/36` retrouvé. **Suspension par Off : testée.**

### Build de sonde T12-KEYS2

- Table de quatre touches { code, nombre, premier événement après elle } à `0x55804390`, aucune
  touche exclue, remise à zéro à la fin de séquence ; la date montre la touche la plus pressée. Le
  geste testé est répété 5 fois. Vérifié en émulateur ; deux contre-épreuves détectées.

### Résultats sur le boîtier (build T12-KEYS2, 2026-10-28)

| Geste | Touche | Pressions | Événement |
|---|---|---|---|
| ADJ droite | 10 | 11 ou plus | 229 (0xe5, traité par la visée) |
| ADJ gauche | 11 | 5 | 360 à 419 |
| ADJ enfoncé | 14 | 5 | 360 à 419 |
| pavé droite | 35 | 5 | 360 à 419 |
| OK | 50 | 8 | 360 à 419 |
| aucun (référence) | 57 | 1 | 120 à 179 (0xa2 attendu) |

- La touche 57 arrive à chaque prise de vue (parasite). Visée : contrôleur `LiveViewController`,
  identifiants 0x08000000 à 0x08000002 (fabrique `0x5316f3bc`, constructeur `0x53173204`).
- Décision : la touche droite (Drive) avance le film ; puis demande de l'utilisateur : en faire une
  fonction choisissable dans Fn Button Settings. Version « touche en dur » (T13-ADV1, non vérifiée)
  mise de côté (stash).

### Fn Button Settings (statique, 2026-10-28)

- Champs de la BOX (un octet tous les deux) : `0x922` Fn Button, `0x924` ISO Button, **`0x926` Drive
  Button (touche droite)**, `0x928` Movie/Wireless Button, `0x92a` Hold Movie/Wireless Btn., `0x92c`
  Focus Settings. Getters `0x53246378` + 0xc × n, setters `0x532435f8` + 0x10 × n.
- Listes : enregistrements 70 à 75 de la table des listes (`0x53b3c6c0`) ; 70 à 74 partagent le
  vecteur de fonctions du contrôleur (`+0x1a4` début, `+0x1a8` fin), rempli à la construction
  (`0x531be67c`) depuis la table de **36 numéros de fonction** `0x53b4eb7c` (boucle `add r6,r4,#0x24`),
  filtrée par `0x531b9410` (seules ND 0x16 et 0x28 dépendent du modèle). Dessin d'une ligne :
  icône `0x53293e6c(modèle, f)`, texte `0x53292ed0(modèle, f)` (chaînes de comparaisons qui
  commencent par `cmp r1,#0`). Choix : setter du champ avec `[contrôleur + 0x1a4][ligne]`.
- Fonctions 0 à 41 ; **0 = Off** ; 42 libre. Noms : 1 Focus, 2 Set MF, 3 Set Snap, ... 23 Drive Mode,
  24 Drive, 27 Image Control, 30 4-way Controller Action, 31 Outdoor View Setting.
- Exécution : `CaptureReadySwitchFunctionModel` ; Fn, ISO et Drive passent par
  `GetEventCustomize` (`0x5329bcc8(this, out, f, ...)`, table de sauts de 42, assertion sinon) ;
  Movie/Wireless et Hold passent par `GetEventSwitchWlan` (`0x53299f08`, `cmp r6,#0x29` en
  `0x5329a0a0`, assertion sinon). Autres lecteurs des champs : texte d'aide (`0x53172280`, par la
  fonction de texte), tests des fonctions 5 et 6 (AF) : sans risque pour 42.

### Build de test T13-FN1 : Film Advance dans Fn Button Settings

- Fonction 42 « Film Advance » : table des fonctions recopiée avec 37 entrées (42 à la fin), boucle
  du constructeur des listes adaptée ; texte (21 langues ; japonais フィルム送り, 巻 et げ absents du
  firmware) et icône (celle de Drive Mode, 0x121) par les fonctions de texte et d'icône ; à
  l'exécution (`GetEventCustomize` pour Fn, ISO, Drive ; `GetEventSwitchWlan` pour Movie/Wireless et
  Hold), 42 fait avancer le film (émetteur `0x531a4d80`, seulement en mode U avec Film Roll Mode et
  une vue prise), puis le boîtier continue comme pour Off.
- Vérifié en émulateur : la boucle native du constructeur remplit la liste avec 42 à la fin pour
  les trois modèles (ND, HDF, autre) ; texte, icône, exécution sur les deux chemins ; trois
  contre-épreuves détectées ; sonde du garde-fou repassée.

### Résultats sur le boîtier (build T13-FN1, 2026-10-30)

- B3 : Film Advance en dernière ligne de la liste de Drive Button. B5 : ouvrir le menu sans vue ne
  fait pas avancer (1 reste 1).
- C4 : vue, Next shot, touche droite : séquence terminée, compteur 1 → 2, pas de mode snap.
- D2 : touche droite sans vue : rien (2 reste 2). E4 : deux vues superposées puis touche droite :
  un seul fichier, compteur 3.
- F1 : « Avance du film » en français. G1 : en P, la touche droite garde son action.
- H2, H3 : Save Settings dans la BOX3 (rembobinage, 1/36), réglage gardé après P et retour, avance
  confirmée.
- **Phase 6 (avance du film par une touche réglable) : testée sur le boîtier.**
- Demande suivante : éviter l'écran Next / Retake / Complete après chaque vue (revenir directement
  en visée) ; Complete = la touche Film Advance ; Retake = appui long sur cette touche.

### Écran Next / Retake / Complete (analyse statique, 2026-10-30)

- Ouverture : événement d'interface 0x90 publié par `CaptureReadyModel` (`0x532a85dc`) quand le test
  `0x532a848c` répond oui ; l'action `0x53226738` demande le passage au contrôleur
  `QuickViewController` (identifiant 0x0800000c) par `0x5316c9d8(this, id, id courant)`, qui ne fait
  que publier l'événement 0x193 avec la demande (certitude : lue dans le code).
- Next shot (`0x531ca804`) : lève l'octet +0x180 de l'écran puis demande le retour à la visée
  (0x08000000), et renvoie 1. Retake (`0x531ca7d8`) publie 0xb7. Complete passe par l'émetteur
  `0x531a4d80` (événement 0xb8), déjà utilisé par Film Advance.
- Hypothèse (à vérifier sur le boîtier) : si l'écran ne s'ouvre pas, la visée reste avec l'état
  de multi-exposition 2 et le cliché transparent, comme après Next shot. Inconnue : le rôle de
  l'octet +0x180, qui n'est pas levé quand l'écran est sauté.

### Build de test T13-FN2 : pas d'écran après chaque vue, sonde de l'appui long

- À l'entrée de `0x53226738` : en mode U, avec Film Roll Mode et l'état de multi-exposition 2,
  l'action renvoie 1 sans ouvrir l'écran ; sinon l'écran s'ouvre comme avant (P, Av, Tv, M, Film
  Roll Mode Off, autres cas).
- Sonde des touches (même table qu'en T12-KEYS2, à `0x55804390`) gardée jusqu'à l'extinction : elle
  n'est plus remise à zéro en fin de séquence. Date des photos : 20YY = touche la plus pressée,
  MM = 1 + son nombre de pressions (12 au plus), DD = 1 + nombre de pressions de la deuxième,
  HH:mm = code de la deuxième touche en minutes (HH × 60 + mm). But : voir quel code donne un appui
  long sur la touche droite (le code 35 est l'appui court).
- Vérifié en émulateur : écran sauté seulement dans le bon cas (120 combinaisons de mode, Film Roll
  Mode, état et pointeurs), registres et pile rendus ; table gardée en fin de séquence ; horloge des
  deux touches (égalités, plafonds) ; tout le reste de T13-FN1 et la sonde du garde-fou repassés.

### Résultats sur le boîtier (build T13-FN2, 2026-10-30)

- C2, D2 : l'écran Next / Retake / Complete n'apparaît plus en mode pellicule. G : avec Film Roll
  Mode Off, il apparaît comme avant.
- C3 : après la vue, le boîtier reste sur l'aperçu de la photo (affichage qui précède l'écran),
  pas en visée : sauter l'action d'ouverture ne ramène pas en visée. F1 : deux vues prises à la
  suite sont bien superposées (la séquence continue).
- E2 : depuis la visée (retour par le déclencheur), la touche Film Advance ne fait rien ; depuis
  l'aperçu, elle fait avancer le film. Hypothèse : sans passage par un contrôleur, la visée
  retrouvée n'est pas celle de `CaptureReadyModel` qui exécute les fonctions des touches.
- F2 : 2005.12.19 00:06, soit touche 5 (12 pressions ou plus) puis touche 6 (18 pressions). Le
  code 35 n'est pas dans la table : remise à zéro seulement à l'allumage, la table de 4 entrées se
  remplit de codes émis sans geste (5, 6, puis d'autres). Sonde non concluante pour l'appui long.
- Conclusion : il ne faut pas sauter l'ouverture mais la rediriger vers la visée (0x08000000),
  comme le fait Next shot ; et la sonde doit ignorer les codes parasites et repartir de zéro à
  chaque vue.

### Build de test T13-FN3 : la visée au lieu de l'écran, sonde corrigée

- Dans l'action d'ouverture, en `0x53226760` (`mov r1,#0xc`, suivi de `movt r1,#0x800`) : en mode U,
  avec Film Roll Mode et l'état de multi-exposition 2, r1 reçoit 0 au lieu de 0xc, donc la demande
  vise le contrôleur de la visée (0x08000000) comme Next shot ; ailleurs, l'écran comme avant. Le
  saut de T13-FN2 (`0x53226738`) n'est pas dans ce build.
- Sonde des touches : table vidée au début de chaque vue (crochet d'exposition), codes 6 et 57
  ignorés ; date = les deux touches les plus pressées depuis la dernière vue (même codage que
  T13-FN2). Test prévu avec Film Advance sur Fn et la touche Drive sur Off, pour observer l'appui
  long de la touche droite sans faire avancer le film.
- Vérifié en émulateur : redirection seulement dans le bon cas (120 combinaisons), registres et pile
  rendus ; table vidée par l'exposition, codes 6 et 57 ignorés, horloge ; T13-FN1 et T13-FN2
  reconstruits identiques octet pour octet ; sonde du garde-fou repassée.

### Résultats sur le boîtier (build T13-FN3, 2026-10-30)

- B2 : l'écran Next / Retake / Complete n'apparaît pas ; B3, B4 : on reste sur l'aperçu, sans
  retour en visée ni transparence. Demander la visée ne change rien.
- Observation de l'utilisateur : pendant l'aperçu, toucher l'écran déplace le collimateur (fonction
  de la visée). Conclusion (forte) : l'aperçu est un état du contrôleur de la visée ; la demande de
  passer à 0x08000000 vise le contrôleur courant et reste sans effet. Seul le passage par
  QuickViewController puis Next shot relance la visée avec la transparence.
- D2 : Film Advance (sur Fn) fonctionne depuis l'aperçu (compteur 1 → 2).
- E2 : 2008.02.01 00:00 : depuis la vue, une seule touche vue, code 8 (Fn), une fois. Les 5 appuis
  longs sur la touche droite réglée sur Off n'ont donné aucun code : une touche sur Off n'arrive
  pas au gestionnaire `0x53221a1c`. Appui long non mesuré.
- Décisions : Retake par une seconde fonction « Film Retake » de Fn Button Settings (l'utilisateur
  la mettra sur la touche gauche) ; pour l'écran, l'ouvrir puis déclencher Next shot
  automatiquement (analyse à faire).

### QuickViewController : démarrage et retour automatique (analyse statique, 2026-10-30)

- Table virtuelle à `0x53b41380` (posée par le destructeur `0x531ca634` : `[this] = 0x53b41378 + 8`) :
  [6] `0x531ca6b4` donne l'identifiant de l'écran (0x0800000c par défaut ; 0x0800000d, 0x0800000e,
  0x08000011 selon l'octet +0x799 d'un modèle), [7] **`0x531cbde4` = démarrage** (état +0x16c = 6,
  +0x182 = 0, préparation de l'affichage, publie 0xf1), [10] `0x531cbfc4` = événements (sélecteur sur
  le code), [13] `0x531ca7b0` = transmission au modèle, [15] `0x531ca86c` = minuterie (si la minuterie
  +0x178 expire avec l'état +0x16c ≤ 1 : +0x180 = 1 puis retour à la visée, comme Next shot).
- Deux autres chemins font comme Next shot : `0x531ca82c` (Cancel du dialogue de suppression, après
  `0x532300d4(…, 0)`) et `0x531cbf98`.
- Retake hors de l'écran : l'événement 0xb7 est traité par la table globale des actions
  (`0x53227830`) puis le modèle `0x5323a1a4`, seulement à l'état 2 ; la commande distante le publie
  aussi sans écran. Le publier depuis la visée doit donc marcher, comme 0xb8 pour Film Advance
  (certitude moyenne : à vérifier sur le boîtier).
- Plan T13-FN4 : (1) à l'entrée du démarrage `0x531cbde4`, en mode pellicule (U, Film Roll Mode,
  état 2), exécuter le démarrage natif puis appeler Next shot (`0x531ca804`) sur l'écran ; (2) fonction
  43 « Film Retake » dans Fn Button Settings : publie 0xb7 si une vue a été prise.

### Build de test T13-FN4 : l'écran se referme seul, Retake dans Fn Button Settings

- À l'entrée du démarrage de QuickViewController (`0x531cbde4`) : en mode U, avec Film Roll Mode et
  l'état de multi-exposition 2, le démarrage natif est appelé (pile d'entrée, ip = sp), puis Next shot
  (`0x531ca804`, r0 = l'écran) ; ailleurs, le démarrage seul. Ni la sonde des touches ni les
  crochets de T13-FN2 et T13-FN3 ne sont dans ce build.
- Fonction 43 « Retake » : table des fonctions à 38 entrées (42 puis 43), texte du boîtier 0x2b5
  (« Retake shot », « Reprendre photo » en français, vérifié dans les tables de textes), icône 0x121 ;
  pressée (Fn, ISO, Drive, Movie/Wireless, Hold) : publie l'événement 0xb7
  (`0x532288b0(0x5320aefc(0x5320ad88()), 0xb7, 0, 0)`, comme le bouton de l'écran) en mode U avec
  Film Roll Mode et l'état 2, puis le boîtier continue comme pour Off.
- Vérifié en émulateur : démarrage puis Next shot seulement dans le bon cas (120 combinaisons),
  arguments, pile et retour ; Retake publié seulement dans le bon cas (mode, Film Roll Mode, état
  0 ou 2) sur les deux chemins ; liste (38 fonctions pour les trois modèles), texte et icône ;
  T13-FN1 et T13-FN3 reconstruits identiques octet pour octet ; sondes de T13-FN1 à T13-FN3 et du
  garde-fou repassées.
- Note d'émulation : Unicorn enchaîne les blocs déjà exécutés, un saut vers un bloc déjà atteint
  n'est plus arrêté à l'adresse de fin ; les cas qui s'arrêtent en `fn + 4` passent donc en premier.

### Résultats sur le boîtier (build T13-FN4, 2026-10-30)

- A3 : « Reprendre photo » en dernière ligne de Fn Button Settings.
- B2 à B4, C2, E2 : **l'écran Next / Retake / Complete n'apparaît plus du tout** (pas même un
  éclair), retour direct en visée avec les vues précédentes en transparence. F : Film Advance fait
  avancer (1 → 2). I2 : avec Film Roll Mode Off, l'écran apparaît et reste, comme avant.
  **Suppression de l'écran : validée sur le boîtier.**
- D2 : Retake sur la touche gauche **sans effet** (la fenêtre reste, puis lampe + fenêtre + livre).
  Deux hypothèses : la touche gauche ne passe pas par `GetEventCustomize` ni `GetEventSwitchWlan`
  (Film Advance n'a été testé que sur Fn et Drive), ou l'événement 0xb7 n'est pas traité hors de
  QuickViewController. Test discriminant sans nouveau build : échanger les deux fonctions entre les
  touches gauche et droite.
- Test d'échange (même build) : Reprendre photo sur la touche droite, Film Advance sur la gauche.
  X5 : Retake toujours sans effet ; X6 : la touche gauche fait avancer (2 → 3). G2 : la photo finale
  superpose lampe, fenêtre et livre. Conclusion (forte) : la touche gauche passe bien par nos
  crochets ; c'est l'événement 0xb7 publié en visée qui n'aboutit pas.

### Build de test T13-FN5 : Retake par l'action du boîtier

- La fonction 43 appelle directement l'action de l'événement 0xb7, `0x532270d4` (modèle de prise de
  vue par `0x5320b19c`, puis son Retake `0x5323a1a4`, qui vérifie lui-même l'état 2), au lieu de
  publier l'événement. C'est la jumelle de l'action Complete `0x532270f4`. Le reste est T13-FN4.
- Vérifié en émulateur : l'action appelée seulement dans le bon cas, sur les deux chemins ; T13-FN4
  reconstruit identique octet pour octet ; sondes de T13-FN1, T13-FN4 et du garde-fou repassées.

### Résultats sur le boîtier (build T13-FN5, 2026-10-31)

- D2 : Retake par l'action `0x532270d4` toujours sans effet (D3 compteur 1 ; E2 lampe, fenêtre,
  livre ; F2 avance 1 → 2 ; G2 les trois vues sur la photo).
- `QuickViewController` à l'arrêt (table [8] `0x531cab24`) : si Next shot n'a pas été choisi
  (+0x180 = 0), il appelle `0x532a838c` sur le modèle `0x5320b61c` ; avec Next shot, rien.
- Hypothèse (non établie) : le Retake natif n'annule que la vue en attente de décision ; une fois
  Next shot passé (automatiquement dans T13-FN4 et T13-FN5), la vue est acceptée et Retake n'a plus
  rien à annuler, ou bien le Retake du modèle refuse l'état. À trancher par une sonde : appels du
  Retake du modèle `0x5323a1a4`, résultat de son test d'état (`0x535493ac`), appels de la machine à
  états `0x5346a8d8`.
- Observation de l'utilisateur (T13-FN5) : après un passage par le menu (pour vérifier la touche
  gauche) puis retour, l'affichage de prise de vue (collimateur, informations) avait disparu, mais
  une vue restait possible en superposition et la vue précédente restait en transparence (pas
  d'avance). Natif : ouvrir le menu pendant une multi-exposition fait Complete (phase 2.6). À
  comprendre (sortie de QuickViewController sans passage par l'arrêt normal ?).

### Build de test T13-RT1 : où s'arrête le Retake

- T13-FN5, plus une sonde (octets à `0x55804390`, nuls au démarrage) : + 0 appels du Retake du
  modèle (`0x5323a1a4`), + 1 valeur de son test d'état + 1 (`0x5323a1d0`, `cmp r0,#2`), + 2 appels du
  Retake de la machine à états (`0x5346a8d8`), + 3 sa phase (+ 4 de son objet) + 1, + 4 fins de
  séquence (`0x5346a910`), + 5 appuis sur la fonction 43, + 6 appels de l'action Retake par notre code.
- Date des photos : 20YY = + 0 ; MM = 1 + (+ 1) ; DD = 1 + (+ 2) ; HH = + 3 ; mm = 10 × (+ 6) + (+ 5).
- Vérifié en émulateur (chaque crochet, registres et drapeaux rendus, horloge) ; T13-FN5 reconstruit
  identique ; sondes repassées.

### Résultats sur le boîtier (build T13-RT1, 2026-10-31)

Lecture (attention : MM = valeur du test + 2, HH = phase + 1) :

| Photo | Date | Notre code (+6 / +5) | Retake du modèle | Test d'état | Retake de la machine | Phase |
|---|---|---|---|---|---|---|
| B6 (mode pellicule, 1 appui gauche) | 2004.04.05 03:44 | 4 appels / 4 appuis | 4 | 2 (accepté) | 4 | 2 |
| C4 (natif, Retake sur l'écran) | 2005.04.06 02:44 | inchangé | 5 (+1) | 2 | 5 (+1) | 1 |

- **Un appui sur la touche gauche appelle `GetEventCustomize` 4 fois** (4 « appuis » comptés, 4
  Retake). Film Advance est donc aussi appelé 4 fois par appui ; sans conséquence pour l'avance (le
  modèle refuse la fin dès que l'état n'est plus 2), mais à filtrer pour Retake.
- Notre Retake va jusqu'au bout de la chaîne : modèle (état 2 accepté), commande, machine à états.
  Pourtant la vue n'est pas retirée (B : compteur 2 → 3, comme une avance normale).
- Différence avec le natif : la phase. Natif (C) : phase 1 (première vue en attente), Retake → état
  0, la vue est bien retirée (C4 : le livre seul). Mode pellicule (B) : phase 2, Retake → état 2.
- Conclusion (probable) : une vue validée par Next shot (automatique depuis T13-FN4) ne peut plus
  être retirée ; le Retake natif ne retire que la vue en attente de décision.
- `0x532a838c` (appelé à l'arrêt de l'écran sans Next shot) : remise en état de CaptureReadyModel
  (publie 0x66 et 0x15a), pas un retrait de vue.

### Build de test T13-FN6 : Retake annule toute la vue en cours

- Décision (2026-10-31) : la fonction 43 (texte du boîtier « Reprendre photo ») annule la vue en
  cours entière (toutes ses expositions), sans avancer le film.
- Fonction 43 : en mode U, Film Roll Mode, état 2, si le drapeau `0x55804398` est baissé : le lever
  et appeler l'action Retake `0x532270d4` ; drapeau levé : rien (les 4 appels par appui n'en font
  qu'un). Machine à états, entrée de `0x5346a8d8` : drapeau levé, phase (+ 4) forcée à 1 et drapeau
  baissé ; la machine finit alors à l'état 0, comme le Retake natif de la première vue (vue vide).
  Le drapeau tombe aussi à chaque exposition (préfixe du crochet d'exposition).
- Vérifié en émulateur (machine, déduplication, effacement à l'exposition ; un défaut trouvé et
  corrigé avant envoi : l'événement 0xb7 était aussi publié) ; T13-FN4, T13-FN5, T13-RT1 reconstruits
  identiques ; sondes repassées.
- Inconnues : la transparence en visée s'efface-t-elle ; le compteur et le dossier restent-ils justes.

### Résultats sur le boîtier (build T13-FN6, 2026-10-31, partiels)

- C2 : après l'annulation, la visée garde la lampe et la fenêtre en transparence ; C3 compteur 3
  (inchangé). D2 : après la vue suivante, lampe, fenêtre et livre en transparence. E2 : avance (3 → 4).
- G4 : vue, annulation, puis Film Advance : **aucun effet** ; l'annulation a bien remis la machine
  hors de l'état 2 (sinon l'avance aurait eu lieu).
- Conclusion provisoire : l'annulation agit sur la machine à états, mais pas sur l'image de
  transparence en visée. À établir : le contenu de la photo de E (lampe et fenêtre comprises ou non).
- **Bogue majeur signalé (2026-10-31)** : en mode pellicule, après Menu puis retour, l'affichage de
  prise de vue a disparu (plus de collimateur ni d'informations), alors qu'une vue reste possible.
  Déjà vu en T13-FN5. Cause inconnue ; à cerner (mode P, mode pellicule sans vue, avec vue).

### Test guidé T13-FN6 (2026-10-31, réponses cliquées, U3)

| Étape | Geste | Résultat |
|---|---|---|
| 1 | lampe, fenêtre, touche gauche | lampe et fenêtre toujours en transparence |
| 2 | livre, touche droite | compteur + 1 |
| 3 | lecture, dernière photo | **lampe, fenêtre et livre** : l'annulation ne retire rien de l'image |
| 4 | Menu, Menu, sans vue en cours | affichage normal |
| 5 | lampe, Menu, Menu | **affichage disparu**, plus de transparence |
| 6 | | compteur non affiché |
| 7 | lecture | la lampe : le menu a fait Complete (natif) |
| 8 | mi-course | toujours disparu |
| 9 | une vue | toujours disparu, la vue est en transparence |
| 10 | touche droite | toujours disparu |
| 11 | molette P puis U3 | toujours disparu |
| 12 | extinction, rallumage | tout revient |
| 13 | Film Roll Mode Off, vue, écran natif, Photo suivante, Menu, Menu | **affichage normal** |

- L'image de la superposition est construite au fil des vues : une vue validée y reste. Retake vue par
  vue ou annulation de la vue en cours : impossibles sans garder la décision sur l'écran natif.
- Le bogue du menu vient de notre fermeture automatique (étape 13 : rien en natif). Hypothèse : le
  chemin du menu (Complete par le menu) redémarre QuickViewController alors que l'état vaut encore 2,
  et notre Next shot automatique demande la visée au milieu du passage au menu. Seul ouvreur trouvé
  par recherche des identifiants 0x0800000c à 0x08000011 : l'action `0x53226738` (les autres
  occurrences sont la fabrique `0x5316f3bc`, le gestionnaire de touches et QuickViewController).

### Build de test T13-FN7 : correction du bogue du menu, sans Retake

- Décision (2026-10-31) : pas de Retake en mode pellicule ; la fonction 43 est retirée.
- Fermeture automatique seulement après un déclenchement : l'action d'ouverture `0x53226738` (événement
  0x90) lève un drapeau (`0x55804399`) ; le démarrage `0x531cbde4` le consomme (toujours baissé) et
  n'appelle Next shot que s'il était levé, en plus des conditions de T13-FN4. Le drapeau tombe aussi à
  chaque exposition. Si le chemin du menu passe lui aussi par `0x53226738`, la correction ne suffira
  pas : le test le dira.
- Protection : une fonction supérieure à 42 (43 enregistrée par T13-FN4 à T13-FN6) se lit comme Off
  (texte, icône, exécution sur les deux chemins).
- Vérifié en émulateur : 240 cas de démarrage (avec et sans drapeau), drapeau levé par l'ouverture et
  baissé par l'exposition, protection 43 et 200 ; T13-FN1, T13-FN4, T13-FN6 reconstruits identiques ;
  sondes repassées.

### Résultats sur le boîtier (build T13-FN7, 2026-10-31, test guidé, U3)

- Vue : pas d'écran, visée et transparence. Vue puis Menu, Menu : **affichage normal** (bogue
  corrigé), compteur + 1 (le menu fait Complete, natif). Deux vues : pas d'écran, transparence.
  Film Advance : + 1. Touche gauche (43 enregistrée) : rien, pas de plantage ; sa ligne de Fn Button
  Settings affiche Off sans plantage.
- **Phase 6 (avance par une touche, sans écran après chaque vue) : validée sur le boîtier.**
- Conclusion : le chemin du menu redémarrait QuickViewController sans passer par l'action
  d'ouverture `0x53226738` ; le drapeau suffit.

### Décisions du 2026-10-31 (suite de la phase 6)

- Dossier : `NNN` + code Image Control (3) + longueur (2), par exemple `112NEG36` ; codes STD, VIV,
  MON, SMO, HMO, HCB, POS, BLB, RET, HDR, CRP, NEG ; films de GR Mod : code fixé par film, saisi
  dans l'application à l'ajout du film.
- Pas de verrou : changer l'Image Control ou le format clôt le rouleau. JPEG non imposé.
- Ligne « Rembobiner » sous Save Settings, avec confirmation Oui / Non.
- Carte changée ou dossier supprimé : rouleau perdu, compteur à 1 dans un nouveau dossier.
- Maintenabilité avec GR Mod : fonction intégrée comme les autres (application, build livrable sans
  sondes).
- Priorités : nom du dossier, puis extinction ou changement de mode pendant une vue, puis fin de
  rouleau.

### Nom du dossier du rouleau (analyse statique, 2026-10-31)

- Le réglage d'origine Folder Name (`+0x936`, 5 octets) et son type (`+0x934`) sont copiés dans les
  huit enregistrements (réglage global), puis transmis aux valeurs de prise de vue en direct :
  `0x5326caa0` → `0x5354d138(live, nom)` (élément 0xfd de `0x5354b564`) ; `0x53258604` →
  `0x5354d104(live, type)` (si `0x532585a4()`). `live = *0x53525d5c()`. Certitude : lu dans le code.
- Le chemin du fichier est formé sur le gabarit `" :\DCIM\        \        .   "` (`0x53d26c68`,
  utilisé par `0x536bd410` et `0x5383d430`) ; la recherche des dossiers existants utilise `"%03d*"`
  (`0x5359efc0`). Le nom de 5 caractères d'un nouveau dossier vient donc des valeurs en direct.
- T10-FILMPROBE5 a montré que nom, type et drapeau posés à la fin du modèle (`0x5323a080`, tâche de
  l'interface) s'appliquent au dossier créé pour l'image qui suit.
- Image Control actif : octet `+0x1c2` (11 Standard à 22 Negative Film ; les films de GR Mod ont
  leurs propres valeurs).
- Proposition : poser le nom du rouleau (code + longueur) et le type « nom libre » **seulement dans
  les valeurs en direct** à la fin du modèle en mode pellicule et au rappel d'un mode U pellicule ;
  remettre le nom et le type enregistrés au rappel d'un autre mode et quand Film Roll Mode passe à
  Off. Le réglage enregistré de l'utilisateur n'est jamais modifié.

### Nom des fichiers (analyse statique en cours, 2026-10-31)

- Décision : fichiers du mode pellicule `NEG_6857.JPG` (code du film + `_` + numérotation continue du
  boîtier).
- Réglage d'origine File Name : 2 octets à `+0x93d` (copiés dans les huit enregistrements par
  `0x5326cacc`), transmis aux valeurs en direct par `0x5326cb1c` → `0x5354d168(live, nom)`
  (élément 0xfe). Le nom de fichier natif `R0016855` = préfixe de 2 caractères + 6 chiffres : ce
  réglage seul ne permet pas 4 caractères.
- Format `"%s%04d.%s"` (`0x53d26c14`) utilisé par `0x535b87f0` (préfixe de 4 caractères pris dans une
  structure de fichier, numéro sur 4 chiffres) : semble servir à la lecture des fichiers existants ;
  le point de fabrication du nom d'un nouveau fichier reste à trouver.

### Build de test T14-DIR1 : nom du dossier du rouleau

- T13-FN7, plus : à chaque avance en mode pellicule (fin du modèle, rouleau entamé, état 2), avant
  l'enregistrement de l'image, le nom `code + longueur` (`NEG36`, 5 caractères et un zéro à
  `0x558043b0`) et le type 1 (nom libre) sont donnés **aux seules valeurs en direct**
  (`0x5354d138`, `0x5354d104` sur `*0x53525d5c()`). Code : octet `+0x1c2` (11 à 22 → STD ... NEG ;
  autre valeur → FLM en attendant le code saisi dans l'application). Longueur : celle du compteur.
- Au rappel d'un mode libre ou d'un mode U sans Film Roll Mode, et quand Film Roll Mode passe à Off :
  le nom (`+0x936`) et le type (`+0x934`) enregistrés sont redonnés aux valeurs en direct. Le réglage
  Folder Name enregistré n'est jamais modifié.
- Vérifié en émulateur : nom et type donnés à chaque avance (180 cas, codes connus et inconnus,
  ratios), rien sinon ; remise au rappel (15 cas) et non au rappel d'un U pellicule (13 cas) ; remise
  par Off ; T13-FN7 et T13-FN1 reconstruits identiques ; sonde du garde-fou adaptée (substitution des
  deux setters en direct) et repassée.
- Inconnue : la création du dossier lit-elle bien les valeurs en direct (et non l'enregistrement) ?
  T10-FILMPROBE5 passait par les setters complets.

### Résultats sur le boîtier (build T14-DIR1, 2026-10-31, test guidé)

- U3 (Negative Film, 3:2), Save Settings : 1/36 ; deux vues avancées : 3/36 ; P une photo ; U3 une vue
  avancée : 4 puis 5. Carte : **dossier `137NEG36`** avec les 4 vues du rouleau ; la photo de P dans
  un dossier au nom habituel (`NNNRICOH`). **Nom du dossier du rouleau : validé sur le boîtier**
  (les valeurs en direct suffisent ; le réglage enregistré est intact).
- Anomalie : en arrivant sur P depuis U3 (après vue et avance), l'affichage de visée manque
  **parfois** jusqu'à la photo suivante (reproduit 1 fois sur 3 environ). P → Av → P (trois fois,
  notre remise du nom passe aussi par là) : jamais. Cause non établie : à comparer avec T13-FN7
  (même enchaînement), et à tester avec un délai entre l'avance et la molette.

### Démarrage de QuickViewController et retour automatique (analyse statique, 2026-10-31)

- Démarrage `0x531cbde4` : état `+0x16c` = 6, puis `0x531cb7bc(this, mode)` avec mode = identifiant
  du contrôleur − 0x0800000c (`0x531cb028`, `0x5316d8d4`) ; l'écran ouvert par l'action
  `0x53226738` est 0x0800000c, donc mode 0. Si l'état final ≤ 1 : `0x531caa7c`.
- `0x531caa7c` = retour automatique natif (vue simple) : durée de Rec Review (`+0x900` de
  l'enregistrement par `0x532462d0`) ; 0 → aussitôt `+0x180 = 1` et visée (`0x5316c9d8(this,
  0x08000000, 0x10000000)`, exactement comme Next shot) ; −1 → rien (maintien) ; sinon minuterie
  `0x5322b468` rangée en `+0x178`, traitée par `0x531ca86c` (même retour). `0x531cbe78` (publie 0xf1)
  y mène aussi.
- Conséquence : notre fermeture (Next shot juste après le démarrage) a la même forme que le retour
  immédiat natif « Rec Review Off ». La course supposée n'est donc pas démontrée par le code ; la
  différence tient à l'état de multi-exposition (écran de décision affiché) au moment du retour.
- Piste retenue : appuyer sur Next shot au premier événement reçu par l'écran après son démarrage
  (gestionnaire `0x531cbfc4`, entrée 10 de la table), c'est-à-dire quand l'écran est actif, comme un
  appui réel.

### Résultats et build de test T14-DIR2 (2026-10-31)

- Précision de l'utilisateur sur T14-DIR1 : après P puis retour en U3, une vue fait **disparaître
  l'affichage de visée** (la vue est en transparence) ; Film Advance valide la vue mais l'affichage
  ne revient pas, ni en P, jusqu'à la photo suivante. Même famille que le bogue du menu.
- T14-DIR2 : le démarrage de l'écran ne fait plus que noter l'écran (son adresse en `0x5580439c`,
  0 sinon ; mêmes conditions que T13-FN7, drapeau d'ouverture compris) ; au premier événement reçu
  par cet écran (gestionnaire `0x531cbfc4`), l'événement est traité normalement, puis Next shot.
- Vérifié en émulateur : 120 cas de démarrage, gestionnaire inchangé pour un autre écran, appel du
  gestionnaire puis de Next shot pour l'écran noté ; T14-DIR1 reconstruit identique ; sondes
  repassées.
- Résultat T14-DIR2 : vue sans écran, visée directe ; mais en enchaînant vue et Film Advance, l'affichage
  est perdu à la 3e ou 4e fois. Le report de Next shot ne suffit pas.

### Build de test T14-DIR3 : un seul Complete par vue

- Hypothèse : un appui appelle `GetEventCustomize` 4 fois (T13-RT1), donc Film Advance publiait 4 fois
  l'événement 0xb8 (l'émetteur `0x531a4d80` ne teste que l'état, qui change plus tard) ; le modèle
  refuse les suivants, mais la visée reçoit quatre fins de séquence.
- T14-DIR3 = T14-DIR2 et un drapeau (`0x5580439a`) : levé au premier envoi de Complete en mode
  pellicule, il bloque les suivants jusqu'à l'exposition suivante (préfixe du crochet d'exposition).
- Vérifié en émulateur : 4 appels, 1 seul envoi, sur les deux chemins ; rien hors mode pellicule ;
  drapeau baissé par l'exposition ; T14-DIR2 et T13-FN1 reconstruits identiques ; sondes repassées.

### Comparaisons sur le boîtier (2026-10-31)

- T14-DIR3 : affichage perdu à la 3e vue (vue, avance, répétés).
- A (T14-DIR3, Film Roll Mode Off, écran natif, Complete × 8) : jamais perdu.
- B (T13-FN7, vue puis avance × 8) : **toujours à la 3e vue** (après la 2e avance). Le bogue existait
  donc dès la fermeture automatique (T13-FN4 et suivants) ; il ne vient ni du nom de dossier ni des
  quatre Complete. Systématique : probablement un déséquilibre interne cumulé à chaque fermeture
  automatique.
- C (écran natif) : un appui à mi-course sur le déclencheur ferme l'écran et revient en visée avec la
  transparence (comme Photo suivante ; code `0x531cbf5c` → `0x531cbf98`, identique à Next shot).

### Build de diagnostic T14-DG1 : les événements reçus par l'écran

- T14-DIR3, plus un journal (`0x558043a0`) des événements reçus par QuickViewController
  (gestionnaire `0x531cbfc4`, code = demi-mot pointé par r1) : effacé au démarrage, figé à l'arrêt
  (`0x531cab24`, entrée 8 de la table) ; premier et deuxième codes, nombre.
- Date des photos : HH:mm = premier code (HH × 60 + mm) ; 20YY = deuxième code % 100, DD = 1 +
  centaines ; MM = 1 + nombre (au plus 11).
- But : comparer la fermeture native (appui de l'utilisateur) et la nôtre (premier événement), et
  le 3e cycle où l'affichage se perd.

### Résultats T14-DG1 (2026-10-31)

| Cycle | Date | Lecture |
|---|---|---|
| 1, 2, 3 (mode pellicule, vue puis avance ; perte au 3e) | 2068.03.03 06:39 | 2 événements : 0x18F puis 0x10C (identiques aux trois cycles) |
| Référence native (Film Roll Mode Off, attente 2 s, Complete) | 2000.01.01 00:00 | journal vide à l'encodage (probablement effacé par un nouveau démarrage de l'écran après Complete) |

- Le gestionnaire de l'écran ne traite ni 0x18F ni 0x10C en propre (cas par défaut `0x531cb3cc`).
- Il traite **0xE7 → `0x531cbf5c`** ; supposé (à tort, voir T14-DG2) être l'appui à mi-course. Natif : le retour passe par la file des événements, après ceux du démarrage.

### Build de test T14-DG2 : un appui à mi-course publié

- T14-DIR3 sans Next shot appelé ; au démarrage de l'écran en mode pellicule (après une vue, même
  drapeau d'ouverture), le démarrage natif est appelé puis l'événement 0xE7 est publié
  (`0x532288b0(0x5320aefc(0x5320ad88()), 0xe7, 0, 0)`) ; l'écran le reçoit dans sa file. Journal de
  T14-DG1 conservé.
- Vérifié en émulateur : démarrage seul hors du bon cas (117 cas), démarrage puis publication de 0xE7
  dans le bon cas ; journal, horloge ; sondes repassées ; T14-DG1 reconstruit identique.

### Résultat T14-DG2 et build T14-DG3 (2026-10-31)

- T14-DG2 sur le boîtier : après la vue, **le dialogue de suppression (Cancel / Delete)** s'affiche en
  bas à droite, puis la photo en transparence. 0xE7 n'est donc pas l'appui à mi-course mais la touche
  de suppression (`0x531cbf5c` → `0x531cb7bc(this, 4)`). Test arrêté, rien supprimé.
- **0xB6 = « Photo suivante » de la commande à distance** (`0x5328eca8` publie 0xB6, 0xB7 Retake,
  0xB8 Complete ; aucune action globale pour 0xB6, `0x53228520`). Sur l'écran, 0xB6 et 0xB7 mènent à
  `0x531cc124` : `+0x180 = 1` et retour en visée. C'est un chemin officiel.
- T14-DG3 : comme T14-DG2, avec 0xB6. Vérifié en émulateur ; T14-DG2 reconstruit identique ; sondes
  repassées.

### Résultats T14-DG3, tests X / Y et build T14-DIR4 (2026-10-31)

- T14-DG3 (0xB6 publié) : visée directe, mais affichage perdu au 3e cycle, comme avant.
- T13-FN1 (écran gardé) : X (vue, Complete sur l'écran, × 4) et Y (vue, Photo suivante, Film Advance,
  × 4) : **jamais perdu**. Ni la sauvegarde du rouleau ni Film Advance depuis la visée ne sont en
  cause ; seule la fermeture rapide de l'écran (quel que soit le chemin) l'est. Hypothèse : l'écran
  doit finir son affichage (aperçu) avant d'être refermé.
- Rec Review, en millisecondes (`0x5332cdb8` : 0, 500, 1000, 2000, 3000, −1 maintien), réglage
  `+0x900` par `0x53243478`.
- T14-DIR4 = T14-DIR3 sans Next shot : après le démarrage de l'écran en mode pellicule (mêmes
  conditions), la minuterie d'aperçu de l'écran est lancée à 500 ms si aucune ne tourne
  (`0x5322b468(0x5320b01c(0x5320ad88()), 500, this + 0x158)`, rangée en `+0x178`) ; à l'échéance,
  `0x531ca86c` revient en visée si l'état `+0x16c` ≤ 1 (sinon l'écran reste : mi-course possible).
- Vérifié en émulateur (240 cas, minuterie déjà lancée ou non) ; T14-DG3 reconstruit identique.
- T14-DIR4 sur le boîtier : l'écran reste (la minuterie tourne, mais son gestionnaire ignore l'écran
  de multi-exposition, état `+0x16c` > 1).

### Build de test T14-DIR5 : Next shot à l'échéance de notre minuterie

- T14-DIR4, plus : l'écran est noté (`0x5580439c`) quand notre minuterie est lancée ; le gestionnaire
  de minuterie (`0x531ca86c`, première instruction `ldr r2,[r0,#0x178]`) appelle Next shot quand
  c'est notre minuterie sur l'écran noté (identifiant en r1 = `+0x178`), après avoir effacé la note
  et `+0x178` ; sinon il continue tel quel. Effet attendu : écran visible environ 0,5 s, puis Photo
  suivante, comme l'appui de l'utilisateur au test Y.
- Vérifié en émulateur (démarrages, note, gestionnaire : trois cas natifs, un cas Next shot) ;
  T14-DIR4 reconstruit identique ; sondes repassées.
- T14-DIR5 sur le boîtier : l'écran s'affiche et reste. Notre Next shot à l'échéance n'a pas lieu :
  soit une minuterie native tournait déjà (`+0x178` non nul, notre minuterie n'est alors pas lancée),
  soit la minuterie n'arrive pas au gestionnaire `0x531ca86c`. Non établi.

### Build de test T14-DIR6 : l'aperçu d'une photo simple (demande de l'utilisateur)

- Demande : garder l'écran avec la photo, sans Next shot / Retake / Complete ; mi-course pour revenir
  en visée et superposer ; touche droite pour finaliser.
- Démarrage de l'écran : `bl 0x531cb028` donne la présentation (identifiant − 0x0800000c), puis
  `mov r1,r0` (`0x531cbe4c`) et `0x531cb7bc(this, présentation)` qui pose l'état `+0x16c` ; un état
  ≤ 1 suit Rec Review (`0x531caa7c`) comme après une photo simple. En mode pellicule (après une vue,
  drapeau d'ouverture), la présentation 0 (aperçu simple) est imposée ; plus aucun Next shot de notre
  part.
- Vérifié en émulateur (120 cas, registres, pile) ; T14-DIR5 reconstruit identique ; sondes repassées.
- T14-DIR6 sur le boîtier : boutons toujours présents (la multi-exposition utilise déjà la
  présentation 0 ; Rec Review de l'utilisateur : Hold).

### Build de test T14-DIR7 : pas de boutons

- Démarrage de l'écran : `bl 0x53233930` (modèle, octet +6 : multi-exposition en cours), `cmp r0,r5`,
  `movne r1,#3` / `moveq r1,r5` (`0x531cbe2c`), puis `0x5316d354(this, jeu, [this + 0x15c])` : jeu de
  boutons 3 (Next shot / Retake / Complete) ou 0 (aucun, comme après une photo simple). En mode
  pellicule (après une vue, drapeau d'ouverture), le jeu 0 est imposé.
- Vérifié en émulateur (240 cas, avec et sans multi-exposition, registres et pile) ; T14-DIR6
  reconstruit identique ; sondes repassées.
- T14-DIR7 sur le boîtier : boutons toujours présents. Le jeu passé à `0x5316d354` n'est pas (ou pas
  seulement) ce qui affiche Next shot / Retake / Complete ; l'affichage des boutons reste à localiser
  (pistes : `0x531cb7bc` et ses appels `0x531cb254`, `0x531cb6d4`, `0x531cb16c`).

### Les boutons de l'écran (analyse statique, 2026-10-31)

- Appui sur un bouton (`0x531cb4e4`) : seulement dans les états `+0x16c` 4 et 5 ; table
  `0x53b412a4 + état × 0x20` (compte et textes, puis paires de pointeurs de fonctions membres) :
  état 4 = Cancel / Delete (`0x53b41324`), état 5 = Next shot / Retake / Complete (`0x53b41344`).
- L'état vient de l'identifiant de l'écran (`+0x124`, `0x5316d8d4`) − 0x0800000c (`0x531cb028`),
  posé au démarrage par `0x531cb7bc`. L'identifiant est choisi par l'écran lui-même (entrée 6 de sa
  table, `0x531ca6b4`) selon l'octet `+0x799` de `0x532372e8()` : 3 → 0x08000011 (multi-exposition,
  état 5), 4 → 0x0800000d, 5 → 0x0800000c ou 0x0800000e, sinon 0x0800000c (photo simple, état 0).
- Explique les échecs de T14-DIR6 et DIR7 (agir sur la présentation ou le jeu n'enlève pas l'état 5).

### Build de test T14-DIR8 : l'identité d'une photo simple

- En mode pellicule (U, Film Roll Mode, état de multi-exposition 2), l'octet `+0x799` lu par
  `0x531ca6b4` (`0x531ca6e8`) vaut 0 au lieu de 3 : l'écran se déclare 0x0800000c (aperçu d'une photo
  simple, sans boutons, Rec Review). Plus aucun autre crochet sur l'écran.
- Vérifié en émulateur (240 cas, valeurs 0, 3, 4, 5) ; T14-DIR7 reconstruit identique ; sondes
  repassées. Inconnue principale : la multi-exposition continue-t-elle après cet aperçu.

### Résultats T14-DIR8 (2026-11-01)

- Après une vue : **visée sans indications** (ni collimateur, ni cadre, ni informations) avec la vue
  en transparence ; mi-course : mise au point, rien d'autre ; nouvelle vue puis Film Advance : les
  indications reviennent ; la photo superpose bien les 2 vues.
- Séquence détaillée de l'utilisateur : vue → indications perdues ; vue → retrouvées ; vue → gardées ;
  avance (+1) ; quatre vues → gardées ; vue → perdues. Impression : dépend de la vitesse à laquelle on
  déclenche la vue suivante.
- Lecture : l'état « visée sans indications » est l'aperçu (Rec Review Hold) superposé à la visée ;
  il bascule selon que l'aperçu est encore ouvert ou non au déclenchement suivant. Le bogue « affichage
  perdu » des builds T13-FN4 à T14-DG3 est très probablement ce même état, resté ouvert.
- Précision : le réglage de l'utilisateur « Affichage immédiat » (Instant Review, notre « Rec
  Review ») était sur **Off** pendant le test T14-DIR8. Avec **1 s** puis **0,5 s** (6 cycles chacun) :
  les indications reviennent **à chaque fois**, avec la transparence et sans boutons.
- **Cause établie** : en multi-exposition, un aperçu fermé instantanément (Off, ou nos fermetures
  immédiates T13-FN4 à T14-DG3) fait perdre les indications de la visée par moments ; un aperçu laissé
  affiché un court instant ne pose aucun problème (comme le test Y).

### Build de test T14-DIR9

- T14-DIR8, et dans le retour de l'aperçu (`0x531caa7c`, `subs r5,r0,#0` en `0x531caaa4`) : en mode
  pellicule, Instant Review Off (0) ou Garder (−1) valent 500 ms (décision de l'utilisateur) ; les
  autres durées et les autres modes sont inchangés.
- Vérifié en émulateur (300 cas, drapeau Z rendu) ; T14-DIR8 reconstruit identique ; sondes repassées.

### Résultats sur le boîtier (build T14-DIR9, 2026-11-01)

- Affichage immédiat sur Off puis sur Garder, 6 cycles chacun (vue, vue, avance) : aperçu d'environ
  0,5 s puis visée complète avec la transparence, **à chaque fois** ; compteur + 1 à chaque avance.
- P (photo, menu) puis retour en U3 : normal.
- **Prise de vue sans écran Next / Retake / Complete : validée sur le boîtier (T14-DIR9).** Le build
  garde le nom de dossier (T14-DIR1) et un seul Complete par vue (T14-DIR3).

### Build de test T14-DIR10 (demande de l'utilisateur)

- Seul Affichage immédiat **Off** est remplacé en mode pellicule, par **100 ms** ; Garder reste
  Garder ; les autres durées et les autres modes sont inchangés.
- Vérifié en émulateur (300 cas) ; T14-DIR9 reconstruit identique ; sondes repassées.
- Résultats sur le boîtier (T14-DIR10, 2026-11-01) : Off → 100 ms, 6 cycles, visée complète avec
  transparence à chaque fois ; Garder : la photo reste affichée jusqu'à une action (comportement
  d'origine). **Réglage retenu : seul Off est remplacé, par 100 ms.**

### Build de test T14-DIR11 (demande de l'utilisateur)

- Comme T14-DIR10, avec Off remplacé par **25 ms** en mode pellicule (quasiment Off). Garder reste
  Garder. Vérifié en émulateur ; T14-DIR10 reconstruit identique ; sondes repassées.
- Résultat sur le boîtier (T14-DIR11, 2026-11-01) : Off → 25 ms, 8 cycles rapides, visée complète
  avec transparence à chaque fois. **Réglage retenu : Off vaut 25 ms en mode pellicule.** Lecture : la
  perte d'affichage vient du retour immédiat (durée 0, sans minuterie) ; passer par la minuterie,
  même très courte, suffit.

### Build de test T14-DIR12 (demande de l'utilisateur)

- Comme T14-DIR11, avec Off remplacé par **10 ms**. Vérifié en émulateur ; T14-DIR11 reconstruit
  identique ; sondes repassées.
- Résultat sur le boîtier (T14-DIR12, 2026-11-01) : Off → 10 ms, 8 cycles rapides, visée complète
  avec transparence à chaque fois. **Réglage retenu : Off vaut 10 ms en mode pellicule.**

### Build de test T14-DIR13 (demande de l'utilisateur)

- Comme T14-DIR12, avec Off remplacé par **1 ms**. Vérifié en émulateur ; T14-DIR12 reconstruit
  identique ; sondes repassées.
- Résultat sur le boîtier (T14-DIR13, 2026-11-01) : Off → 1 ms, 8 cycles rapides, visée complète
  avec transparence à chaque fois. **Réglage retenu : Off vaut 1 ms en mode pellicule.** Confirme que
  seul le passage par la minuterie compte, pas sa durée.

### Point 1 : fin de séquence par la molette, l'extinction, le menu (T14-DIR13, 2026-11-01)

- Menu pendant une vue : compteur + 1, photo dans le dossier du rouleau. Correct.
- Extinction pendant une vue : compteur + 1, photo dans le dossier du rouleau (140). Correct.
- **Molette (U3 → P) pendant une vue : photo enregistrée, mais compteur inchangé et photo dans un
  nouveau dossier (141).** Le rappel du mode P a lieu avant la fin de séquence : la fin du modèle et
  `SetFilePath` voient déjà le mode P (mode libre, plus grand dossier = dossier d'un rouleau, donc
  nouveau dossier).

### Build de test T14-DIR14 : la vue terminée par la molette

- Octet `0x5580439b` (nul au démarrage) : à chaque exposition, le mode U de la vue en mode pellicule
  (0 sinon) ; + 0x80 une fois la vue avancée en retard.
- Fin du modèle : si ce mode diffère du mode en cours (rappel déjà fait par la molette), que son
  rouleau est entamé et l'état 2 : avance du rouleau de cette BOX seule (fin de rouleau comprise),
  écriture de son fichier `APData` (index mode + 2), rien d'autre.
- `SetFilePath` : dans ce cas, l'image va dans le dossier du rouleau de cette BOX (nouveau dossier
  noté dans la BOX s'il manque).
- Vérifié en émulateur (64 fins, 18 chemins de dossier, exposition) ; T14-DIR13 et T13-FN1
  reconstruits identiques ; sondes repassées.
- Remarque à traiter avec la fin de rouleau : à la dernière vue, le rouleau est clos à la fin du modèle,
  avant `SetFilePath` ; l'image de la dernière vue risque d'aller dans un nouveau dossier.
- Résultats sur le boîtier (T14-DIR14, 2026-11-01) : vue puis molette U3 → P → U3 : compteur + 1, photo
  dans le dossier du rouleau ; photo en P dans le dossier de P. **Point 1 (fin de séquence par le menu,
  l'extinction ou la molette) : validé sur le boîtier.**

### Parcours utilisateur (2026-11-01)

- Document `docs/parcours-utilisateur.md` : parcours en place et 11 questions, tranchées le
  2026-11-01 (section 10 du document).

### Messages à l'écran (analyse statique, 2026-11-01)

- Les messages du type « Memory card full. » sont des **écrans** (contrôleurs 0x08000003 à
  0x0800000a, une même classe, table de méthodes `0x53b41ca8`). Démarrage (`0x531ce310`, entrée 7) :
  pas de boutons (`0x5316d354(this, 0)`), `0x531ce278` (minuterie), `0x531ce0ac` (texte), `0x531ce2e8`.
- Texte selon l'identifiant (`0x531ce0ac`, table de sauts `0x531ce104`) : 3 → 0x2f5 « Memory card
  full. », 4 → 0x2f6 « Internal memory full. », 5 → 0x2f7 « Image folder cannot be created. »,
  6 → 0x2f8 « Card is locked. », 7 → 0x2be « Unable to store image. » (`0x531ce174`), 8 → 0x2fc,
  9 → 0x2fa, 10 → chaîne formatée. Le texte est posé par `0x5339c844(widget [this + 0x160], texte)`
  (ou `0x5339c7c4` pour une chaîne).
- Fermeture : ids 3 à 7 → minuterie de **5 s** (`0x5322b468(…, 0x1388, this + 0x158)`, `+0x168`), puis
  retour en visée (`0x531cdd58`) ; ids 8 à 10 : pas de minuterie. Événement 0xd8 : retour immédiat en
  visée ; 0x8b : vers 0x0200004a.
- Ouverture : comme l'écran de revue, `0x5316c9d8(0x53228a90(), id, 0x53228c4c(0x5320aefc(0x5320ad88())))`
  depuis la tâche de l'interface.
- Proposition : ouvrir l'un de ces écrans (5 s) avec notre propre texte (21 langues), le texte
  substitué dans `0x531ce0ac` tant qu'un message du mode pellicule est en attente.

### Build de test T15-END1 : fin de rouleau et message

- Fin de rouleau : à l'avance de la dernière vue, le rouleau garde son bit « entamé » et son dossier,
  vue = 0 (rouleau terminé) : l'image de la dernière vue va dans le dossier du rouleau ; l'exposition
  suivante démarre un nouveau rouleau (vue 1, dossier à créer). Le compteur affiche 1 pour un rouleau
  terminé. Même chose pour la fin tardive (molette), sans message.
- Message : l'octet `0x55804397` est levé et l'écran de message 0x08000007 est ouvert depuis la fin du
  modèle (`0x5316c9d8(0x53228a90(q), 0x08000007, 0x53228c4c(q))`) ; son texte (`0x531ce174`,
  `movw r1,#0x2be`) devient « Nouvelle pellicule chargée. » (21 langues, caractères vérifiés ; texte
  après celui de Film Advance) tant que l'octet est levé, qui retombe alors. Fermeture native : 5 s ou
  appui à mi-course.
- Remarque : le nom chinois simplifié de Film Roll Mode (« 底片模式 ») utilise 底, absent des textes
  chinois simplifiés du boîtier : à remplacer.
- Vérifié en émulateur (fin, message, redémarrage, compteur, texte) ; T14-DIR14 et T13-FN1 reconstruits
  identiques ; sondes repassées.
- Résultat T15-END1 (2026-11-01, 1:1, 12 vues) : à la 12e avance, message à peine visible (recouvert
  aussitôt) ; compteur 1/12 ensuite. Hypothèse : l'aperçu de l'image finale (Affichage immédiat Off)
  s'ouvre après et revient aussitôt en visée.

### Build de test T15-END2 : le message n'est plus recouvert

- Crochet du changement d'écran `0x5316c9d8` : si le message attend (octet `0x55804397`) et que l'écran
  de revue (table `0x53b41380`) revient en visée (0x08000000), il va vers l'écran de message
  0x08000007 à la place ; quand l'écran de message (table `0x53b41ca8`) revient en visée, l'octet
  retombe ; il retombe aussi à chaque exposition. Le texte ne l'efface plus.
- Vérifié en émulateur (24 cas de changement d'écran, effacement à l'exposition) ; T15-END1
  reconstruit identique ; sondes repassées.
- Résultat T15-END2 (2026-11-01) : message un peu plus long mais encore illisible ; la 12e vue est
  bien dans le dossier du rouleau ; compteur 1/12 ensuite. **Fin de rouleau (dernière vue dans son
  dossier, nouveau rouleau) : validée.**

### Build de test T15-END3 : le message tenu par sa propre minuterie, avec un mouchard

- Tant que le message attend, l'écran de message ne revient en visée que par sa minuterie de 5 s
  (adresse de retour `0x531cdd80`) ; toute autre demande est ignorée (renvoie 0). Chaque changement
  d'écran demandé pendant ce temps est noté (`0x558043a0` : avant-dernier, dernier, nombre ; code =
  étiquette × 32 + identifiant & 31, étiquette 1 revue, 2 message, 3 autre). Date des photos :
  HH:mm = avant-dernier (HH × 60 + mm), 20YY = dernier % 100, DD = 1 + centaines, MM = 1 + nombre.
- Vérifié en émulateur ; T15-END2 reconstruit identique ; sondes repassées.
- Résultats T15-END3 (2026-11-01) : message lisible environ 5 s, retour seul en visée. Date de la photo
  suivante `2064.05.01 01:04` : 4 changements d'écran pendant le message ; les deux derniers sont
  « écran de message → visée » (code 64) : l'écran de message demandait lui-même un retour en visée
  autrement que par sa minuterie (probablement l'événement 0xd8) ; la garde l'a retenu.
  **Message de fin de rouleau : validé.** Conséquence : pendant ces 5 s, l'appui à mi-course ne ferme
  plus le message. Le mouchard (date des photos) est à retirer du build suivant.

### Décision et build de test T16-CLO1 : clôture quand le film ou le format change

- Décision (2026-11-01) : changer l'Image Control ou le format fait sauter la pellicule, sans Save
  Settings ; le retour sur la BOX ne ramène pas l'ancien rouleau (il est clos).
- Octets libres `0x9c2` (film) et `0x9c3` (format) de l'enregistrement (bourrage, aucun accès exact du
  firmware, seulement une lecture de mot à +0x9c0 par une fonction de débogage `0x537381d4`) : notés
  au démarrage du rouleau, dans les deux enregistrements.
- `filmRollCheck` : rouleau en cours (entamé, vue ≠ 0) dont le film ou le format diffère de ceux
  notés → vue 0 (rouleau terminé), sauvegarde des deux enregistrements, renvoie 1. Un rouleau sans
  note (0x9c2 = 0, démarré avant ce build) prend les réglages actuels.
- Crochet du changement d'écran : sans message en attente, un retour en visée appelle d'abord ce
  contrôle ; s'il clôt, le message attend et l'écran de message s'ouvre à la place de la visée.
- Mouchard de T15-END3 retiré (dates des photos normales) ; garde du message conservée.
- Vérifié en émulateur ; T15-END3 reconstruit identique ; sondes repassées.
- Résultats T16-CLO1 (2026-11-01) : changement d'Image Control puis Menu : message puis compteur à 1 ;
  Menu / Menu ensuite : pas de nouveau message ; vue suivante dans un nouveau dossier au code du
  nouveau film. **Clôture à la sortie du menu : validée.**
- Mais retour P → U3 (la BOX remet l'ancien film) : pas de clôture au retour (le rappel d'un mode ne
  passe pas par un retour en visée) ; la vue suivante comptait encore dans le rouleau clos, puis
  message et 1. Et Film Advance pressé très tôt après une vue ouvrait l'écran Next / Retake /
  Complete (la séquence finie avant l'ouverture de la revue, la condition « état 2 » tombait).

### Build de test T16-CLO2

- Le même contrôle au rappel d'un mode U (`filmRollCheckAt(enregistrement, mode)` après la remise du
  nom de dossier) : clôture et ouverture immédiate de l'écran de message.
- Revue sans boutons et Affichage immédiat Off = 1 ms en mode pellicule **quel que soit l'état** de la
  multi-exposition.
- Vérifié en émulateur (rappel avec et sans changement, revue et durée sans condition d'état) ;
  sondes repassées (garde-fou : écritures et ouverture d'écran substituées).
- Résultats T16-CLO2 (2026-11-01) : Film Advance pressé tôt n'ouvre plus Next / Retake / Complete ;
  visée toujours normale. Mais U3 (film changé, une vue) → P : **message sur P** (à tort) ; retour U3 :
  pas de message, compteur 1. Lecture : pendant le changement de mode, le mode actif se lit encore U3
  alors que l'enregistrement en cours est déjà celui de P ; le contrôle au retour en visée a clos le
  rouleau de U3 sur la foi des réglages de P.
- Demande : le compteur commence à 0 (vues enregistrées).

### Build de test T16-CLO3

- Contrôle au retour en visée seulement si l'enregistrement en cours porte le rouleau de la BOX (bit
  entamé, vue et film notés identiques) ; le contrôle au rappel du mode U fait la clôture au retour.
- Compteur : vues enregistrées (`vue - 1`), 0 pour un rouleau neuf, terminé ou non entamé ;
  `0/12` ... `12/12`, puis `0/12`.
- Vérifié en émulateur ; T16-CLO2 reconstruit identique ; sondes repassées.
- Résultats T16-CLO3 : compteur à partir de 0 validé ; mais toujours un message en passant sur P.

### Build de test T16-CLO4

- Le contrôle au retour en visée ne se fait que si l'écran qui revient est un écran de menu
  (identifiant `[this + 0x124]` de la famille 0x02xxxxxx, comme 0x0200004a). Le changement de mode
  par la molette n'est plus concerné ; le retour sur la BOX reste traité au rappel du mode U.
- Vérifié en émulateur (menu : clôture et message ; visée, revue, gestionnaire : rien) ; T16-CLO3
  reconstruit identique ; sondes repassées. Inconnues : que la sortie du menu passe bien par l'écran
  de menu lui-même, et que le message sur P ne venait pas d'ailleurs.
- Résultats T16-CLO4 (2026-11-01) : changement d'Image Control puis sortie du menu : message, compteur
  0 ; une vue ; P : pas de message ; retour U3 : message, compteur 0. **Clôture quand le film ou le
  format change (point 3) : validée sur le boîtier.**

### Rembobiner : analyse statique (2026-11-01)

Certitude : lu dans le code (firmware 2.10), rien encore testé sur le boîtier.

- La ligne « Create New Folder » (texte 0x233) est la ligne `0x02000128` de l'onglet Setup (mot en
  `0x53b36c14`). Comme pour toutes les lignes, son identifiant est celui de l'écran ouvert.
- Fabrique `0x5316f3bc` : les identifiants `0x02000128` à `0x0200012b` construisent une seule fois
  `FolderCreateController` (0x174 octets, constructeur `0x531e6428`, rangé dans l'emplacement
  `+0x138` de la fabrique), puis le réutilisent.
- Le constructeur pose les deux boutons du dialogue : 0x2a9 « Execute » / « Exécuter » et 0x2aa
  « Cancel » / « Annuler » (`0x531e6074`).
- Démarrage `0x531e6534` :
  - sans carte (`0x53237460` nul) : état `0x0200012b` ;
  - sinon `0x531e64a8` renvoie un texte d'erreur (0x2f5 carte pleine, 0x2f6 mémoire interne
    pleine, 0x2f7 dossier impossible, 0x2f8 carte verrouillée) : état `0x0200012a` (`0x531e5ffc`) ;
  - sinon la question : `0x531e5ec8`, état `0x02000128`, texte 0x2ab.
- Événements `0x531e663c` : 0xd0 / 0xd1 déplacent le choix, 0xd8 (OK) appelle `0x531e6600` :
  bouton 0 (Exécuter) → validation `0x531e65b0`, sinon sortie `0x5316ca28`.
- Validation `0x531e65b0` : `0x5358515c(0x53584c74(), 1)`, texte 0x2bb « Data process completed. »
  (`0x531e5f3c`), état `0x02000129`, minuterie de 3 s.
- Précédent dans GR Mod (`datestamp.ts`, End Screen) : la fabrique peut faire correspondre un nouvel
  identifiant à un écran existant et poser au passage un octet de mode ; la table des touches
  (`0x53221a4c`) reçoit la même correspondance.

Proposition pour T17-RWD1 :

- Nouvelle ligne `0x020001b1` dans le menu C, après Film Roll Mode, visible en mode U avec Film Roll
  Mode sur On (même fonction de visibilité que Film Roll Mode, plus le bit 0).
- Fabrique et touches : `0x020001b1` → `0x02000128` avec l'octet « rembobinage » à 1 ;
  `0x02000128` lui-même le remet à 0 (Create New Folder reste intact).
- Avec l'octet à 1 : démarrage directement sur la question (pas de contrôle de carte), texte de la
  question remplacé ; Exécuter clôt le rouleau (vue 0 dans l'enregistrement en cours et dans la
  BOX, comme la clôture de T16) au lieu de poser le drapeau de nouveau dossier ; texte de fin
  « Nouvelle pellicule chargée. » au lieu de 0x2bb.
- La vue en cours est déjà enregistrée à l'ouverture du menu : rien à ajouter pour Q7.
- Décisions de l'utilisateur (2026-11-01) : boutons natifs Exécuter / Annuler ; ligne après Film
  Roll Mode ; question longue « Rembobiner la pellicule ? La prochaine vue démarre une nouvelle
  pellicule. » (EN « Rewind the film? The next shot starts a new roll. »).

### Message « Nouvelle pellicule chargée. » : durée et fermeture (analyse statique, 2026-11-01)

Certitude : lu dans le code.

- Écran de message (table `0x53b41ca8`) : démarrage `0x531ce310` → `0x531ce278`, qui arme la
  minuterie de **5000 ms** (`movw r1,#0x1388` en `0x531ce2d0`, `0x5322b468`, identifiant rangé en
  `+0x168`) ; c'est la même pour tous les messages 3 à 7.
- Rappel de la minuterie `0x531cdd58` : si `[this + 0x168]` vaut l'identifiant reçu, retour en visée
  (`0x5316c9d8(this, 0x08000000, 0x10000000)`, adresse de retour `0x531cdd80`), puis `+0x168` à 0.
- Événements `0x531cdd94` : **0xd8 (OK) ferme nativement le message** (retour en visée, adresse de
  retour `0x531cddc0`) ; 0x8b ouvre l'écran `0x0200004a`. Rien d'autre n'est traité.
- Notre garde (T15-END3) refuse tout retour en visée qui ne vient pas de la minuterie : c'est elle
  qui bloque OK. Elle avait été ajoutée parce que des demandes de retour arrivaient seules juste à
  l'ouverture (deux en T15-END3), ce qui fermait le message aussitôt.
- Touche ADJ poussée : code d'événement inconnu pour cet écran (peut-être 0xd8, à mesurer).
- Pas d'horloge système trouvée simplement ; on peut s'en passer avec la minuterie de l'écran.

### Build de test T17-MSG1 : message de 2 s, fermé par OK ou ADJ après 0,5 s

- Traduction des touches pour l'écran de message (`0x53221a1c` émulé avec l'écran courant
  `0x08000007`, certitude : émulé) : **OK (touche 50) et ADJ enfoncé (14) donnent tous deux 0xd8**,
  comme ADJ gauche / droite (11, 10), le pavé droit (35, la touche Film Advance) et une dizaine
  d'autres ; la touche 57 (parasite à chaque prise de vue) donne 0x8b. Pour le dialogue
  `0x02000128`, 14 et 50 donnent aussi 0xd8. Rien à ajouter pour ADJ.
- Explication probable des demandes de fermeture parasites de T15-END3 : la touche Film Advance
  (pavé droit) donne 0xd8 sur l'écran de message, donc l'appui qui ouvre le message peut le fermer.
- Mise en œuvre (`installGr3xFilmMessage`, option `quick`, forme `msg1`) :
  - armement `0x531ce2d0` : pour notre message, minuterie de 500 ms et étape 1 (octet
    `0x5580439d`, nul au démarrage) ; sinon 5000 ms comme avant ;
  - rappel `0x531cdd58` : à l'étape 1, étape 2 et nouvelle minuterie de 1500 ms, sans fermer ;
  - garde : à l'étape 2, le retour en visée venant de OK (adresse de retour `0x531cddc0`) passe.
- Vérifié en émulateur (section 30 de `film_roll_check.py` : OK retenu aux étapes 0 et 1, fermeture
  à l'étape 2, 500 / 5000 ms à l'armement, réarmement de 1500 ms) ; T16-CLO4 reconstruit identique ;
  `guard_probe.py` repassé ; tests du mode pellicule passés (les 5 échecs de `npm test` viennent de
  fichiers privés absents, `official.decoded` et `B.bin`, et existaient déjà).
- Résultats T17-MSG1 (2026-11-01) : tout conforme (2 s sans rien toucher, OK et ADJ ferment après
  0,5 s, message lisible en fin de rouleau). **Message court et fermeture par OK / ADJ : validés.**

### Build de test T17-RWD1 : la ligne Rembobiner

Construit sur T17-MSG1 (forme `rwd1`). Certitude : vérifié en émulateur, à tester sur le boîtier.

- Menu C : Save Settings, Film Roll Mode, **Rembobiner** (identifiant `0x020001b1`), puis les 21
  lignes du boîtier ; page 1 de 6 lignes (pages `[0, 6, 15]`, 24 lignes). Ligne dessinée comme
  Create New Folder (sans valeur, son nom) ; visible en mode U avec Film Roll Mode sur On
  (`filmRewindVisible`, évaluée à l'ouverture du menu : après avoir mis Film Roll Mode sur On, il
  faut ressortir du menu et y revenir pour voir la ligne).
- Fabrique : `0x020001b1` ouvre le dialogue `0x02000128` et met l'octet de rembobinage
  (`0x5580439e`) à 1 ; `0x02000128` lui-même le met à 0. Table des touches : même correspondance.
- Dialogue, octet à 1 : pas de contrôle de carte (`0x531e6558`) ni de mémoire (`0x531e6568`),
  notre question (`0x531e5ee8`), Exécuter appelle `filmRollRewind` au lieu de `0x5358515c`
  (`0x531e65c8`), texte de fin « Nouvelle pellicule chargée. » (`0x531e5f40`) pendant 3 s.
- `filmRollRewind` : en mode U avec Film Roll Mode sur On, un rouleau entamé (vue non nulle) est clos
  comme à la clôture de T16 (vue 0 dans l'enregistrement en cours et dans la BOX, fichiers `APData`
  écrits) ; sinon rien.
- Textes en 21 langues, caractères vérifiés contre les textes du boîtier ; reformulés faute de
  caractères : japonais « フィルムリセット » (巻 absent), coréen, espagnol (¿ absent) et chinois en
  phrase affirmative, comme le texte natif de Create New Folder.
- Vérifié : section 31 de `film_roll_check.py` (64 cas de rembobinage et de visibilité, dialogue
  dans les deux modes, fabrique, touches, menu, ligne) ; T16-CLO4 et T17-MSG1 reconstruits
  identiques ; `guard_probe.py` ; tests du mode pellicule.
- Résultats T17-RWD1 (2026-11-01) : **gel à Exécuter** (batterie à retirer), compteur non remis à 0 ;
  Film Roll Mode et Rembobiner **visibles en P**.
- Cause du gel (certitude : prouvée en émulateur) : le texte de fin est posé en `0x531e5f40`, entre
  `mov ip,sp` et le `push` de `0x531e5f3c` ; notre code y utilisait ip, d'où un cadre de pile faux et
  un retour vers une adresse invalide. Corrigé (seul r1 est utilisé) ; l'émulateur contrôle
  désormais ip sur ces sites (l'ancien build échoue, le nouveau passe). Le compteur non remis à 0
  vient probablement du gel : l'écriture des réglages n'a pas pu se terminer.
- Visibilité en P (hypothèse) : la fabrique ne construit le menu qu'une fois (emplacement `+0x74`,
  constructeur `0x5319aa68`, seul appelant du constructeur d'onglets `0x5319a778`) ; les fonctions
  de visibilité ne sont donc évaluées qu'à la première ouverture du menu depuis l'allumage. La note
  « reconstruit à chaque ouverture » de T12 était fausse.
- Build T17-RWD2 : T17-RWD1 avec le correctif du gel (même forme `rwd1`, révision renommée).
  Vérifié en émulateur, garde-fou repassé, tests du mode pellicule passés.
- Demande de l'utilisateur : garder les mêmes lignes en P mais **grisées**. À analyser.
- Résultats T17-RWD2 (2026-11-01) : compteur 2/xx après 2 vues ; lignes Save Settings, Film Roll
  Mode, Rembobiner ; question entière avec Exécuter / Annuler ; Annuler ne change rien. **Mais
  Exécuter affiche « Data process completed. » et le compteur ne revient pas à 0** : le dialogue était
  redevenu Create New Folder (drapeau de nouveau dossier posé).
- Cause (certitude : déduite, la question était la nôtre puis plus rien) : pendant le dialogue, le
  boîtier redemande l'écran courant à la fabrique à chaque événement de touche, avec l'identifiant du
  dialogue `0x02000128`, que notre code traitait comme « Create New Folder » (octet remis à 0).
- T17-RWD3 : l'octet est remis à 0 quand le menu est demandé (`0x0200004a` à `0x0200004d`, cas de la
  fabrique qui construit le menu, emplacement `+0x74`), plus par l'identifiant du dialogue.
  L'émulateur vérifie ce cas (l'ancien build échoue, le nouveau passe) ; garde-fou et tests passés.
- Résultats T17-RWD3 (2026-11-01) : Exécuter affiche « Nouvelle pellicule chargée. », compteur à
  0/xx en visée ; vue suivante dans un nouveau dossier ; Create New Folder (Setup) garde son texte
  d'origine ; Rembobiner sur un rouleau à 0 : message puis 0/xx, sans gel.
  **Ligne Rembobiner : validée.** Reste : lignes visibles en P quand le menu a d'abord été ouvert en
  U (menu construit une seule fois) ; demande de l'utilisateur : les griser en P.

### Griser une ligne : analyse statique (2026-11-01)

Certitude : lu dans le code ; recherche non exhaustive.

- Les fonctions de dessin des lignes (relevé de toutes les lignes des 5 onglets) n'appellent que des
  fonctions qui posent icône, valeur et texte (`0x5339de20`, `0x5339de6c`, `0x5339df08`,
  `0x5339debc`, titre `0x5339dc70`, qui affichent et remplissent des widgets) : aucune ne règle un
  état grisé.
- Le choix d'une ligne (`0x53198b38`, appelé si l'état `+0x1f0` vaut 2) lit l'identifiant de la
  ligne visible (`[menu + 0x3e4 + 4 × (0xe1 × onglet + ligne)]`) et ouvre l'écran correspondant,
  sans aucun test d'autorisation.
- Le descripteur d'onglet n'a que trois colonnes par ligne (dessin, identifiant, visibilité).
- Conclusion : aucun mécanisme de grisé trouvé ; le boîtier masque les lignes (ND, HDF), il ne
  semble pas les griser. Ma remarque « le boîtier sait griser » était une supposition fausse.
- Le constructeur d'onglets `0x5319a778` n'est appelé que par le constructeur du menu, une seule
  fois (emplacement `+0x74` de la fabrique). Piste pour masquer en P : le rappeler à chaque ouverture
  du menu ; risque à étudier : la position mémorisée du curseur dans le menu C.

### Masquer une ligne : menu reconstruit à chaque ouverture (T18-HIDE1)

Certitude : lu dans le code et émulé (vrai constructeur d'onglets), à tester sur le boîtier.

- Demande de l'utilisateur : apprendre à masquer (brique réutilisable pour retirer plus tard la
  partie vidéo du menu).
- Démarrage du menu `0x53199f04` : `0x53199334(menu, id)` restaure ou remet à zéro la place de chaque
  onglet (à zéro si l'id vaut `0x0200004a` ou si le réglage `0x5324645c` le demande ; sinon
  `0x531991cc` relit les réglages TopMenu*), puis `0x53199eb0` (défilement à la première ligne de la
  page), `0x531999b4`, `0x53199ba4` (nombre de lignes de l'onglet, puis `0x53395224(liste,
  position, ligne)`, **sans aucune vérification** de la ligne).
- État d'un onglet t (à `menu + 0x384 × t`) : pages `+0x290`, première ligne de chaque page
  `+0x2a8 + page`, nombre de lignes `+0x2b3`, identifiants `+0x3e4 + 4 × ligne`. Place de l'onglet
  (à `menu + 0xc × t`) : page `+0x1b4`, position `+0x1b8`, ligne de l'onglet `+0x1bc`.
- Mise en œuvre (`installGr3xMenuRebuild`) : en `0x53199f3c` (`bl 0x53199eb0`), on rappelle d'abord le
  constructeur d'onglets `0x5319a778`, puis on ramène chaque place dans ses limites (page hors des
  pages → page 0 ; ligne hors de sa page → première ligne de la page, position 0).
- Émulation : en U avec Film Roll Mode sur On, onglet C = 24 lignes (pages 0, 6, 15) ; sur Off,
  23 lignes, Rembobiner absent ; en P, les 22 lignes d'origine ; autres onglets identiques ; 9 cas de
  place vérifiés. T17-RWD3 reconstruit identique ; garde-fou et tests passés.
- Résultats T18-HIDE1 (2026-11-01) : en U, page 1 du menu C à 6 lignes (curseur laissé sur la
  dernière) ; passage sur P sans éteindre : 4 lignes, sans les nôtres, curseur valide ; autres
  onglets et pages normaux ; retour en U : lignes revenues, Rembobiner fonctionne ; Film Roll Mode
  sur Off : Rembobiner masqué, revenu après On. **Masquage par reconstruction du menu : validé.**

### Carte changée ou dossier supprimé (T19-CARD1)

- Analyse du crochet de SetFilePath (`filmRollFolder`) : dossier du rouleau présent sur la carte →
  la vue y va, compteur conservé (décision Q10 déjà respectée) ; dossier absent → nouveau dossier
  (`0x535b742c`), mais le compteur continuait.
- Décision de l'utilisateur (2026-11-01) : dossier absent = **rouleau perdu** ; la vue prise est la
  vue 1 d'un nouveau rouleau dans un nouveau dossier (compteur 1/xx), sans message.
- Mise en œuvre (option `lost`, forme `card1`) : dossier mémorisé entre 100 et 999 mais absent de la
  table des dossiers → vue mise à 2 (une vue enregistrée, la vue ayant avancé à la fin du modèle)
  dans l'enregistrement en cours et la BOX, avant le nouveau dossier ; un rouleau qui vient de finir
  (vue 0) garde son 0. Enregistré à l'avance suivante, comme le numéro du nouveau dossier.
- Vérifié en émulateur (dossier absent 300 ajouté aux cas : vue à 2 avec `card1`, inchangée sans) ;
  T18-HIDE1 reconstruit identique ; garde-fou et tests passés.
- Résultats T19-CARD1 (2026-11-01) : carte A, 3 vues, compteur 3/xx, dossier 167 ; carte B (sans
  167) : 3/xx avant la vue ; après une vue et Film Advance : **4/xx** et photo dans le **dossier
  104**. Le rouleau n'a pas été déclaré perdu.
- Lecture du code natif : `SetFilePath` avec un numéro fourni cherche le dossier (`0x535b7480` →
  `0x535b5b6c`, même table que nous), le crée s'il manque (`0x535b2ac4`), puis exige le bit 4 de
  l'octet d'état `+0xe` de l'entrée (`0x535b5d3c`). Hypothèses : l'entrée de 167 n'était pas vide sur
  la carte B (entrée réservée, ou table non remise à zéro), ou le boîtier fournissait déjà un numéro.
- Build de diagnostic T19-CARD2 (forme `card2`, comportement de T19-CARD1) : journal à `0x558043b8`
  (appels, chemin, octet d'état de l'entrée + 1, 0 si pas d'entrée) affiché dans la date : année
  2000 + appels, mois = chemin (1 mode libre, 2 dossier du rouleau trouvé, 3 nouveau dossier, 4 pas
  de suivant, 5 numéro déjà fourni, 6 nouveau dossier en mode libre, 7 rouleau perdu, 12 aucun),
  jour 1 = pas d'entrée sinon 2 + quartet bas de l'état, heure = quartet haut, minute = dossier du
  rouleau % 60. Vérifié en émulateur (576 cas de journal, horloge) ; T19-CARD1 reconstruit identique.
- Résultats T19-CARD2 (2026-11-01), carte A remise (dossier du rouleau 104, créé sur la carte B) :
  compteur 1/xx à l'allumage ; vue + Film Advance : compteur resté à 1 ; vue suivante : 2.
  Dates : `2000.12.01 00:44` (aucun appel encore : la date est posée **avant** SetFilePath ; dossier
  du rouleau 104) puis `2002.05.01 00:48` (2 appels, le dernier avec un numéro déjà fourni : deux
  appels par photo ; dossier du rouleau 108).
- Lecture (certitude : forte) : **le rouleau perdu fonctionne** (carte B : vue 1 dans 104 ; carte A :
  vue 1 dans 108). Le défaut est l'affichage : le compteur est dessiné à l'avance (fin du modèle),
  avant SetFilePath ; la remise à la vue 1 n'apparaît qu'au dessin suivant (4/xx affiché sur la carte
  B, 1/xx relu à l'allumage). Reste à rafraîchir le compteur après un rouleau perdu, ou à décider la
  perte avant l'avance.
- Affichage (analyse) : le compteur est dessiné par `LiveViewController` (`0x531714c8` →
  `0x532aa1d4`) dans la tâche de l'interface ; SetFilePath tourne plus tard, dans la tâche
  d'écriture. Plutôt que d'appeler l'affichage depuis là, la perte est décidée **à l'avance**.
- Services de dossiers : objet unique `0x5535767c` (garde `0x55357678`, getter `0x535bb010`) ;
  `+0x14` et `+0x18` = services des deux supports (carte, mémoire interne) ; `[service + 8]` = base
  des dossiers (même table `+0x10` que SetFilePath). Certitude : lu dans le code (`0x535a6d60`).
- T19-CARD3 (forme `card3`, sans journal) : à l'avance, rouleau entamé (vue non nulle), dossier
  mémorisé entre 100 et 999 absent de tous les supports lisibles (au moins un) → vue mise à 1 (2 après
  l'avance) et dossier à 0 (SetFilePath donne le nouveau dossier) ; le contrôle de SetFilePath reste
  (dossier de même numéro sur l'autre support). Émulation : 9 cas (absent partout, présent sur l'un
  ou l'autre, un seul support, aucun support, pas de garde, rouleau fini, pas de dossier, 999).
- Résultats T19-CARD3 (2026-11-01) : carte A, 2 vues ; carte B (sans le dossier du rouleau) : une vue
  + Film Advance → **1/xx tout de suite** ; vue suivante → 2/xx, même nouveau dossier.
  **Carte changée / dossier supprimé : validé.** (Dossier de même numéro sur une autre carte : chemin
  natif « dossier trouvé », déjà validé en T11 avec un dossier existant.)

### Partie vidéo du menu : analyse statique (2026-11-01)

Certitude : lu dans le code.

- Onglets (table `0x55001eb8`) : 0 Still Image Settings (`0x53b36dec`, 38 lignes), **1 Movie Settings
  (`0x53b37514`, 18 lignes, 7 pages)**, 2 Playback Settings (`0x53b37188`, 16), 3 Customize Settings
  (`0x53b3649c`, 22), 4 Setup (`0x53b36a54`, 30).
- **Visibilité d'un onglet** : premier mot du descripteur (pointeur de méthode, copié par le
  constructeur en `menu + 0x228 + 0x384 × onglet`) ; les cinq valent une fonction qui renvoie 1
  (`0x53196654` à `0x53196674`). Elle est appelée à chaque changement d'onglet (`0x53199cdc`,
  `0x531995b8`) et au démarrage (`0x531991cc`), qui sautent un onglet invisible. Masquer l'onglet
  vidéo : faire pointer ce mot vers une fonction qui renvoie 0. Rien à recopier.
- Points à vérifier sur le boîtier : la barre des onglets (icône de l'onglet masqué), et l'ouverture
  du menu en mode vidéo (`0x53199334` traite à part les identifiants `0x0200004c` / `0x0200004d`).
- Octets : masquer ne libère rien ; retirer le code vidéo n'est pas réaliste (code et données
  partagés), et GR Mod ajoute son code en fin d'image sans manquer de place.
- Build T20-VID1 (forme `vid1`, sur T19-CARD3) : premier mot du descripteur Movie Settings
  (`0x53b37514`) vers une fonction qui renvoie 0. Émulation : visibilité des 5 onglets (seul
  l'onglet vidéo à 0) ; T19-CARD3 reconstruit identique ; garde-fou et tests passés.
- Résultats T20-VID1 (2026-11-01) : en P, l'onglet Movie Settings n'apparaît plus (navigation et
  barre des onglets correctes) ; en mode vidéo, le menu s'ouvre normalement sans onglet vidéo.
  **Masquage de l'onglet vidéo : validé.**

### Bloquer le mode vidéo (T20-VID2)

Certitude : lu dans le code ; vérifié en émulateur.

- Photo / vidéo : octet `+0x44` (et `+0x46`) des enregistrements, 0 photo, 1 vidéo ; getter
  `0x53243e40` (58 appelants) ; **setter unique `0x5327b7cc(modèle, valeur)`**, appelé par la bascule
  de la touche (`0x532261fc`, valeur = (actuel == 0)), ApplyStillMovieForceProperty (`0x5316dda8`,
  `0x5316ddbc`), `0x531b6938` et les réglages de débogage (`0x532dcb40`, `0x532dcb58`). Il ne
  prévient les écrans que si la valeur change.
- T20-VID2 (forme `vid2`, sur T20-VID1) : à l'entrée du setter, toute valeur non nulle devient 0 ;
  la touche vidéo ne fait plus rien. Risque à vérifier : un écran qui force la vidéo (lecture d'une
  vidéo ?), et un boîtier éteint en mode vidéo (valeur 1 relue au démarrage, sans passer par le
  setter).
- Vérifié : émulateur (valeurs 0, 1, 2 → 0, registres conservés) ; T20-VID1 reconstruit identique ;
  garde-fou et tests passés.
- Résultats T20-VID2 (2026-11-01) : touche vidéo sans effet (on reste en photo) ; lecture d'une vidéo
  non testée (aucune vidéo sur la carte) ; mode U pellicule, extinction et rallumage : tout normal.
  **Blocage du mode vidéo : validé** (reste à vérifier la lecture d'une vidéo existante).

### Lignes vidéo restantes (T20-VID3)

Certitude : lu dans le code et émulé.

- Titres des lignes lus en exécutant chaque fonction de dessin en émulation (texte passé à
  `0x5339dc70`) : Still Image Settings ligne 19 et Movie Settings ligne 9 = **Still/Movie**
  (`0x0200006e`, texte 0x5f) ; Playback Settings ligne 12 = **Movie Edit** (`0x04000033`).
- Fonctions Fn (texte `0x53292ed0(modèle, f)` émulé) : **17 = Still/Movie** (16 Framerate, 0 Off ...).
  Filtre des listes `0x531b9410(f)` (appelé trois fois par le constructeur des listes `0x531be67c`).
- Masquage **par identifiant** (brique réutilisable) : l'appel de la visibilité d'une ligne par le
  constructeur d'onglets (`bl 0x5319a720` en `0x5319a978`) passe par une liste d'identifiants masqués
  (`sl` pointe alors l'identifiant de la ligne) ; fonctionne pour tous les onglets, y compris les
  copies de descripteurs de GR Mod. Fn : le filtre refuse la fonction 17.
- T20-VID3 (forme `vid3`, sur T20-VID2). Émulation : les deux identifiants absents de tous les
  onglets reconstruits (présents sans `vid3`), filtre Fn (17 refusée, les autres comme le boîtier),
  liste Fn construite sans 17 ; T20-VID2 reconstruit identique ; garde-fou et tests passés.
- Résultats T20-VID3 (2026-11-01) : Still/Movie et Movie Edit absents du menu ; Still/Movie absent des
  listes de Fn Button Setting, Film Advance présent ; mode pellicule, Film Roll Mode et Rembobiner
  normaux. **Masquage par identifiant et retrait d'une fonction Fn : validés.**

### Fin de la partie vidéo (T20-VID4)

- Décisions de l'utilisateur (2026-11-01) : retirer la fonction Fn Framerate ; renommer la touche
  latérale sans « Movie » (« Wireless Button », et « Hold Wireless Btn. » pour l'appui long) ; ADJ
  Mode Setting déjà vérifié par l'utilisateur (rien de vidéo). Ce build clôt le point vidéo.
- Textes de la touche : 0x1c1 / 0x1c2 (court / long), 0x1c3 / 0x1c4 (appui long), remplacés dans les
  21 lignes de langue par une partie du nom natif (tous les caractères existent ; par exemple
  « Touche sans fil », « 無線ボタン », « Drahtlostaste »). Fonction Fn 16 (Framerate) refusée par le
  filtre, avec la 17.
- Vérifié : émulation (textes lus par la table de langues redirigée, aucune mention vidéo dans les
  21 langues ; liste et filtre Fn sans 16 ni 17) ; T20-VID3 reconstruit identique ; garde-fou et
  tests passés.
- Résultats T20-VID4 (2026-11-01) : lignes de la touche latérale renommées sans vidéo, lisibles ;
  Framerate et Still/Movie absents des fonctions Fn, Film Advance présent.
  **Point vidéo : clos** (onglet masqué, mode bloqué, lignes et fonctions retirées, touche renommée).

### Réaffecter l'onglet vidéo en onglet « Pellicule » (analyse statique, 2026-11-01)

Certitude : lu dans le code ; icônes extraites et affichées.

- En-tête d'un descripteur d'onglet (copié par le constructeur `0x5319a7c0` à `0x5319a7e8`) :
  `+0` visibilité de l'onglet (pointeur de méthode), `+8` titre (texte : 0x1e Still Image Settings,
  0x20 Movie Settings, 0x22 Playback, 0x24 Customize, 0x26 Setup), `+0xa` icône blanche (titre de
  page : 0x28c à 0x290), `+0xc` icône jaune (onglet actif : 0x50, 0x51, 0x52, 0x54, 0x55), `+0xe`
  icône grise (onglet inactif : 0x8b à 0x8f). Onglet vidéo : 0x20, 0x28e, 0x52, 0x8d. Icônes 40 × 40
  RGBA ; jaune = fond (255, 225, 0) plein et dessin noir ; grise = dessin (80, 80, 80) sur fond
  transparent ; blanche = dessin blanc cerné de noir sur fond transparent.
- **Changer le logo** : ajouter trois icônes (mécanisme de GR Mod : catalogue d'icônes étendu,
  pixels ajoutés à ICONBIN) et mettre leurs numéros dans l'en-tête. Choix de l'utilisateur : **bande
  de film**.
- Table des onglets : entrée 1 en RAM `0x55001ebc` (image `0x5407d3fc`), lue seulement par le
  constructeur (comme l'entrée du menu C déjà redirigée) : un descripteur à nous peut remplacer
  l'onglet vidéo, avec jusqu'à 38 lignes.
- Lignes : Film Roll Mode et Rembobiner peuvent quitter le menu C (qui redevient celui d'origine)
  pour cet onglet, avec leurs identifiants, fabrique et touches inchangés.
- Onglet sans ligne visible (en P) : à éviter ; la visibilité de l'onglet (appelée à chaque
  changement d'onglet et au démarrage, qui sautent un onglet invisible) peut suivre la même règle que
  les lignes (mode U).
- Place mémorisée de l'onglet 1 (réglages TopMenu… classification 1) : ramenée dans ses limites par
  T18-HIDE1.

### Build de test T21-TAB1 : onglet « Mode pellicule »

- Choix de l'utilisateur (2026-11-01) : titre « Mode pellicule » (anglais « Film Mode », les autres
  langues reprennent le nom de Film Roll Mode) ; onglet visible en mode U seulement ; Film Roll Mode
  et Rembobiner déménagent (menu C d'origine) ; icône de l'onglet = bande de film ; icône de Film
  Advance = cartouche 135 (demande de l'utilisateur).
- Mise en œuvre : descripteur à nous recopié de celui de Movie Settings (en-tête : visibilité =
  `filmMenuVisible` (mode U), titre et titre de page = nouveau texte, icônes blanche / jaune / grise
  ajoutées ; une page ; nos deux lignes ; le reste vidé) ; entrée de la table des onglets
  `0x5407d3fc` redirigée ; menu C non modifié ; onglet vidéo non masqué par son mot (il n'est plus
  référencé). Icônes dessinées en TypeScript (`core/src/fw/gr3x/film-mode-icons.ts`, aperçu
  `docs/film-mode-icons.png`), ajoutées au catalogue d'icônes après toutes les autres ; Film Advance
  (fonction 42) prend la quatrième.
- Erreur corrigée en cours de route : un premier fichier avait écrasé `film-icons.ts` (fichier de
  GR Mod) ; restauré depuis git avant tout commit.
- Vérifié : émulation (descripteur, table des onglets, menu C intact, constructeur réel : onglet 1
  = nos lignes en U, 1 ligne si Film Roll Mode Off, 0 en P ; icône Fn de 42) ; T20-VID4 reconstruit
  identique ; garde-fou ; tests (les 5 échecs de `npm test` restent ceux des fichiers privés absents).
- Résultats T21-TAB1 (2026-11-01) : en U, onglet à icône bande de film, titre « Mode pellicule »,
  avec Film Roll Mode et Rembobiner ; menu C d'origine ; Rembobiner fonctionne ; icône cartouche 135
  pour Film Advance dans Fn Button Setting ; en P, l'onglet disparaît, navigation normale.
  **Onglet Mode pellicule et icônes : validés.**

### Noms des fichiers NEG_6857.JPG (T22-NAME1)

Certitude : lu dans le code et émulé.

- Nom d'un fichier : `sprintf("%s%04d.%s", préfixe de 4 caractères, numéro, extension)`
  (`0x535b87f0`, format `0x53d26c14`) : le préfixe est la partie libre du nom DCF ; le numéro, les 4
  derniers chiffres du compteur continu.
- Préfixe d'un nouveau fichier : méthode `0x535b6b28(this, type, ...)` : types 6 et 7 (Adobe RGB) →
  `0x53584ff4` (« _ » + 1 caractère + 2 chiffres, tampon `0x55349800`) ; sinon `0x535850a0` (les 2
  caractères du réglage File Name, lus par `0x5354b2fc`, puis `"%s%02d"` (`0x53d216f0`) avec les 2
  premiers chiffres du compteur, tampon `0x553497f8`). Le nom natif `R0016855` = `R001` + `6855`.
- T22-NAME1 (forme `name1`, sur T21-TAB1) : en tête de `0x535b6b28`, en mode U avec Film Roll Mode
  sur On, le préfixe devient le code du film (Image Control de l'enregistrement en cours, mêmes codes
  que le dossier, FLM inconnu) + `_`, dans le tampon `0x553497f8` : `NEG_6857.JPG`, et les autres
  extensions (DNG) pareil. Ailleurs, rien ne change. Conséquence : en mode pellicule, un fichier Adobe
  RGB perd le `_` initial du DCF.
- Vérifié : émulation (NEG_, STD_, FLM_ ; natif en P, en U sans Film Roll Mode, hors mode U) ;
  T21-TAB1 reconstruit identique ; garde-fou et tests passés.
- Résultats T22-NAME1 (2026-11-01) : photo du rouleau `NEG_xxxx.JPG`, photo P `R00xxxxx.JPG`,
  numérotation continue entre les deux, fichiers lisibles sur l'ordinateur et en lecture sur le
  boîtier. **Noms de fichiers du mode pellicule : validés.**

### Codes de 4 lettres et dossier unique des modes libres (T22-NAME2)

- Demandes de l'utilisateur (2026-11-01) : récupérer le « _ » pour un code de film de 4 lettres
  (fichiers `NEGF6857.JPG`, dossiers inchangés `112NEG12`) ; un seul dossier pour P (et les autres
  modes libres), un dossier par pellicule.
- Codes de fichiers : STND, VIVD, MONO, SMON, HMON, HCBW, POSF, BLBP, RETR, HDRT, XPRO, NEGF ; FILM
  pour un film inconnu (films de GR Mod : code à saisir dans l'application).
- Dossier des modes libres : demi-mot `0x906` (octets `0x906`, `0x907` : bourrage, profil identique
  à `0x9c2`/`0x9c3` d'après `settings_layout_probe.py` : aucun accès exact par un pointeur
  d'enregistrement, lecture de mot à `+0x904` par un dump, recopiés au rappel), écrit dans
  l'enregistrement en cours et les sept enregistrements stockés. Au choix du dossier d'une photo en
  mode libre (chemin `free` du crochet de SetFilePath) : le dossier mémorisé s'il est sur la carte et
  n'est pas celui d'un rouleau entamé ; sinon le plus grand s'il n'est pas un rouleau, sinon le
  prochain nouveau dossier ; celui-ci est mémorisé. Certitude des octets : supposé (même méthode
  que les octets du rouleau, validés).
- Limite : en mode libre, « Create New Folder » est sans effet (le dossier mémorisé reste choisi).
- Vérifié : émulation (678 cas de dossier, modes libres, Film Roll Mode Off, préfixes de 4 lettres) ;
  T21-TAB1 reconstruit identique ; garde-fou et tests passés.
- Résultats T22-NAME2 (2026-11-01) : P, vue du rouleau, P, extinction, P : les trois photos P dans un
  même dossier RICOH, la vue dans son dossier de rouleau, nommée avec le code de 4 lettres.
  **Codes de 4 lettres et dossier unique des modes libres : validés** (persistance après extinction
  comprise, donc les octets `0x906` / `0x907` tiennent).

## Intégration à GR Mod : analyse de l'application (2026-11-01)

Certitude : lu dans le code.

- Application : interface `ui/src` (React ; état et sauvegarde dans `store.ts`, `project-gr3.json`
  et presets `gr3-preset-…` pour GR III), moteur `core/src/app/engine.ts` (classe `Engine`,
  options `BuildOptions`), coquille Go `shell/`.
- Un film de GR III est un `ExtraSlot` (`store.ts`) : `key`, `name`, `preset`, `icon`, `halation` ;
  il devient un look 64 à 83 au build. Aucun champ de code aujourd'hui.
- Build livrable GR III : `Engine.fixedGr3x` → `buildGr3xTestFirmware(raw, …, features)` avec
  round 10, Date Imprint (`dateImprint`, `dateMenu: 'submenu'`), images d'extinction, mise en page des
  looks ; avec des films, `buildGr3xImageControls` → `buildGr3xLookMenuResearch` → couche ADJ.
- Le mode pellicule n'existe que dans les formes de test (`features.filmRoll`, chaîne de formes
  jusqu'à `name2`) ; aucune sonde active dans `name2` (journaux et horloges de diagnostic retirés
  depuis T16-CLO1 / T19-CARD3).
- Dépendances : le démarrage et l'avance du rouleau passent par l'étage Date Imprint (crochet
  d'exposition) et le menu ajouté de GR Mod (`installGr3xMenuAdditions`) : le mode pellicule exige
  Date Imprint. Les codes de film ne connaissent que les looks 11 à 22 (les films de GR Mod donnent
  FLM / FILM). Jamais construit ni émulé avec des films de GR Mod : à vérifier (sites communs).
- Nom chinois simplifié de Film Roll Mode : 底片模式, 底 absent des textes zh-CN du boîtier (présent
  en zh-TW) ; les polices chinoises sont celles du GR IV, mais seuls 晕 / 暈 sont vérifiés
  (`GR3X_FONT_VERIFIED_CHARS`) : à vérifier sur le boîtier, langue 简体中文.

### Intégration, étape 1 : le moteur (T23)

- Décisions de l'utilisateur (2026-11-01) : un champ de 4 caractères par film (fichiers sur les 4,
  dossier sur les 3 premiers) ; le retrait de la vidéo est une option séparée ; moteur d'abord.
- `core/src/fw/gr3x/adj.ts` : options `filmMode: { codes }` (codes par look 64 à 127, A-Z / 0-9) et
  `noMovie`. Avec `filmMode`, la forme effective est `name2` si `noMovie`, sinon `film` (= `name2`
  sans la partie vidéo ni l'onglet ; les lignes restent dans le menu C, icône cartouche de Film
  Advance quand même). Les éléments vidéo (onglet masqué, mode bloqué, lignes, fonctions Fn, touche
  renommée) dépendent de `noMovie` et marchent aussi sans mode pellicule.
- Codes des films : dossier `folderName` (3 premiers caractères) et préfixe des fichiers (4).
- Avec des films, c'est la couche Image Control (round 10) qui installe le garde-fou : elle reçoit
  maintenant `filmRollRecall` (`recallAfter`), sans quoi le build échouait.
- Recette (`ratio-recipe.ts`) : `filmMode` (codes) et `noMovie` inscrits et relus, pour que
  l'application reconnaisse ses propres fichiers (inspection par reconstruction).
- `core/src/app/engine.ts` : `BuildOptions.filmMode: { codes: { CY: 'PORT', ... } }` et `noMovie` ;
  le mode pellicule ajoute l'étage Date Imprint ; exigent un round 10 complet.
- Vérifié : builds avec 3 films (PORT, GOLD, un sans code) avec et sans `noMovie` : émulateur
  (préfixes PORT / GOLD / FILM, noms de dossier, tout le reste), garde-fou, inspection par l'Engine ;
  T21-TAB1 et T19-CARD3 reconstruits identiques, T22-NAME2 de même comportement (ordre d'ajout du
  code changé) ; tests d'équivalence GR III / IIIx et round 6 passés ; `npm test` : seuls les 5
  échecs des fichiers privés absents.

### Intégration, étape 2 : l'application (2026-11-01)

- `ui/src/store.ts` : état `filmMode`, `noMovie` (projet GR III), `code` par film (`SlotState`),
  sauvegardés dans `project-gr3.json` ; setters `setFilmMode`, `setNoMovie`, `setFilmCode` (majuscules,
  A-Z / 0-9, 4 au plus) ; `filmModeChoosable` (GR III / IIIx complet, nombre de films réglable) ; au
  build, `filmMode: { codes }` (codes complets des films construits) et `noMovie`, refus si un code
  est incomplet, lignes de confirmation (écriture sur carte).
- `ui/src/pages.tsx` : interrupteurs « Film mode » et « No movie » sous Date Imprint ; champ « Film
  code » dans chaque film quand le mode pellicule est actif (indication FILM, explication).
- `ui/src/i18n.ts` (anglais, chinois), `ui/src/components.tsx` (icônes bande de film et caméra barrée).
- Vérifié : typage et construction de l'interface ; coquille de développement (`shell/build.sh dev`)
  pilotée par Playwright : chargement du firmware 2.10, format 65:24, 2 films, les deux
  interrupteurs, code « por1 » devenu POR1, export dans un dossier ; le fichier exporté est reconnu
  par l'application et sa recette porte `filmMode` (64 : POR1), `noMovie`, round 10.
- Remarque : le mode pellicule ajoute l'étage Date Imprint (la ligne Date Imprint apparaît dans le
  menu du boîtier, sur Off), même si l'interrupteur Date imprint est éteint.

### Build de test T23 : mode pellicule tel que l'application le construit

- Construit par l'Engine (`buildFirmware`) comme l'application : 3 films (Portra, code PORT ; Gold,
  code GOLD ; Film 3 sans code, donc FILM / FLM), presets de test, format XPan, ADJ soft focus,
  `filmMode` et `noMovie`. Fichier identique octet pour octet au build contrôlé en émulation
  (`film_roll_check.py` complet avec les codes, `guard_probe.py`), reconnu par l'application.
- À vérifier sur le boîtier : films de GR Mod et mode pellicule ensemble (dossier `xxxPOR..`,
  fichiers `PORTnnnn.JPG`), onglet Mode pellicule, vidéo retirée, nom chinois 底片模式 (langue
  简体中文).
- T23b (2026-11-02) : demande de l'utilisateur : pouvoir couper Date Imprint depuis GR Mod tout en
  gardant le mode pellicule. Avec `filmMode` sans `dateStamp`, l'Engine construit l'étage Date Imprint
  (nécessaire au rouleau) avec `dateHidden` : la ligne Date Imprint (`0x020001a0`) est masquée par
  identifiant (impression toujours sur Off, invisible). Inscrit dans la recette. Vérifié en émulation
  (constructeur réel : ligne absente avec `dateHidden`, présente sans) ; garde-fou ; tests.
- Résultats T23b (2026-11-02), en cours : onglet photo sans ligne Date Imprint, films Portra, Gold et
  Film 3 dans Image Control ; mode U pellicule avec Portra : 1/xx, onglet Mode pellicule présent ;
  passage à Gold puis Film 3 : message de nouvelle pellicule à chaque fois, compteur à 1 ; photo P
  sans erreur ; en 简体中文, 底片模式 s'affiche entier (**le nom chinois n'a pas besoin de correction** :
  la police a le glyphe 底). Noms de dossiers et de fichiers : capture de l'utilisateur attendue.
- Résultats T23b, suite (capture de l'utilisateur) : `174POR12/PORT7175.JPG` (Portra),
  `175GOL12/GOLD7176.JPG` (Gold), `176FLM12/FILM7177.JPG` (Film 3, sans code), photo P
  `173RICOH/R0017178.JPG`, dans le dossier P d'avant le flash (dossier mémorisé conservé) ;
  numérotation continue. **Intégration à GR Mod (moteur, codes des films, retrait de la vidéo,
  Date Imprint masqué) : validée sur le boîtier.**

## Recentrage du point AF à l'extinction : analyse statique (2026-11-02)

Certitude : lu dans le code ; correspondance noms / champs : la liste de 1043 noms de réglages
(`0x53b4ec18`, « CommonTv,CommonAv,… ») est dans l'ordre exact des 1043 champs relevés par
`settings_layout_probe.py`.

- Position de la zone AF : **`StillFocusAreaCenter`, 8 octets à `+0x120`** (drapeau `+0x128`) ; mode
  de mise au point `StillFocus` `+0x11c`, `StillBackUpFocus` `+0x11e`.
- Mode Memory (écran `ModeMemoryController`) : cases `AfterReleaseModeMemory…` de `+0xaee` à `+0xb24`
  (Sv, Xv, **Focus `+0xaf2`**, FocusAssist, AeMode, FlashMode, WhiteBalance, StillMovie, Macro, Drive,
  AspectRatio, Crop, ImageControl, AdjCustom, …).
- Application : la fusion avec les valeurs d'usine `0x53246df8` se termine par `0x5324075c`, qui
  pour chaque case décochée recopie les valeurs d'usine des champs concernés. Case Focus décochée :
  `+0x11c`, `+0x11e`, `+0x4fc`, `+0x4fe` (modes de mise au point photo et vidéo) **mais pas la
  position de la zone AF `+0x120`** : le boîtier garde toujours le point AF.
- La fusion est appelée au chargement des réglages à l'allumage (`0x5324b284`, en `0x5324b388` et
  `0x5324b3dc`) et à « Save Settings » dans une BOX (`0x5324b760`, en `0x5324b7a8`).
- Mise en œuvre possible : au chargement seulement (pas à Save Settings), recopier les 8 octets
  d'usine de `+0x120` (enregistrement d'usine `0x532406fc()`) dans l'enregistrement en cours. Effet :
  à chaque allumage, point AF au centre, en P comme en U (la BOX garde son propre point jusqu'au
  prochain rappel de mode).
- Décision de l'utilisateur : recentrage lié à la case Focus de Mode Memory ; test sur T23b.
- Précision : `0x53246df8` n'appelle `0x5324075c` (Mode Memory) que pour le mode 0 (`r2` = numéro de
  mode ; les BOX passent par `0x532419cc`) : Mode Memory ne vaut que pour P, Av, Tv, M, au
  chargement ; Save Settings dans une BOX n'est pas concerné. En U, la BOX garde son point AF.
- T24-AF1 (option `afReset`, Engine et recette ; l'application l'active pour tout build GR III
  complet) : la dernière instruction de la branche Focus décochée (`0x53240870`, `strh lr,[r4,r1]`)
  devient un saut vers : la même écriture, puis copie des 8 octets d'usine de `+0x120` (r3) vers
  l'enregistrement chargé (r4), retour en `0x53240874`. Vérifié en émulation (écriture d'origine,
  copie du point, registres conservés), garde-fou, inspection par l'Engine ; build = T23b + afReset.
- **Correction de l'utilisateur (2026-11-02)** : il ne veut pas lier le point AF à la case Focus
  (pas de retour du mode de mise au point à l'usine), mais **une case à part dans Mode Memory, entre
  Focus et Focus Peaking**, dont le nom dit la remise au centre. T24-AF1 abandonné (l'option
  `afReset` reste dans le moteur, l'application ne l'active plus).

### Écran Mode Memory : analyse statique

- Ligne « Memory » du menu C : identifiant `0x0200009b`, écran `ModeMemoryController` (table de
  méthodes `0x53b4d930`, démarrage `0x532070a8`).
- Au démarrage, 24 cases lues une par une (fonctions `0x53206da8` à `0x53207088`, getters des champs
  `+0xaee…` de UserDataModel) dans les octets `+0x174` à `+0x18b` de l'écran, puis `0x53206a30`
  remplit la liste affichée (`+0x164` le widget, vecteur d'éléments de 0x28 octets en `+0x168` /
  `+0x16c`, chacun avec ses pointeurs de méthode de dessin et d'action).
- À poursuivre : construction des éléments (ordre, textes), bascule d'une case, écriture des cases
  à la sortie ; un octet de réglage libre pour la nouvelle case (candidat `0x905`, à vérifier).
- Décisions de l'utilisateur : case « Point AF », cochée = point gardé (comme les autres cases),
  décochée = point AF au centre à l'allumage ; par défaut cochée (comportement actuel).
- Table des éléments de Mode Memory : **24 éléments de 0x28 octets à `0x53b4d550`** (recopiés par
  `0x53207348`, bornes `movw/movt r4,#0x53b4d550` et `add r5,r4,#0x3c0`) : `{ numéro, texte, fn1
  (dessin de la coche : icône 0x10f cochée / 0x10e), fn2 (bascule de l'octet d'état de l'écran et
  redessin de la ligne dont le numéro correspond), fn3 (écriture dans le réglage par le setter de
  UserDataModel), visibilité facultative }` (pointeurs de méthode). Numéro 2 = Focus (texte 0x2a,
  état `+0x176`), numéro 3 = Focus Peaking (0x4d). État lu à l'ouverture (`0x532070a8`, puis
  `b 0x53206a30` en `0x532071f8` qui remplit la liste).
- Nom de la case dans les 21 langues : la partie « point AF » du texte natif 0x211 (« AF Point+Focus »,
  « Point AF+mise au pt », 測距点, 对焦点 …) : tous les caractères existent.
- Réglage : octet `0x905` (bourrage, même profil que `0x906` / `0x907` validés), 0 = gardé (défaut),
  1 = centrer ; écrit dans l'enregistrement en cours et les sept stockés.

Plan T24-AF2 :
1. Table recopiée à 25 éléments, le nouveau (numéro 24, texte « Point AF ») inséré après Focus ;
   fn1, fn2, fn3 à nous (état dans un octet RAM libre de la zone des sondes) ; lecture du réglage à
   l'ouverture de l'écran (crochet sur `b 0x53206a30`).
2. À l'allumage, dans Mode Memory (`0x5324075c`, modes libres) : si `0x905` vaut 1, copie des 8
   octets d'usine de `+0x120` (le centre) ; le mode de mise au point reste réglé par la case Focus.

### Build de test T24-AF2 : case « Point AF » dans Mode Memory (2026-11-02)

Option `afPoint` (moteur, recette, Engine ; l'application l'envoie pour tout build GR III complet à
la place de `afReset`). Certitude : vérifié en émulation, à confirmer sur le boîtier.

- Table recopiée en fin d'image : 25 éléments, le nôtre (numéro 24, texte « Point AF » dans les
  21 langues) en 4e position, entre Focus et Focus Peaking. Patches : `0x53207350` / `0x53207354`
  (`movw/movt r4`, adresse de la copie) et `0x53207364` (`add r5,r4,#0x3e8`, 25 × 0x28).
- État de la case pendant l'écran : octet RAM `0x558043bc` (zone des sondes, 1 = cochée). Lu à
  l'ouverture (le saut `b 0x53206a30` de `0x532071f8` passe par notre lecture : cochée sauf si
  `+0x905` de l'enregistrement en cours vaut 1).
- fn1 dessine la coche (0x10f / 0x10e) ; fn2 bascule l'octet, retrouve la ligne n° 24 dans le
  vecteur `+0x168` / `+0x16c` et la redessine (`0x53394758` puis `0x533a8990`) ; fn3 écrit
  `état ^ 1` dans `+0x905` de l'enregistrement en cours et des sept enregistrements stockés.
- Allumage : `0x53240874` (`ldr r2,[fp,#-0x30]`, atteint que la case Focus soit cochée ou non)
  devient un saut vers : la même lecture, puis si `+0x905` vaut 1, copie des 8 octets d'usine de
  `+0x120` (r3) vers l'enregistrement chargé (r4) ; retour en `0x53240878`. r0, r1, ip sont libres
  à cet endroit (rechargés par le bloc suivant).
- Contrôles : `film_roll_check.py` section 41 (table, textes, dessin, bascule à toutes les places,
  écriture avec et sans enregistrement en cours, lecture pour 0 / 1 / 2 / 255, allumage pour 0 / 1 /
  2 avec registres conservés), `guard_probe.py`, inspection par l'Engine (build identique à celui du
  moteur), test unitaire T24-AF2.
- **Testé sur le boîtier (2026-11-02)** : case « Point AF » entre Focus et Focus Peaking, cochée
  par défaut ; bascule et mémorisation correctes ; décochée, point AF au centre à l'allumage, mode de
  mise au point gardé ; cochée, point gardé ; mode pellicule intact.
- Découverte au test : **le recentrage vaut aussi en U** (contrôle : case cochée, U garde son point
  à l'allumage). La fusion Mode Memory s'applique donc à l'enregistrement de travail chargé à
  l'allumage quel que soit le mode, U compris (la précision « mode 0 seulement » plus haut désigne
  l'enregistrement de travail, pas le mode P). Décision de l'utilisateur : garder ainsi (case
  décochée = centre à chaque allumage, dans tous les modes).


## BOX supplémentaires : analyse statique (2026-11-02)

Certitude : lu dans le code (désassemblage), non testé.

- **Objet UserDataModel (`0x55063f30`)** : `+0` pointeur de l'octet de mode, `+4` enregistrement en
  cours, **`+8` à `+0x20` les 7 copies stockées** (copie 0 = réglages du boîtier, copies 1 à 6 =
  BOX1 à BOX6), **`+0x24` l'enregistrement d'usine** (construit au premier appel de `0x532406fc`,
  gardé en RAM, jamais sauvegardé). Les fonctions natives refusent l'index 7 (`cmp r1,#7` en
  `0x5324b760` Save Settings et `0x5327a110` remise à zéro d'une BOX).
- **Défaut trouvé dans notre code** : deux boucles écrivent dans les index 0 à 7 au lieu de 0 à 6,
  donc aussi dans l'enregistrement d'usine : dossier P (`0x906`, T22-NAME2) et case Point AF
  (`0x905`, T24-AF2). Effet limité (l'enregistrement d'usine est reconstruit à chaque allumage et
  la fusion ne recopie que des champs nommés), mais à corriger : borne 6 au prochain build.
- **Stockage** : fichiers `APData%02d.bin` (format `0x54056268`) par l'objet AppData
  (`[0x53828014()+8]`) : écriture `0x53826c54(objet, id, taille, données)`, taille `0x538270bc`,
  lecture `0x53827218`. Identifiants 0 à 11 seulement (`cmp r1,#0xb` en `0x53826bdc`, un octet
  d'état par identifiant en `+0x10`) : 0 octet de mode, 1 enregistrement en cours, 2 à 8 les
  7 copies (table `0x53b59200`), 9 noms des réglages (contrôle de version), 10 disposition des
  champs. Au démarrage, une disposition différente efface les réglages (« Invalid user FwUp!!!!!
  Clear UserData »).
- **Champs des BOX dans l'enregistrement** (ordre des 1043 noms) : `CustomSettingBox1..3` (BOX de
  U1, U2, U3) `+0x7e0`, `+0x7e2`, `+0x7e4` ; `CustomSettingBoxName1..6` 32 octets chacun de
  `+0x7e6` à `+0x8af` ; `CustomSettingBoxRegist1..6` `+0x8b2` à `+0x8bc`.
- **Écrans** : `UserModeBoxSelectController` (liste des BOX, format « BOX%1d: » `0x53b207c4`, un
  seul chiffre ; boucles de 6 lignes en `0x531d0408` et `0x531d1754`, machine à états `+0x15c`
  de 0 à 0xb) et `UserModeSelectDialController` (affectation à U1 à U3). Le nombre 6 y est écrit en
  dur à de nombreux endroits.
- **Accès indexés aux copies** : peu nombreux (`0x5324b780` Save Settings, `0x5327a130` remise à
  zéro, chargement `0x5324b284` par pointeur incrémenté, sauvegarde `0x5323f274`), ce qui rend
  possible le déplacement du tableau des copies.
- Notre mode pellicule suppose partout un mode de 1 à 6.

Pistes :
- A. **Vraies BOX supplémentaires** (par exemple 12 ou 20) : tableau des copies déplacé et agrandi,
  enregistrements alloués au démarrage, fichiers à nous pour les BOX 7 et plus (identifiants du
  stockage limités à 11), noms hors de l'enregistrement (14 × 32 octets > 253 octets libres),
  écrans de liste refaits (pages, deux chiffres), bornes du mode pellicule. Chantier important et
  sensible (fichiers de réglages en mémoire interne).
- B. **Accès rapide aux 6 BOX** : une fonction Fn « BOX suivante » qui change la BOX du mode U en
  cours (U3 parcourt BOX1 à BOX6 sans passer par le menu). Petit chantier, 6 rouleaux au plus.
- Décision de l'utilisateur (2026-11-02) : la voie B (fonction Fn « BOX suivante », plan T25-BOX1)
  est retenue mais **mise en attente** ; priorité aux réglages ADJ. La correction des boucles 0..7
  reste à faire au prochain build.

### Build V1-RC1 : correction des boucles 0..7 (2026-11-02)

- Dossier des photos P (`0x906`) et case Point AF (`0x905`) : écriture dans l'enregistrement en
  cours et les sept copies stockées (index 0 à 6) ; l'enregistrement d'usine (index 7, `+0x24`)
  n'est plus touché. L'émulateur le vérifie désormais (il échoue sur T24-AF2, passe sur V1-RC1).
- Build V1-RC1 = T24-AF2 corrigé, candidat à la v1 « GR Mod Film ». À tester sur le boîtier.
- Test de V1-RC1 sur le boîtier : en P, Point AF décoché recentre ; **en U, le point n'est plus
  recentré**. Lecture du code : au démarrage, la fusion `0x53246df8` choisit en `0x5324b154`
  Mode Memory complet (`0x5324075c`) pour le mode 0 et la fusion réduite des BOX (`0x532419cc`,
  quelques champs vidéo et de mise au point, pas `+0x120`) pour un mode U. V1-RC1 suit donc le code.
  Le recentrage en U de T24-AF2 venait très probablement de l'écriture de `0x905 = 1` dans
  l'enregistrement d'usine (seule différence), par un chemin non identifié (certitude : probable).
- Les cases natives de Mode Memory sont écrites dans l'enregistrement de travail et les 7 copies
  (setters `0x53243a98` et suivants) : réglage global.

### Build V1-RC2 : case « Appliquer en U » dans Mode Memory (2026-11-02)

Demande de l'utilisateur : que Mode Memory puisse s'appliquer aussi aux modes U. Option `memoryU`
(avec `afPoint`), moteur, recette, Engine, envoyée par l'application.

- Case n° 25 en dernière position de Mode Memory (table recopiée à 26 éléments, fin
  `add r5,r4,#0x410`, mot 0xe2845e41), nom en 21 langues (« Appliquer en U », « Apply to U modes »,
  在U中应用 …, caractères tous présents dans le boîtier). Décochée par défaut.
- Réglage : octet libre `0x943` (aucun accès exact du firmware par un enregistrement, mot lu en
  `+0x940` par un relevé de débogage, recopié au rappel), 1 = appliquer en U, écrit dans
  l'enregistrement de travail et les 7 copies. État pendant l'écran : `0x558043bd`.
- Aiguillage `0x5324b154` (`cmp r7,#0`) remplacé par un saut : Mode Memory complet si mode 0, ou si
  mode 1 à 6 **et** enregistrement fusionné = enregistrement de travail (`[r6,#4]`) **et** `0x943`
  vaut 1 ; sinon la fusion réduite des BOX. Les copies stockées (fusionnées au démarrage et à Save
  Settings avec leur numéro) ne sont jamais concernées.
- Contrôles : `film_roll_check.py` section 41 étendue (table de 26, textes, dessin, bascule,
  écriture, lecture des deux cases, aiguillage pour les modes 0 à 8, 0x943 = 0 / 1 / 2,
  enregistrement de travail ou copie, registres conservés), garde-fou, Engine (identique), tests.
- **V1-RC2 testé sur le boîtier : ouvrir Mode Memory éteint le GR III.** Cause (lu dans le code,
  certitude forte) : la préparation de la liste `0x532067dc` (appelée en `0x532074e8`) remplit un
  tableau de **24 octets** sur la pile (type de vue 0x2a par ligne) et le passe à `0x53394610(liste,
  types, nombre de lignes, 0x3a)`, qui crée une vue par octet (`0x533ad7f0`, types 0 à 0x31 ; un autre
  type part sur une assertion `0x533ade50`, le boîtier s'éteint). Au-delà de 24 lignes, les types
  sont lus dans la valeur de protection de la pile : avec 25 (T24-AF2, V1-RC1), un octet, sans doute
  0 (type valide, d'où aucun symptôme) ; avec 26, un octet quelconque, d'où l'arrêt.

### Build V1-RC3 : la liste de Mode Memory au-delà de 24 lignes (2026-11-02)

- L'appel `bl 0x532067dc` en `0x532074e8` est remplacé par le nôtre : tableau de 32 types 0x2a
  sur la pile, nombre de lignes plafonné à 32, même appel `0x53394610`. Corrige aussi la 25e ligne
  de T24-AF2 et V1-RC1.
- Contrôle d'émulation : appel patché, types transmis pour 0, 1, 24, 25, 26, 32 et 40 lignes,
  registres conservés. Garde-fou, Engine (identique), tests.
- **V1-RC3 testé sur le boîtier (2026-11-02)** : Mode Memory s'ouvre, « Appliquer en U » en dernière
  ligne, décochée ; décochée, U garde son point AF ; cochée (Point AF décoché), U revient au centre à
  l'allumage ; rappel de la BOX par la molette intact ; mode pellicule intact. Candidat retenu pour
  la v1 « GR Mod Film ».

## Liste v2 (après la 0.9.0)

- **Memory for U** (jamais construit ; à ne pas confondre avec la case « Apply to U modes », livrée en
  0.9.0) : une deuxième ligne de menu ouvrant Mode Memory avec un jeu de cases propre aux
  modes U (bits dans des octets libres à vérifier ; `0x806`, `0x84a`, `0x88e` sont pris par les lignes Hold depuis la 0.9.3, `0x943` par Apply to U ; écran réutilisé
  avec un octet de mode ; fusion en U avec échange temporaire des 24 octets de cases). 3 à 5 builds.
- ~~**BOX suivante**~~ (fonction Fn, plan T25-BOX1) : abandonnée le 2026-11-09.
- Réglages ADJ supplémentaires, Image Control custom supplémentaires, palier de crop 40 mm.
- **Bogue (moyen, non traité)** : avec No movie, le bouton Wireless affiche encore au démarrage
  l'icône de bascule photo / vidéo (signalé le 2026-11-02). **Retiré le 2026-11-09** (décision de
  l'utilisateur : purement esthétique, hors 0.9.3).
- ~~**Touche WB dans Fn Button Settings**~~ : fait le 2026-11-02 (build WB-RC1, voir « Touche WB »
  plus bas), à valider sur le boîtier.

## Publication GR Mod Film 0.9.0 (2026-11-02)

- Nom « GR Mod Film » : fenêtre, messages, `GR Mod Film.app` (identifiant
  `io.github.rollk2.grmodfilm`), `GRModFilm.exe`, `grmod-film` (Linux), page d'accueil avec la mention
  « based on GR Mod by Maxwooow (GPL-2.0) ». Dossier de données propre (`GRModFilm`, `grmod-film`) :
  cohabite avec GR Mod. Version 0.9.0.
- Mises à jour coupées (`filmEdition` dans `shell/updates.go`) ; le menu « ? » ouvre la page des
  releases de rollk2/Ricoh-GRModFilm (dépôt renommé le 2026-11-02) à la place de « Check for updates ».
- README : section GR Mod Film en tête. Workflow `.github/workflows/release.yml` : un tag `vX.Y.Z`
  (égal à la version de package.json) lance les tests Go, construit l'interface, les programmes
  Linux, Windows et Mac (signé ad hoc par rcodesign), et publie la release.
- Vérifié ici : tests Go, typage, builds Linux et Windows, application lancée (titre, accueil, menu,
  aucune requête de mise à jour vers l'extérieur), firmware construit par l'application reconnu
  (recette : filmMode, noMovie, dateHidden, afPoint, memoryU). Non vérifiable ici : build Mac
  (outils externes), à valider par le workflow puis sur le Mac de l'utilisateur.

### Build V1-RC4 : retours du test de l'application Mac (2026-11-02)

Retours : Still/Movie visible dans Mode Memory (avec No movie) ; multi-exposition perdue après
l'allumage en U avec « Appliquer en U » coché ; point AF recentré à l'allumage mais rechargé depuis
la BOX au rappel par la molette.

- Cause de la multi-exposition perdue (certitude forte, confirmée par l'utilisateur : case cochée,
  constaté après allumage) : Mode Memory en U remet à l'usine les cases décochées, dont Drive
  (`+0x472`) ; le mode pellicule ne force la multi-exposition qu'au rappel d'un U et à la ligne Film
  Roll Mode.
- Allumage en U (aiguillage `0x5324b154`) : Mode Memory est maintenant **appelé**
  (`0x5324075c(UserDataModel, enregistrement)`) puis, si la BOX est en mode pellicule, Drive = 3 et
  Save Interim Images = 0 sont remis ; sortie par une copie de l'épilogue de la fusion
  (`sub sp,fp,#0x1c ; ldm sp,{r4-r7,fp,sp,pc}`, mots bruts 0xe24bd01c 0xe89da8f0, la fusion ne
  sortant jamais par un `ldm ... pc` natif).
- Rappel d'un U par la molette (décision de l'utilisateur : Mode Memory entier au rappel) : le
  crochet de rappel du garde-fou appelle `memoryURecall` (Mode Memory sur l'enregistrement de
  travail si `0x943` = 1, mode 1 à 6) puis le rappel du mode pellicule, qui reforce la multi-exposition.
- Still/Movie (élément n° 8, texte 0x5f) masqué dans Mode Memory avec No movie : méthode de
  visibilité `+0x20` vers une fonction qui renvoie 0 (même mécanisme que HDF, `0x532064b4`).
- Contrôles : section 41 étendue (allumage : modes 0 à 8, `0x943`, enregistrement de travail ou copie,
  BOX en mode pellicule ou non, épilogue et registres ; rappel : 36 cas ; Still/Movie), garde-fou,
  Engine (identique), tests.
- **V1-RC4 testé sur le boîtier (2026-11-02)** : Still/Movie absent de Mode Memory ; à l'allumage
  en U, multi-exposition active et point AF au centre ; U3 → U2 → U3, idem.

### Build V1-RC5 : Mode Memory n'agit pas sur le film, le format et Drive d'une BOX pellicule

Demande de l'utilisateur : en mode pellicule, Image Control, Drive et Aspect Ratio de Mode Memory
ne doivent pas avoir d'effet.
- Cases de Mode Memory (lues dans l'enregistrement de travail) : Drive `+0xb04`, Aspect Ratio
  `+0xb0a`, Image Control `+0xb0e` (1 = mémorisé ; noms `AfterReleaseModeMemory…`, n° 1026, 1029, 1031).
- Dans les deux appels de Mode Memory en U (allumage, rappel), si la BOX a Film Roll Mode sur On :
  les trois cases sont mises à 1 le temps de l'appel puis remises (valeurs gardées dans un registre).
  Crop n'est pas concerné (non demandé).
- Contrôles : section 41 (cases à 1 pendant l'appel pour une BOX pellicule, inchangées sinon,
  rendues après), garde-fou, Engine (identique), tests.
- **V1-RC5 testé sur le boîtier (2026-11-02)** : BOX pellicule intacte (film, format,
  multi-exposition) à l'allumage et au rappel avec les trois cases décochées ; P remis à l'usine
  comme prévu. Candidat retenu pour la 0.9.0.

## Standard masquable (0.9.1, build V1-RC6, 2026-11-02)

Demande de l'utilisateur : pouvoir masquer Standard dans l'ordre des Image Control.
- Pourquoi c'était interdit (GR Mod) : Standard (11) est la valeur de repli du garde-fou (look
  inconnu ou masqué en usage → 11, au démarrage, à l'extinction et au rappel) et la valeur d'usine
  (Mode Memory, Reset Settings, BOX vide).
- Règle 0.9.1 : tant que Standard est visible, il reste le repli (les firmwares existants se
  reconstruisent octet pour octet ; vérifié sur V1-RC5). Standard masqué : le repli est le premier
  look **du boîtier** visible dans l'ordre (photo) et le premier visible de la liste vidéo (vidéo) ;
  jamais un film (le garde-fou change l'octet du look sans charger les paramètres propres d'un film).
  Au moins un look de la liste vidéo doit rester visible (moteur et application).
- Rappel d'un U avec Standard masqué : le garde-fou repasse après le code ajouté (Mode Memory peut
  redonner Standard).
- Test V1-RC6 sur le boîtier : ordre et masquage corrects ; U (Appliquer en U, Image Control
  décoché) retombe bien sur Monotone ; **Reset Settings en P** laissait « Standard » écrit dans le
  menu (look 11 masqué, garde-fou pas encore passé).
- V1-RC7 : Reset Settings (`0x5327a060`) copie les valeurs d'usine dans l'enregistrement de travail
  (look 11 en `0x5326cf5c`) puis l'envoie aux valeurs en direct en `0x5327a0b4`
  (`bl 0x532750f8`, r5 UserDataModel) ; quand Standard est masqué, `mov r0,r5` en `0x5327a0b0`
  devient un saut vers le garde-fou sur l'enregistrement de travail, puis l'envoi. Vérifié par
  `guard_probe.py` (32 cas, registres, copies stockées intactes) ; sans Standard masqué, rien
  n'est installé (V1-RC5 reconstruit à l'identique).
- Contrôles : `guard_probe.py` (repli calculé depuis l'ordre), `look_layout_probe.py`,
  `film_roll_check.py` sur un build avec Standard, Soft Monotone, Hard Monotone et Hi-Contrast B&W
  masqués (repli Monotone) ; tests unitaires (repli, validation, build par l'Engine reconnu).
- **V1-RC7 testé sur le boîtier (2026-11-02)** : Reset Settings en P avec Standard masqué → la ligne
  Image Control affiche Monotone tout de suite. Candidat retenu pour la 0.9.1.

## Correctif 0.9.2 : date incrustée alors qu'elle est désactivée (2026-11-02)

- Symptôme (boîtier, 0.9.1) : avec le mode pellicule et sans « Date stamp » dans GR Mod Film, la
  date s'incruste quand même.
- Cause (certaine) : sans date proposée (`dateHidden`), l'étape date est construite quand même, car
  le code du rouleau tourne dans son crochet d'exposition (`installGr3xExposureOrientation`). Seule la
  ligne de menu était masquée (`adj.ts`, `GR3X_DATE_MENU_ID`). Le module lit toujours l'octet de
  réglage `0x9a2` de l'enregistrement : une date activée auparavant (GR Mod, firmware précédent)
  reste active et ne peut plus être coupée, la ligne étant masquée.
- Correctif : `installGr3xDateImprintStage(..., off)` ; avec `dateHidden`, le contexte du module
  contient le décalage `0xffff` (`GR3X_DATE_OFF`) au lieu de `0x9a2`. Le module
  (`tools/datestamp/datestamp.c`, `k->offset >= 0x1000`) revient alors avant son premier appel,
  quel que soit l'octet. L'étape et le crochet d'exposition restent en place (compteur intact).
  Sans `dateHidden`, les octets du firmware ne changent pas.
- Preuve : `film_roll_check.py` vérifie le mot du contexte et exécute le module avec l'octet `0x9a2`
  à 1, 3 et 7 : avec la date masquée, aucun appel (retour immédiat, pile rendue) ; avec le décalage
  `0x9a2`, l'appel de la plateforme est bien atteint (contrôle de la sonde). Le build 0.9.1 (V1-RC6
  et suivants) échoue à ce contrôle, le build corrigé le passe ; idem build avec date proposée.

## Touche WB dans Fn Button Settings (2026-11-02, build WB-RC1)

Demande : rendre la touche WB réglable dans Fn Button Settings. Tout est statique puis vérifié en
émulateur (`tools/gr3x/wb_button_probe.py`), pas encore sur le boîtier.

### Ce que fait la touche WB dans le firmware (certitude : lu dans le code, vérifié en émulation)

- Les touches de prise de vue sont des méthodes de `CaptureReadySwitchFunctionModel` (table de
  méthodes `0x53b5bfd0`) : + 0x4c Fn (`0x5329e020`, réglage `0x922`, identifiant de touche 0x2e),
  + 0x60 ISO (`0x5329e200`, `0x924`, 0xb), + 0x64 Drive (`0x5329e5b4`, `0x926`, 0xc), + 0x84
  Movie/Wireless (`GetEventSwitchWlan` `0x53299f08`), + 0x58 et + 0x5c les deux autres directions
  du pavé.
- Les quatre directions déplacent le collimateur quand « 4-way Controller Action » le demande
  (`0x532a441c` vrai) : événements 0xab (90°), 0xac (270°), 0xad (180°, ISO), 0xae (0°, Drive),
  action commune `0x53226f0c`.
- **La touche WB est la méthode + 0x5c (`0x53296694`)** : sur un appui (r2 = 0), après des
  contrôles « appareil occupé » (`0x53237328`, `0x53236f38`, `0x53236f30`, `0x532374e0`,
  `0x532380ac` sur le modèle `0x5320b19c`, `0x532a88a0` sur `0x5320b61c`, et le type des valeurs en
  direct `0x535493ac(*0x53525d5c())` ≠ 2), elle publie l'événement 0x93 en `0x532969e8` ;
  l'action globale de 0x93 (`0x53226804`) ouvre `0x0200004e`, le `WhiteBalanceController`
  (constructeur `0x531c05f0`, chaîne `Controller/WhiteBalanceController.cpp`). Elle n'a aucun
  réglage. Son identifiant de touche (celui du déplacement du collimateur) est 0xa.
- Les autres touches appellent `GetEventCustomize` (`0x5329bcc8(this, &événements, f, appui,
  [sp] = touche)`) avec la fonction lue dans l'enregistrement, pour tous les appuis (y compris
  maintien et relâchement) hors déplacement du collimateur. Un événement se publie par
  `0x53207c8c(tmp, code, 0, 0)`, `0x53200594(liste, tmp)`, `0x53207c98(tmp)`.

### L'écran Fn Button Setting

- Contrôleur `0x020000d1` (constructeur `0x531c9774`, titre 0x1b5), liste de 8 lignes : mise en
  place `0x531c9528` (8 lignes de type 0x22, `0x53394610(liste, types, 8, 0x3a)`), table
  `0x53b40f00` de 8 couples { genre, texte } (Fn 0x1b7, ISO 0x1bd, Drive 0x1bf, Movie/Wireless
  0x1c1, Hold 0x1c3, Focus 0x28, Keep AE Lock 0x1c5, One Push AE 0x1cb), lue en `0x531c923c`
  (ouverture : genre → `0x020000d2` + genre), `0x531c99c4` (valeurs : boucle `cmp r4,#8`, genres
  0 à 4 par `0x531c97f0`, icône `0x53293e6c(modèle, f)`) et `0x531c9adc` (aide). Touche répétée :
  arrêt sur la dernière ligne (`cmp r0,#7` en `0x531c91c4`).
- Les listes des lignes sont toutes le contrôleur `0x531be784` (vecteur des fonctions en + 0x1a4),
  enregistrements de liste 70 à 77 ; celui d'ISO (71) : nombre `0x531b3be8`, dessin `0x531b57b0`.

### Le build WB-RC1 (`wbButton`, avec le mode pellicule seulement)

- Réglage : octet libre **`0xabb`** de l'enregistrement (bourrage, aucun accès exact ; seul un
  relevé de débogage lit le mot `+0xab8`). Il suit la BOX comme le reste de l'enregistrement ; 0
  (valeur d'usine) = White Balance, 44 = Off, sinon la fonction (au delà de 44 : White Balance).
  `0x93b` a été écarté : un `str` de mot en `+0x938` (`0x53461fe0`) l'écraserait.
- Fonction 44 « White Balance » ajoutée à la liste de toutes les touches (texte 0x94 de l'appareil,
  icône 213, celle d'Auto WB) : elle ouvre la balance des blancs après les mêmes contrôles que la
  touche WB (`wbOpen`), depuis `GetEventCustomize` (appui seulement) et `GetEventSwitchWlan`.
  Le filet des fonctions inconnues devient : 43 et au delà de 44 lus comme Off.
- Touche WB : son objet est noté à l'entrée (`0x55804390`, mot de la sonde des touches, inutilisé
  dans la forme publiée) ; à la place de 0x93, une autre fonction passe par `GetEventCustomize`
  (l'objet, une copie des événements qui tient une référence, f, 0, touche 0xa) puis la suite
  normale ; maintien et relâchement (r2 ≠ 0) vont aussi à `GetEventCustomize` hors déplacement du
  collimateur, comme pour la touche ISO (pour Enable AF, AE Lock).
- Écran : neuvième ligne « WB Button » (genre 8) : table recopiée, mise en place à 9 lignes,
  ouverture de `0x020001c0` (identifiant libre), valeur (icône de la fonction), aide comme les
  lignes 5 à 7, dernière ligne 8. Liste : enregistrement propre (celui d'ISO avec notre set et
  is-current), contrôleur et touches de `0x020000d2`.
- Nom de la ligne : dans chaque langue, le « ISO Button » de l'appareil avec WB à la place d'ISO
  (chinois : 白平衡按鈕 / 白平衡按钮, caractères de l'appareil).
- Vérifié en émulateur (`wb_button_probe.py`, 9 contre-épreuves détectées) ; `film_roll_check.py`
  et `guard_probe.py` repassés ; sans `wbButton`, les fichiers sont identiques à l'octet près.
  L'application envoie `wbButton` avec le mode pellicule.
- **À vérifier sur le boîtier** : la ligne « WB Button » en bas de Fn Button Setting (défilement
  jusqu'à la 9e ligne) ; WB par défaut ouvre toujours la balance des blancs ; une autre fonction
  (ISO, Film Advance, Enable AF) sur la touche WB ; White Balance sur Fn ; mode « 4-way Controller
  Action » ; persistance après extinction et dans une BOX.

### Résultats sur le boîtier (WB-RC1, 2026-11-03)

- Tout validé par l'utilisateur : ligne WB Button, fonctions sur la touche WB, White Balance sur
  une autre touche, persistance. La date n'est plus incrustée en mode pellicule (correctif 0.9.2).
- Demandes : WB Button sous Drive Button ; la même chose pour la touche Macro (la fleur), sa ligne
  sous WB Button.

## Touche Macro dans Fn Button Settings (2026-11-03, build WB-RC2)

- La touche Macro est le haut du pavé : méthode + 0x58 de `CaptureReadySwitchFunctionModel`,
  `0x532961e0` (identifiant de touche 9, déplacement du collimateur 0xab). Son comportement dépend
  du mode de mise au point (octet `+0xc6` de l'enregistrement, lu par `0x5326c5f8`) et du type
  d'appui : 0x71 (action `0x53226d1c` → `0x532b0a9c`, bascule Macro Mode) au relâchement d'un appui
  court (appui 4) dans le cas courant ; 0x4d / 0x4e (`0x532a43a8(état, 1 / 0)`) et 0x72 selon le
  mode ; mêmes contrôles « occupé » que la touche WB. Ligne de menu Macro Mode : texte 0xac,
  valeur `+0x110`, icônes 380 (Off) / 381 (On) par `0x53293760`.
- Choix (certitude : lu dans le code, vérifié en émulation) : Macro Mode reste entièrement le code
  de l'appareil ; une autre fonction fait jouer à la touche Macro le gestionnaire de la touche ISO
  (`0x5329e200`), qui envoie tous les appuis à `GetEventCustomize`, avec cette fonction et
  l'identifiant 9 : deux remplacements dans ce gestionnaire, l'appel du réglage (`0x5329e2f4`) et
  `mov r3,#0xb` (`0x5329e2f8`), qui lisent trois octets { actif, fonction, touche } en
  `0x55804394` (zone de la sonde des touches, à zéro au démarrage) pendant l'appel seulement. La
  touche ISO garde son réglage et son identifiant (vérifié).
- Fonction 45 « Macro Mode » (texte 0xac, icône 381) pour toutes les touches : appui court de la
  touche Macro (son gestionnaire natif avec l'appui 4). Octet `0xac5` (bourrage, seul le relevé de
  débogage lit le mot `+0xac4`) : 0 Macro Mode, 45 Off. Pour la touche WB, 45 est désormais la
  fonction Macro Mode (au delà de 45 : White Balance).
- Écran : Fn, ISO, Drive, **WB Button, Macro Button**, Movie/Wireless, Hold, Focus, Keep AE Lock,
  One Push AE (10 lignes). Nom « Macro Button » écrit pour chaque langue avec les caractères de
  l'appareil (Macro Mode et ISO Button de la même langue).
- Vérifié en émulateur (`wb_button_probe.py` : 64 cas de la touche Macro, la touche ISO intacte,
  20 contre-épreuves détectées ; `film_roll_check.py`, `guard_probe.py`) ; sans les options, fichiers
  identiques à l'octet près. L'application envoie `wbButton` et `macroButton` avec le mode pellicule.

## Publication GR Mod Film 0.9.2 (2026-11-03)

- Contenu : correctif de la date incrustée alors qu'elle est désactivée ; touches WB et Macro
  réglables dans Fn Button Settings (WB-RC2 validé sur le boîtier le 2026-11-03) ; outils de la
  spec développement / diptyque / grain (étapes 1 et 2, sans effet sur le firmware).
- Reste ouvert : l'icône photo / vidéo du bouton Wireless au démarrage (liste v2).

## Grain au déclenchement : le grain natif du boîtier (2026-11-03, build T-GRAIN1)

- Demande : du grain sur le JPEG à la prise de vue, réglable dans l'écran Fn de l'Image Control
  d'un film (intensité et taille). Remarque de l'utilisateur : le grain noir et blanc du boîtier
  ne ralentit pas le JPEG. Piste suivie avant le module logiciel de `tools/develop`.
- Le grain natif (Grain Effect, « Particle ») : réglage par look (Monotone, Soft, Hard,
  Hi-Contrast B&W) ; **Negative Film**, look couleur, a aussi le sien
  (`AfterReleaseStillImageControlNo0ParamNegativeFilmParticle`) sans ligne de menu. Valeur en
  direct à `+0x795` des valeurs de prise de vue (lecteur `0x53551634`).
- Étape de développement, paramètres du look (`0x536db7d8`, lecture du look en `0x536db7f8`,
  déjà adaptée par GR Mod qui rend un film comme Standard) : un cas par look (11 à 22) écrit des
  demi-mots en `+0x1e0 .. +0x1fe` du premier argument, fin commune `0x536db9c0`. **`+0x1f8` est le
  grain** : les looks 13 à 16 et Negative Film (22) y copient `+0x795` ; Standard et les autres y
  mettent 0. Pas de second paramètre de grain (taille) : `+0x1fa`, `+0x1fc`, `+0x1fe` servent à
  d'autres looks (Bleach Bypass, Retro, HDR Tone). Valeurs de Grain Effect : 0 off, puis 3, 2, 1
  pour « 1 », « 2 », « 3 ». Consommateur de `+0x1f8` non trouvé statiquement.
- Build de test T-GRAIN1 (`grainTest`, `grain-native.ts`) : à la fin commune, pour un film du
  build (look réel `+0x77c` = 64 + k), `+0x1f8` reçoit une valeur fixe : film 1 = 3 (faible),
  film 2 = 2 (moyen), film 3 = 1 (fort). Vérifié en émulateur (`grain_native_probe.py`, cas
  Standard et Monotone exécutés nativement, contre-épreuve détectée) ; sondes existantes repassées.
- À voir sur le boîtier : le grain apparaît-il sur les films couleur, quel aspect, quel temps de
  traitement ; ensuite seulement, la ligne Grain dans l'écran Fn (et la question de la taille, que
  le natif ne règle pas).
- **Résultat T-GRAIN1 sur le boîtier (2026-11-04) : aucun effet.** Le pipeline choisit aussi ses
  tables de traitement selon le look (descripteur `0x536dc0f4`, tables par look) : la valeur de
  `+0x1f8` ne suffit pas pour un look rendu comme Standard. Piste abandonnée ; retour au grain
  logiciel (`tools/develop`), plan validé.

## Grain logiciel, étape 1 : lignes Grain et Taille de l'écran Fn d'un film (2026-11-04, T-GRAIN2)

- Écran des paramètres (ImageControlDetailController, `halation-rows.ts`), en plus de Halation
  (genre 15) et Couleur (genre 10) : **Grain** sur le genre 12 (le filtre des looks noir et blanc,
  cinq positions ramenées à quatre pour un film : Off / 1 / 2 / 3 ; échelle de Grain Effect 0x39,
  icône 0x1de, nom = texte de l'appareil « Grain Effect » 0x133) et **Taille** sur le genre 8 (le
  Toning de Bleach Bypass, trois positions S / M / L ; échelle 0xd3, icône 0x1de, nom ajouté en 21
  langues, caractères de l'appareil). Adresses : genre 12 constructeur `0x531adf20` (getter
  `0x532c7520`, carte `0x531ac7a8`, échelle `0x531adf3c`, positions `0x531adf60`), position
  `0x531b0534`, texte `0x531af584`, icône `0x531af598`, réglage `0x531b0d64` ; genre 8 constructeur
  `0x531ada20` (carte `0x531ac654`, échelle `0x531ada3c`), position `0x531b04f4`, texte
  `0x531af3a4`, icône `0x531af3b8`, réglage `0x531b0db4` (natif `0x532c056c`, le réglage du Toning
  que l'écran utilise aussi pour Annuler).
- Rangement (round 10) : quartet haut de l'octet Toning des films (Bleach Bypass `+0x242` ...),
  dont le quartet bas reste l'état Halation (0..11) : bits 4..5 le grain, bits 6..7 la taille
  (0 moyenne, 1 fine, 2 grosse). Le setter du champ et la valeur en direct ne bornent pas l'octet
  (vérifié : `0x5325d3cc`). `films.c` compilé avec `-DGRAIN` (`GR3X_FILMS_MODULE_GRAIN`, sans
  l'option le module est identique à l'octet près) ; masque à 4 bits dans la note EXIF (Toning) et
  dans l'adaptateur du développement, qui met aussi le quartet haut dans les bits 20..23 du mot du
  look (`0x55804378`) pour l'étape 2 (le module de halation et la date ne lisent que les bits 0..17).
  Annuler remet l'octet entier (grain compris) par `0x532c056c`.
- Vérifié en émulateur : `halation_rows_probe.py` (11 660 cas avec le grain, contre-épreuves
  détectées), `films_r10_verify.py` (mot du look et note EXIF avec le quartet haut) ; sans l'option
  les deux sondes passent comme avant. Option `grain` (mode pellicule, round 10).
- **Résultat T-GRAIN2 sur le boîtier (2026-11-04)** : les deux dernières lignes visibles sont
  Clarity et Halation ; ni Grain, ni Taille (ni Couleur). Cause (certaine, lue puis vérifiée en
  émulation) : à l'ouverture, l'écran (`0x531afbe0`) fixe sa capacité de lignes à la plus longue
  liste des looks de l'appareil (colonnes 0 à 11 de chaque jeu, `cmp r4,#0xc` en `0x531afc30`,
  compte des lignes valides `0x531afab8`) : 10 ou 11 lignes ; la liste d'un film (colonnes 36,
  25, 14) était coupée. Correctif (T-GRAIN3) : en `0x531afc48`, pour un film, la capacité prend
  aussi la longueur de ses propres listes (jusqu'à 14 lignes avec le grain). Vérifié en émulateur
  (`halation_rows_probe.py` section 3b, contre-épreuve détectée).
- **Résultat T-GRAIN3 sur le boîtier : toujours rien.** Cause complète : l'écran est construit une
  seule fois (constructeur, `0x531afe38` appelle la mise en place `0x531afd44` → `0x531afbe0`)
  avec le look Standard (`+0x198` = 11, écrit en `0x531afe24`), puis gardé pour tous les looks ; le
  vrai look n'arrive qu'ensuite (`0x531acbe4`). Le test « est-ce un film » de T-GRAIN3 ne jouait
  donc jamais. Correctif (T-GRAIN4) : la capacité vaut toujours au moins la plus longue liste d'un
  film (14 lignes avec le grain), quel que soit le look et le mode à la construction ; pour un
  look plus court, la boucle d'affichage (`0x531affa0`) masque les lignes au delà (`0x531b0080`),
  comme pour les looks de l'appareil. Vérifié en émulateur (capacité 14 pour Standard comme pour
  un film, en photo comme en vidéo ; contre-épreuve détectée).
- **Résultat T-GRAIN4 sur le boîtier (2026-11-04) : les lignes Grain Effect et Grain Size
  s'affichent.** Étape 1 validée.

## Grain logiciel, étape 2 : le grain sur le JPEG (2026-11-04, T-GRAIN5)

- Module `tools/develop/jpeg_grain.c` (avec `grain.c`, la bibliothèque de l'étape 2 de la spec),
  compilé par `tools/develop/gen_jpeg_grain.py` en un bloc indépendant de l'adresse (9 112 octets,
  sans données, vérifié lié à deux adresses) → `core/src/fw/gr3x/grain-module.ts`, avec les
  quatre recettes de textures et deux profils calculés sur PC (couleur : archétype NEG400 de la
  spec ; noir et blanc : BW400 ; un film noir et blanc par la table du build, comme la date).
- Chaîne JPEG (`jpeg-stage.ts`) : Execute → halation → **grain** → date. Le module lit le mot du
  look (`0x55804378`) : bits 20..21 le Grain (0 off, 1..3 = intensité faible / profil / forte),
  22..23 la Taille (0 moyenne, 1 fine, 2 grosse). À chaque photo : textures faites dans le tas de
  l'appareil (650 770 octets + 525 312 de travail, rendus après), graine = empreinte FNV de 64
  échantillons de l'image (différente à chaque vue), grain sur l'image pleine et sur chacune des
  plus petites (pas de texture mis à l'échelle de la largeur : même taille de grain sur la photo),
  cache invalidé avant et nettoyé après. Image non reconnue, allocation refusée, Grain off : rien.
- Vérifié : `tools/develop/jpeg_grain_probe.py` (module du firmware dans Unicorn, 32 cas × 3
  images identiques au PC au bit près, cas « rien » et libérations) ; `tools/gr3x/grain_stage_probe.py`
  (chaîne, contexte, registres, suite vers la date) ; sondes existantes repassées.
- **Coût estimé** (émulateur) : textures 198 M instructions, puis 287 instructions par pixel :
  environ 7,3 G instructions pour 24 Mpx et ses aperçus, quelques secondes de traitement en plus
  par photo avec du grain (à mesurer sur le boîtier ; NEON non utilisé, piste d'accélération).
- L'application envoie `grain` avec le mode pellicule (Grain off par défaut sur chaque film).

## Grain : mesures de la série T-GRAIN5 et étiquette de diagnostic (2026-11-08, T-GRAIN5T)

- Série de 8 photos en pleine résolution (R0017259 à R0017266, ISO 100, f/2.8, même mur),
  prises dans l'ordre du protocole (confirmé par l'utilisateur) : Off, 1 M, 2 M, 3 M, 3 S, 3 L,
  Off, plus une photo. Écart type du passe haut de la luminance (rayon 1 / rayon 3) : Off 0,36 /
  0,94 ; 1 M 0,42 / 1,0 ; 2 M 0,6 / 1,5 ; 3 M 0,86 / 2,1 ; **3 S 0,41 / 1,0 (comme Off)** ;
  3 L 1,7 / 3,4 ; Off 0,42 / 1,0. Chroma en 3 L : 2,4 / 2,45, presque autant que la luminance :
  la part colorée du grain est trop forte (impression de bruit numérique).
- La référence PC (`tools/develop/host/grain_ref.c`, gris uniforme 6000 px, niveau 3) donne en S
  autant de grain qu'en M (écart type 3,81 contre 3,82, plus fin) : le module, identique au PC au
  bit près, aurait dû marquer la photo 3 S. **Le défaut est en amont** (valeur de taille gardée ou
  transmise), cause non trouvée en émulateur : les positions de l'écran, l'octet et le mot du look
  y sont justes.
- Diagnostic : option de test `grainTag`. Le module de la date (`datestamp.c -DGRAIN_TAG`,
  `GR3X_DATESTAMP_R10_GRAIN_CODE`) imprime, pour un film, le réglage tel que le module de grain l'a
  lu dans le mot du look (« G3 S » : Grain 0 à 3, Taille M / S / L), après le nom du film, ou seul
  en bas à droite si la date est éteinte ou masquée (dateHidden). Rien pour un look de l'appareil
  ou un mot sans bit de validité. Les autres modules de date restent identiques à l'octet.
  Vérifié : `tools/gr3x/grain_tag_probe.py` (table des 16 étiquettes, 36 cas film dessinés en bas
  à droite de l'image et de l'aperçu, vignette intacte, image différente pour chaque réglage,
  6 cas sans rien, registres gardés ; build avec date : date plus étiquette).
- **Résultat T-GRAIN5T sur le boîtier (2026-11-08, R0017274 à R0017280, ISO 200, 1/50).** Les
  7 étiquettes sont celles du protocole : G0 S, G1 M, G2 M, G3 M, G3 S, G3 L, G0 S (le Off garde
  la taille S réglée avant). La chaîne écran, octet Toning, mot du look, module est juste sur le
  boîtier. Écart type du passe haut de la luminance (rayon 1 / 3 / 8) dans les tons moyens
  (70 à 130) : G0 1,02 / 1,81 / 2,08 ; G1 M 1,18 / 2,12 / 2,53 ; G2 M 1,24 / 2,45 / 3,06 ;
  G3 M 1,51 / 3,16 / 4,01 ; **G3 S 1,84 / 3,42 / 4,09** ; G3 L 1,28 / 2,85 / 3,84 ; G0 0,94 /
  1,71 / 1,97. Chroma (Cb, rayon 3) : 0,58 sans grain, 1,97 en G3 M.
- Lecture : la taille S marque bien la photo cette fois (la plus forte au rayon 1). L'absence de
  grain en 3 S de la série T-GRAIN5 (même module) n'est pas reproduite et reste inexpliquée.
  Comme sur PC, les trois tailles ont la même énergie totale : L ne fait que déplacer le grain
  vers les grandes échelles, elle paraît donc moins granuleuse que M (à revoir dans T-GRAIN6 :
  un grain plus gros devrait aussi être plus visible). La part colorée reste forte (chroma
  environ 0,6 fois la luminance au rayon 3).

## Grain : T-GRAIN6, le profil argentique (2026-11-08)

- Profil couleur du JPEG (`gen_jpeg_grain.py`, plus l'archétype NEG400) : taille 2,0 (contre 1,4),
  octave grossière 65 % (contre 45 : grain en amas), chroma 8 (contre 25), courbe de tons centrée
  sur les gris moyens (bosse à 0,45, largeur 0,25, ombres 110, blancs 10). Noir et blanc : BW400
  en taille 2,2 et octave 65 %. `-DDIGITAL` redonne les profils de T-GRAIN5.
- Les quantités suivent la taille (`jpeg_grain.c`, idem `grain_ref.c`) : S 0,85, M 1, L 1,35. Un
  grain plus gros se voit donc plus, au lieu de garder la même énergie que M.
- Référence PC sur un recadrage de R0017274 (sans grain), en G3 M : chroma (Cb, rayon 3) 1,47
  avec T-GRAIN5, 0,75 avec T-GRAIN6 (0,64 sans grain) ; luminance au rayon 8 : 3,77 avec T-GRAIN5,
  4,13 avec T-GRAIN6 (G3 L 4,47).
- Vérifié : `jpeg_grain_probe.py` (module de 9 160 octets identique au PC au bit près, 32 cas,
  même coût), `grain_stage_probe.py`, `grain_tag_probe.py` sur le build T-GRAIN6 (avec étiquette).

## Grain : le réglage appliqué à l'encodage et non au déclenchement (2026-11-08, T-GRAIN6D)

- Constat de l'utilisateur (mode libre, Affichage immédiat Off) : deux photos prises l'une après
  l'autre avec deux réglages de grain différents reçoivent toutes les deux le dernier réglage,
  sauf si chaque photo est ouverte dans le viewer avant de changer le réglage. C'est la cause de
  la photo 3 S sans grain de la série T-GRAIN5.
- Hypothèse : le JPEG est encodé en différé, alors que les modules de la chaîne JPEG (halation,
  grain, étiquette, nom du film) lisent le mot du look `0x55804378`. Ce mot est réécrit par chaque
  passage du développement, visée et aperçu de l'écran Image Control compris. À l'encodage, il
  porte donc le réglage en cours, plus celui de la photo.
- Diagnostic (option `grainTag: 'diag'`) : file de réglages dans les mots remis à zéro au
  démarrage, `0x55804398` (octet 0 les expositions, octet 1 les encodages, octets 4 à 11 les huit
  dernières expositions : quartet Grain / Size, | 0x80 si le mot était valide). Le crochet
  d'exposition (`0x534322d8`) y dépose le quartet du mot du look, et chaque encodage reprend le
  plus ancien (module de la date `-DGRAIN_DIAG`). L'étiquette devient « G0 M  E3 S  05.04 » : le
  réglage lu à l'encodage, celui mis en file au déclenchement, puis les compteurs d'expositions et
  d'encodages avant cette photo. Le grain lui-même suit encore le mot du look (inchangé).
- Vérifié : `grain_tag_probe.py` (10 expositions en file, registres gardés, 4 encodages dont un
  sur file vide, image qui suit la valeur en file).
- **Résultat T-GRAIN6D sur le boîtier (2026-11-08, 5 photos, mode libre, Affichage immédiat Off).**
  Étiquettes : « G0 S E3 M 02.00 », « G0 S E0 S 02.01 », « G1 S E3 M 04.00 », « G1 S E0 S
  04.01 », « G3 L E3 M 07.00 » (la dernière prise avec ouverture du viewer).
  - Photo 1 : 2 expositions comptées avant son encodage. Sa vue suivante était déjà prise :
    **l'encodage d'une photo est en retard sur les déclenchements**.
  - Photo 1 : du grain visible alors que l'étiquette lit G0. Le grain lit le mot du look au début
    de l'encodage, la date à la fin, plusieurs secondes plus tard (grain lent). Entre les deux, le
    développement de la vue suivante a réécrit le mot. Le mot du look est global : il porte le
    réglage de la **dernière photo développée**, pas celui de la photo encodée.
  - Le compteur d'encodages revient à 0 (04.00, 07.00) alors que celui des expositions continue.
    Hypothèse : le crochet d'exposition et l'encodage tournent dans des contextes dont les
    caches ne sont pas cohérents (réécriture d'une ligne de cache périmée). Une file en RAM
    partagée n'est donc pas fiable : abandonnée comme correctif.
- Piste de correctif : lire le réglage dans la copie des réglages **propre à la photo**, celle que
  l'écrivain de la note constructeur lit pendant l'encodage (`r1`, octets `+0x77c` look et
  `+0x786` Toning, voir `films-r10.ts`, TONING_WRITER). À trouver : comment l'atteindre depuis
  `JpegEncodeMacroProcess::Execute` (`0x535047d4`).

## Grain : la copie des réglages propre à chaque photo (2026-11-08, recherche T-GRAIN6F)

- La note constructeur est écrite par `PentaxMakernoteEntryDataSetter` (vtable `0x53d31360`,
  typeinfo `0x53d3134c`). Sa méthode 8 (`0x53603f18`) prend l'enregistrement de la photo dans un
  objet source S (`[this+4]`) : octet 0 un index, puis un tableau de pointeurs
  (`0x535fc2f8` : `S[idx + 2]`), gardé en `[this+0x18]`. Le Toning de la note (`0x535c5e34`,
  appelé par `0x535c81c8` et `0x5362715c`) lit `+0x77c` et `+0x786` de cet enregistrement :
  c'est la copie des réglages de la photo, avec le quartet du grain.
- Cet enregistrement est celui de `SetShootingInfoResultBeforeExpose` (`0x534322d8`, `r2`) :
  l'année en `+0x944`, le mois et le jour en `+0x946` / `+0x947` (chaînes « ShootingInfo Buffer
  NULL / Over » : un tampon d'enregistrements, un par vue).
- Le constructeur EXIF (`0x535faa50`, appelé par `0x535cb48c` et `0x535fb720`) donne S aux
  setters. Le lien statique entre `JpegEncodeMacroProcess::Execute` et S n'est pas trouvé.
- Recherche sur le boîtier (option `grainTag: 'find'`, module `-DGRAIN_FIND`) : à l'encodage, le
  module de la date cherche, à deux pointeurs au plus du processus (`r0` d'Execute), de son
  argument (`r1`) et de la configuration (`[r1+8]`), un enregistrement daté du jour avec un look
  en `+0x77c` (pointeurs lus seulement entre `0x55000000` et `0x5fff0000`). Il imprime « r.ii.jj
  gs » : racine (0 processus, 1 argument, 2 configuration), mot ii de la racine, mot jj de ce qu'il
  désigne (99 : le mot de la racine est l'enregistrement), Grain et code de taille trouvés.
  Vérifié : `grain_tag_probe.py` (enregistrement direct et à un pointeur, image qui suit son
  Toning), `grain_stage_probe.py`.
- **Résultat T-GRAIN6F sur le boîtier (2026-11-08, R0017297 à R0017300, 4 vues rapides sans
  viewer : 3 M, Off, 3 L, 1 S).** Étiquettes G (mot du look global) : G3 L, G1 S, G1 S, G1 S
  (fausses). Enregistrements trouvés, sur chaque photo : « 1.02.13 », « 1.05.18 », « 1.14.13 »,
  avec Grain / Size 3 0, 0 1, 3 2, 1 1 : **exactement le protocole**. « 1.02.13 » = mot 2 de
  l'argument d'Execute (la configuration, `[r1+8]`), puis son mot 13 : **l'enregistrement de prise
  de vue de la photo est en configuration + 0x34** (certitude forte : 4 photos sur 4).

## Grain : le mot du look de la photo (2026-11-08, T-GRAIN7, correctif)

- Premier maillon de la chaîne JPEG (avant la halation) : `gr3xPhotoLookAsm` (image-control.ts)
  lit l'enregistrement en configuration + 0x34 (pointeur en RAM aligné, année `+0x944` entre 2000
  et 2099) et fabrique le mot comme l'adaptateur du développement (film 64 + k en 32 + k, Grain /
  Size en bits 20 à 23, niveau et blanc de la halation ; looks de l'appareil tels quels), sinon il
  recopie le mot du look global. Il le range en `0x558043a4` (`GR3X_PHOTO_WORD`, remis à zéro au
  démarrage), qui n'est écrit que par la chaîne d'encodage.
- La halation, le grain et la date (look, nom du film, étiquette) lisent ce mot au lieu du mot
  global `0x55804378` (qui reste celui du développement et du crochet d'exposition).
- Vérifié : `grain_stage_probe.py` (chaîne Execute, mot de la photo, halation, grain, date ;
  54 cas du mot : 7 looks × 7 Toning, 5 replis ; registres et drapeaux gardés),
  `grain_tag_probe.py` ; `npm test` (hors données privées du GR IV).
- **Résultat T-GRAIN7 sur le boîtier (2026-11-08, R0017301 à R0017304, 4 vues rapides, boîtier
  éteint au lieu du viewer) : étiquettes G3 M, G0 S, G3 L, G1 S, justes, grain conforme.** À
  l'extinction, le boîtier a mis plusieurs secondes à s'éteindre : il a fini d'encoder les 4 vues
  (le module logiciel). D'où la priorité au grain natif.
- Reste ouvert : l'orientation de l'empreinte vient toujours du crochet d'exposition (mot global),
  sujette au même décalage si le boîtier tourne entre deux vues rapides.

## Grain natif, deuxième essai : la granulation de l'étape JPEG (2026-11-08, T-GRAIN8)

- Chaîne « [Granulation] Short of work buffer(%d/%d). » (`0x53d5732c`) : fonction de granulation
  `0x5367ad3c` (tampon de travail, cache nettoyé : traitement matériel ou optimisé). Elle fait
  partie d'une passe d'effets `0x53680dbc` / `0x53680dc0`, qui enchaîne des effets selon une
  structure de demi-mots : `[0]` (`0x5367b540`), `[2]` (`0x5367c158`), **`[4]` la granulation**,
  `[6]`.
- Cette structure est remplie par `0x5350304c` depuis **l'enregistrement de prise de vue de la
  photo** (configuration `+0x34`, comme pour le correctif T-GRAIN7) : `+0x793` → `[0]`, `+0x794`
  → `[2]`, `+0x796` → `[6]`, **`+0x795` → `[4]`** (0 à 3). Appelée par deux processus de la même
  famille qu'Execute (`0x535032b4`, `0x535036cc`).
- Le développement (paramètres du look `0x536db7d8`) réécrit `+0x795` de l'enregistrement en
  `0x536db9c8` (`r6`) : 0 pour Standard, sous lequel un film est rendu. T-GRAIN1 ne changeait que
  `+0x1f8` du bloc : la granulation restait à 0. Explication probable de son échec.
- T-GRAIN8 (option de test `grainNative`, `installGr3xNativeGrainFilms`) : pour un film, `r6`
  et `+0x1f8` reçoivent le Grain du film (bits 4 et 5 de l'octet Toning) codé comme Grain Effect
  (0 arrêt, « 1 » 3, « 2 » 2, « 3 » 1). Le module logiciel n'est pas installé ; le mot du look de
  la photo, la halation et l'étiquette restent. La taille n'a pas d'équivalent natif.
- Inconnu : si la passe d'effets tourne pour un look Standard (son déclenchement n'est pas
  trouvé ; Negative Film, look couleur, a un grain natif, donc la granulation sait traiter la
  couleur). Vérifié : `grain_native_probe.py` (49 cas Standard, 4 monochromes), `grain_tag_probe.py`.
- **Résultat T-GRAIN8 sur le boîtier (2026-11-08, R0017305 à R0017308, ISO 100, ciel).** Film G3
  (étiquette G3 M) : aucun grain (luminance rayon 1 : 0,30, contre 0,29 en Off). Monotone Grain
  Effect 3 : grain natif très fort (15,3). Vitesse jugée acceptable.
- **Déclencheur trouvé** : `0x535131c0` (appelée par `0x53513500` en `0x5351361c`, objet + 0x24,
  depuis l'enregistrement de la photo) décide si la passe d'effets tourne. Looks 11, 12, 17, 18,
  19, 21 : seulement si `+0x793` ou `+0x794` diffère de 4 (Clarity) ; 13, 15, 16, 22 : aussi si
  `+0x795` (grain) n'est pas 0 ; 14 : toujours ; 20 : selon `+0x796`. Sa lecture du look est déjà
  l'adaptateur des films (un film y est Standard) : le grain y était ignoré.
- T-GRAIN8b (`grainNative`, `installGr3xNativeGrainFilms`) : accroche en `0x535131c4` (après
  l'adaptateur) : pour un film dont le Grain n'est pas Off, la passe tourne ; sinon la règle de
  Standard. Accroche en `0x535031b0` (lecture de `+0x795` par `0x5350304c`) : pour un film, le
  niveau est son Grain codé comme Grain Effect (0, « 1 » 3, « 2 » 2, « 3 » 1). Le développement
  n'est plus modifié. Vérifié : `grain_native_probe.py` (décision : 21 cas film, Clarity
  conservée, 11 cas des looks de l'appareil ; niveau : 15 cas film, 16 autres).
- **Résultat T-GRAIN8b sur le boîtier (2026-11-08, R0017309 à R0017312, ISO 800, mur clair) : le
  grain natif s'applique aux films.** Luminance au rayon 1 / 3 / 8 : film G1 3,79 / 5,19 / 6,20 ;
  film G3 11,97 / 14,10 / 15,39 ; film Off 0,45 / 1,16 / 1,30 ; Monotone Grain Effect 3 16,05 /
  18,34 / 18,53. Chroma inchangée (Cb rayon 3 : 0,38 en G1, 0,37 en G3, 0,58 en Off) : **le grain
  natif ne touche que la luminance**, comme un grain argentique. Grain fin (l'essentiel au rayon 1),
  pas de réglage de taille. Vitesse jugée acceptable (traitement natif).

## Grain : version finale, le grain natif (2026-11-08, T-GRAIN9)

- Décision de l'utilisateur : on garde le grain natif (« très bien »), une seule ligne Grain Effect
  à 4 crans (Off, 1, 2, 3), la ligne Grain Size retirée.
- Option `grain` : ligne Grain seule (`halation-rows.ts`, `grain.size` absent : pas de ligne de
  type 8 ni de ses six accroches, pas de texte « Grain Size »), grain natif
  (`installGr3xNativeGrainFilms`), mot du look de la photo pour la halation et la date. Le module
  `jpeg_grain.c` n'est plus installé ; il reste en option de test `grainSoftware` (avec la ligne
  Grain Size). Le manifeste porte `grainNative` ou `grainSoftware`.
- Vérifié : `halation_rows_probe.py` (build natif : Grain seule, accroches de la taille absentes ;
  build logiciel : Grain et Size), `grain_native_probe.py`, `grain_stage_probe.py` (build
  logiciel), tests unitaires (10 accroches ajoutées par le grain natif : 8 de la ligne Grain, 2 du
  grain natif ; 14 avec le grain logiciel).
- **Résultat T-GRAIN9 sur le boîtier (2026-11-08, R0017313 à R0017320, ISO 800 à 1000) : validé.**
  Portra puis Gold, Grain 1, 2, 3 puis Off. Luminance au rayon 1 : Portra 2,64 / 3,65 / 5,21 /
  0,35 ; Gold 2,71 / 3,89 / 5,24 / 0,32. Chroma inchangée (Cb rayon 3 de 0,34 à 0,44). Vitesse et
  extinction normales. Les looks de l'appareil n'ont pas la ligne Grain Effect (comme d'origine :
  seuls les looks monochromes l'ont).

## Molette arrière : désactivation depuis GR Mod (2026-11-08, plan et sonde T-DIAL1)

- Demande : une option de GR Mod (pas un réglage du boîtier) qui neutralise la rotation de la
  molette arrière **partout** (prise de vue, menus, lecture), en gardant ses quatre boutons et OK.
  Remarque de l'utilisateur : le mode **Snap** (trois distances) se règle à la molette ; il lui
  faudra un autre moyen de choisir la distance.
- Plan validé : (1) sonde T-DIAL1 pour identifier les codes de la rotation sur le boîtier ;
  (2) recenser où la rotation agit ; (3) un filtre unique (codes de rotation ignorés, ou les deux
  sens de l'aiguillage) en option de build `rearDialOff` ; (4) sonde d'émulation, contre-épreuve,
  tests ; (5) test T-DIAL2.
- Sonde T-DIAL1 (`dialProbe`, `dial-probe.ts`, avec `grainTag: 'keys'`) : table de quatre
  { touche, nombre } en `0x55804398` remplie à l'entrée de `ActionModel::OnEvent` (`0x53221a1c`),
  appels de l'aiguillage de la molette en visée (`0x53295da0`) comptés selon le sens (`r3` : octet
  + 8 sens 0, + 9 autre). Le module de date (`-DKEY_DIAG`) imprime « kk.cc » par touche puis
  « mm.pp » pour l'aiguillage, et remet la table à zéro : chaque photo montre les gestes faits
  depuis la précédente. Vérifié : `dial_probe.py` (19 cas, registres et drapeaux gardés),
  `grain_tag_probe.py` (impression et remise à zéro).
- Première série T-DIAL1 (R0017321 à R0017329) prise avec T-GRAIN9 encore flashé : aucune
  impression, à refaire. Précision de l'utilisateur : la molette est défaillante (elle saute,
  revient en arrière) ; c'est la raison de la demande. Les deux sens peuvent donc apparaître
  mêlés pour un même geste. Choix pour Snap : la distance réglée par un bouton.
- **Résultat T-DIAL1 sur le boîtier (2026-11-08, R0017330 à R0017338).** Code propre à chaque
  geste (premier de la table) : aucun 58, **molette horaire 19** (avec 9 et 14), **antihoraire 25**
  (avec 7 et 6), haut 26, bas 29, gauche 32, droite 35, OK 50, Snap + molette 58, 60 et 14. Codes 5
  à 8 sur toutes les photos (prise de vue). L'aiguillage `0x53295da0` est appelé sans cesse (99 dans
  les deux sens partout) : ce n'est pas un point d'écoute de la molette. Les nombres à 00 d'un code
  vu montrent que la remise à zéro par l'encodage et le crochet des touches se partagent mal la
  mémoire.
- T-DIAL2 : anneau des onze dernières touches (`0x55804398`, octet 11 la place suivante), écrit
  par le seul crochet ; le module de date les imprime dans l'ordre, sans rien effacer. Vérifié :
  `dial_probe.py` (14 cas), `grain_tag_probe.py` (anneau imprimé dans l'ordre, laissé intact).
- **Résultat T-DIAL2 sur le boîtier (2026-11-08, R0017339 à R0017345).** Sans geste : 05 08 06.
  Molette, dans un sens comme dans l'autre (molette défaillante) : **25** répété, une fois **24** ;
  en mode Snap aussi (25 25 25 24). Levier ADJ enfoncé : 14, ouvre le menu ADJ. Déclenchement :
  05 07 08 06. Conclusion (forte) : la rotation de la molette arrive à `ActionModel::OnEvent` sous
  les codes **24 et 25** ; Snap règle sa distance avec les mêmes codes.
- T-DIAL3 (`rearDialOff`, `installGr3xRearDialOff`) : à l'entrée de `0x53221a1c`, les codes 24 et
  25 rendent 1 (traité) sans rien faire ; les autres touches continuent. Avec la sonde, l'anneau
  note toutes les touches avant le filtre. Vérifié : `dial_probe.py` (17 touches : 24 et 25
  traitées, les 15 autres continuent, registres gardés, anneau complet ; contre-épreuve sur T-DIAL2
  détectée), `grain_tag_probe.py`. Snap : un bouton à prévoir pour la distance.
- **Résultat T-DIAL3 sur le boîtier (2026-11-08)** : photo « G0 M 24 24 24 25 05 07 08 06 » : la
  rotation arrive toujours (24, 25 notés par la sonde) et l'utilisateur valide (« Super »).
  Suite validée : la case « Désactiver la molette arrière » dans l'application. Question de
  l'utilisateur : des fonctions « Hold » (appui long) pour Fn et les autres touches, comme
  « Hold Wireless Btn. » (champ `0x92a`) ; à étudier (les touches du pavé ont des codes espacés de
  3, 26 / 29 / 32 / 35 : peut-être appui, appui long, relâchement).
- **Appuis longs (T-DIAL3, 2026-11-08, R0017347 à R0017352 : Fn, haut, bas, gauche, droite,
  Wireless, chacun environ 2 s).** Anneau des touches : Fn « 22 » ; haut « 27 » répété ; bas : rien
  de nouveau après 26 28 (l'appui haut qui sort du mode Macro) et 29 ; gauche : aucun code 32 à 34 ;
  droite « 36 » répété ; Wireless « 58 60 ». Lecture (moyenne) : chaque touche du pavé a trois
  codes, appui / maintien répété / relâchement (haut 26 / 27 / 28, droite 35 / 36 / 37 ; bas 29 /
  30 / 31 et gauche 32 / 33 / 34 attendus). Appui long Fn : 22 ; Wireless : 58 puis 60. Les appuis
  longs sur bas et gauche n'ont rien donné : à refaire en notant l'écran.
- Demande (2b) : dans Fn Button Settings, des lignes pour les appuis longs des touches et une
  fonction « distance Snap » à leur associer.

## Distance Snap par un bouton (2026-11-08, T-SNAP1)

- Décision : une fonction « Snap Distance » assignable aux boutons dans Fn Button Settings (les
  lignes Hold plus tard).
- Firmware : mode de mise au point = octet `+0xc6` de l'enregistrement des réglages (lecteur
  `0x5326c5f8`, 10 = Snap, 11 = infini) ; distance Snap photo = mot `+0x130` en cm (lecteur
  `0x53244008`, écrivain `0x53242680`), vidéo `+0x504` ; liste des distances `0x53b591e0` (photo)
  et `0x53b59150` (vidéo) : 30, 100, 150, 200, 250, 350, 500 cm, −1 (infini). Un cran de molette :
  `0x53225c74(x, sens)` → `0x532af864(aux, sens)` : position suivante ou précédente dans la liste,
  bornée aux extrémités, puis application `0x532af660(aux, 0)` ; `ApplySnapDistance` (`0x532af3d4`)
  convertit en mm. La fonction native 3 « Set Snap » (texte `0x1ba`, icône `0x142`) poste
  l'événement 0x76 (réglage à la molette). Texte natif « Snap Focus Distance » : `0x3c`.
- T-SNAP1 (`snapButton`, avec `macroButton`) : fonction 46 (texte `0x3c`, icône `0x142`) dans la
  table des fonctions (40 entrées) et ses chemins (GetEventCustomize : appui seulement ;
  GetEventSwitchWlan). Appuyée en mise au point Snap : un cran vers la distance suivante, et après
  l'infini la première (30 cm) écrite puis appliquée ; autre mode : rien. Vérifié :
  `snap_button_probe.py` (table, texte, icône, 7 crans, retour au début, 12 cas hors Snap,
  registres gardés sauf ip, aiguillages Fn / ISO / Drive et Wireless), `wb_button_probe.py`
  (avec et sans Snap), `dial_probe.py` (molette coupée sans sonde).
- **Appuis longs, deuxième série (2026-11-08, R0017353 à R0017358, bas et gauche désassignés).**
  Fn : 22 ; haut : 27 répété puis 28 ; bas : 30 répété puis 31 ; gauche : 33 répété puis 34 ;
  droite : 36 répété puis 37 ; Wireless : 58 (sans 60 cette fois). **Confirmé (fort)** : chaque
  touche du pavé a trois codes, appui / maintien répété / relâchement (haut 26-27-28, bas
  29-30-31, gauche 32-33-34, droite 35-36-37) ; l'appui long de Fn donne 22. Une touche dont la
  fonction ouvre un écran ne laisse plus passer ses codes de maintien.
- **Correction de l'utilisateur (2026-11-08)** : T-SNAP1 visait le mauvais réglage. La distance
  Snap se règle à la molette avant et ne doit pas changer ; en mode Snap, la molette arrière choisit
  le type de profondeur de champ **DOF1 / DOF2 / DOF3**. T-SNAP1 n'est pas flashé, sa fonction est
  retirée.

## Snap DOF par un bouton (2026-11-08, T-DOF1)

- Firmware : « Snap Distance Priority » est la fonction native 39 de Fn Button Settings (texte
  `0x46`, icône `0x19`, chaîne « ToggleSnapFocusPriority » qui règle Fn sur 39) : elle poste
  l'événement 0x78 (bascule de l'indicateur `+0x110` des réglages, lecteur `0x53243f84`). Le choix
  DOF est l'octet `+0x798` (lecteur `0x53245f00`, écrivain de tous les enregistrements `0x5327b70c`,
  valeurs vivantes `0x53559ab0`) : 3 DOF1, 4 DOF2, 5 DOF3 (chaînes à `0x53b22308`). L'utilisateur :
  la fonction 39 active le mode, le DOF se choisit à la molette arrière.
- T-DOF1 (`snapDof`, avec `macroButton` et `rearDialOff`) : fonction 46 « Snap DOF » (texte propre,
  icône `0x19`). Le filtre de la molette garde l'objet de chaque touche (`0x558043a8`) et donne un
  contournement (le corps d'`ActionModel::OnEvent`) ; appuyée avec Snap Distance Priority actif, la
  fonction envoie un cran de molette, code 25, à cet objet ; sinon rien. But du test : le sens du
  code 25 et le comportement en bout de liste. Vérifié : `snap_dof_probe.py` (table, texte en 21
  lignes, icône, objet gardé, cran envoyé ou non, aiguillages), `wb_button_probe.py`,
  `dial_probe.py`.
- **Résultat T-DOF1 (2026-11-08)** : « Snap DOF » absent des listes de Wireless Button et Hold
  Wireless Btn. (listes réduites d'origine) ; assigné à la touche gauche, avec Snap Distance
  Priority en DOF3 : pas de retour à DOF1 (code 25 vers le haut et borné, ou sans effet).
- Listes Wireless (statique) : deux tables propres, `0x53b4ebcc` (34, vecteur `+0x1bc`, bâtisseur
  `0x531be5f8`) et `0x53b4ebf4` (32, vecteur `+0x1b0`, bâtisseur `0x531be700`) : les fonctions du
  boîtier sans Enable AF, AF+AE Lock, AE Lock, One Push AE in M Mode (5, 6, 7, 29), avec Wireless
  LAN Setting et Preview (32, 33), et aucune fonction de GR Mod Film. Demande : lever la limite
  (note de version). Fait (T-DOF2) : avec le bouton WB, les deux tables reçoivent 42, 44, 45 et 46
  (GetEventSwitchWlan les exécute déjà) ; 5, 6, 7, 29 restent exclues (liées au déclencheur à
  mi-course ; risque d'assertion dans l'aiguillage).
- T-DOF2 : le cran de Snap DOF en code 24, pour connaître l'autre sens. Vérifié :
  `snap_dof_probe.py` (listes Wireless comprises), `wb_button_probe.py`, `dial_probe.py`, tests.
- **Note de version à prévoir** : Wireless Button et Hold Wireless Btn. proposent désormais les
  fonctions de GR Mod Film (Film Advance, White Balance, Macro Mode, Snap DOF) : une limite du
  boîtier levée.
- **Résultat T-DOF2 (2026-11-08)** : Snap DOF (code 24) ne produit rien. L'envoi d'un cran à
  `ActionModel::OnEvent` ne marche pas (ou le test de priorité `+0x110` est faux) : abandonné.
- Écriture directe, étude : `0x53559ab0` écrit `+0x798` de l'objet **réel** des valeurs vivantes
  (changement noté 0xc6) ; l'objet donné par `0x53525d5c` est un **intermédiaire** qui envoie des
  messages à une autre tâche (`0x5354b564`, table des gestionnaires `0x540927e8`, 530 entrées =
  2 × 265 : opération 1, élément 0xc6 → `0x53542008`, qui prend `+0x518` puis `0x53559ab0`).
  L'envoi natif de l'élément 0xc6 : `0x5354c60c(intermédiaire, valeur)`, appelé par
  `0x53251fc0` (réglages `+0x46e`, photo) et `0x53257e78` (`+0x79a` de tous les enregistrements,
  vidéo). Or `+0x46e` vaut On / Off (commande de débogage, table du menu `0x53b5908c` = 1, 0) :
  le champ du DOF dans les réglages n'est pas établi. T-DOF3 (écriture directe) non construit.
- T-DOF3 (diagnostic, `grainTag: 'settings'`, molette non coupée) : à chaque exposition, les
  octets `+0xc6, +0x110, +0x46e, +0x798, +0x79a, +0x799, +0x797` de l'enregistrement en cours,
  plus 10, sont imprimés sur la photo dans cet ordre. Vérifié en émulateur (valeurs, registres,
  drapeaux) et `grain_tag_probe.py`.
- **Résultat T-DOF3 (2026-11-08)** : photos en DOF2, DOF3, DOF1 : mêmes valeurs « 23 01 01 11 10 10 »
  (priorité coupée : « 23 01 11 10 »). Mode de mise au point `+0xc6` = 13 (Snap Distance Priority
  est un mode de mise au point). **Relevé faussé** : l'anneau (`0x55804398`) recouvrait les
  indicateurs du rouleau (`film-roll.ts`, KEY_LAST + 8 à + 14 : annulation, aperçu armé, avance
  unique, vue en attente, message, rembobinage), et le crochet d'exposition du rouleau efface
  + 9 à + 11 : les cases de `+0x110`, `+0x46e`, `+0x798` ne sont pas lisibles. Les sondes de
  touches T-DIAL1 à T-DIAL3 et le diagnostic T-GRAIN6D écrivaient aussi sur ces indicateurs (tests
  seulement ; la version de la molette coupée n'y écrit pas). Le mot du look de la photo
  (`0x558043a4`) n'est effacé que par des formes de test du rouleau (REVIEW_LOG, 'dg2' / 'dg3') :
  T-GRAIN9 n'est pas concerné.
- Correctifs : anneau de recherche déplacé en `0x558043a8` (7 octets et l'indice, octets libres) ;
  module de date `-DKEY_DIAG` à 7 cases ; contournement du filtre (objet gardé) retiré ; Snap DOF
  bloqué à la construction tant que le champ n'est pas établi.
- T-DOF4 (diagnostic) : à l'exposition, `+0xc6, +0x110, +0x46e, +0x798, +0x79a` de
  l'enregistrement de la photo (r2 de SetShootingInfoResultBeforeExpose), puis `+0x46e, +0x798` de
  l'enregistrement des réglages, chacun + 10. Vérifié en émulateur avec le banc complet du rouleau
  (anneau intact, registres gardés), `dial_probe.py`, `grain_tag_probe.py`, `wb_button_probe.py`.
- **Résultat T-DOF4 (2026-11-09)** : 4 photos (priorité coupée, DOF1, DOF2, DOF3) identiques :
  « 95 10 10 11 10 11 10 ». Enregistrement de la photo : `+0xc6` = 85 (structure différente des
  réglages), `+0x110` 0, `+0x46e` 0, `+0x798` 1, `+0x79a` 0 ; réglages : `+0x46e` = 1, `+0x798` = 0,
  inchangés. Aucun de ces octets ne suit le DOF ni la priorité.
- T-DOF5 (diagnostic, `grainTag: 'diff'`, module `-DDIFF_DIAG`) : à chaque encodage, le module de
  la date compare l'enregistrement des réglages en cours (0xb28 octets) à sa copie (tas du boîtier,
  operator new `0x536af2a8`, adresse gardée en `0x558043a0`, mot des seules formes de test du
  rouleau) et imprime les octets changés depuis la photo précédente, « ooo.aa.bb » en hexadécimal
  (au plus 4), puis leur nombre ; la première photo : « --- ». Vérifié : `grain_tag_probe.py`
  (copie créée, rien, un changement, retour, 16 changements), tests.
- **Résultat T-DOF5 (2026-11-09)** : 5 photos dans l'ordre (DOF1, DOF1, DOF2, DOF3, priorité
  coupée) : « --- », « 00 », « a3e.00.01 01 », « a3e.01.02 01 », « a3c.00.01 01 ». Certitude
  forte : **le DOF est l'octet `+0xa3e` des réglages, 0 / 1 / 2 pour DOF1 / DOF2 / DOF3**, et
  `+0xa3c` passe de 0 à 1 quand Snap Distance Priority est coupé. Aucun autre octet ne bouge.
- Code du boîtier autour de `+0xa3e` (lecture statique, puis émulateur) :
  - lecture `0x532468e8` (`ldr r3,[r0,#4]; ldrb r0,[r3,#0xa3e]`), `r0` l'objet des réglages
    `0x5320b31c(0x5320ad88())`, dont `+4` est l'enregistrement en cours ;
  - **écriture `0x532720e4(objet, valeur)`** : range `+0xa3e`, puis `0x53272090` calcule la valeur
    vivante de mise au point et l'envoie aux valeurs vivantes (`0x5354bff8` sur `*0x53525d5c()`) ;
  - valeur vivante `0x532711e4` : 3 + le DOF (3, 4, 5 : les chaînes DOF de `0x53b22308`) si
    `+0xa40` non nul, `+0x44` différent de 1, `+0x110` et `+0xa3c` nuls ; sinon `+0x170` (le mode
    de mise au point ordinaire) ;
  - gestionnaire natif de la molette `0x53225c9c(?, sens)` (appelé par `0x53228358` / `0x53228368`) :
    ordre `0x53b5931c` = 0, 1, 2, s'arrête à DOF1 et à DOF3, puis appelle `0x532720e4`.
- T-DOF6 : Snap DOF (fonction 46) refait sur ce chemin : si le DOF est en usage (même condition
  que `0x532711e4`, enregistrement en RAM), valeur suivante, 2 (ou plus) revient à 0, puis
  `0x532720e4`. Sinon rien. Tous les registres gardés. Le blocage de construction est levé ;
  Snap DOF ne demande plus que la touche Macro (la molette coupée n'est plus requise). Vérifié :
  `snap_dof_probe.py` (cycle 4 cas avec la valeur vivante 3 + DOF envoyée, 6 cas « rien »,
  GetEventCustomize, GetEventSwitchWlan, listes Wireless), `wb_button_probe.py`, `dial_probe.py`,
  `grain_native_probe.py`, tests.
- **Résultat T-DOF6 sur le boîtier (2026-11-09) : validé par l'utilisateur.** Snap DOF fait
  DOF1 → DOF2 → DOF3 → DOF1 depuis une touche, sans toucher la distance ; molette arrière coupée.

## Release 0.9.3, étape A : l'application (2026-11-09)

- Contenu décidé de la 0.9.3 : grain natif, Snap DOF, molette arrière désactivable, appuis longs
  (lignes Hold pour Fn et les quatre touches du pavé), correction de l'icône Wireless au démarrage,
  listes Wireless étendues.
- Application : case « Rear dial off » (avec No movie, mêmes conditions : GR III / IIIx complet en
  round 10), ligne de confirmation, sauvegarde du projet (`rearDialOff`). Snap DOF suit le mode
  pellicule comme les touches WB et Macro (pas de case : une fonction de plus dans les listes).
- Moteur : options `snapDof` (demande `macroButton`) et `rearDialOff` (round 10) ; recette du
  firmware (`ratio-recipe.ts`) avec les deux, relue et vérifiée à l'inspection (reconstruction à
  l'octet près). Test : construction par le moteur avec, sans, et chacune seule (4 fichiers
  différents, tous reconnus).

## Appuis longs, étape C (2026-11-09)

- Décision : lignes Hold pour Fn et les quatre touches du pavé. L'icône Wireless est retirée de la 0.9.3.
- Lecture statique : la traduction des événements matériels en codes de `ActionModel::OnEvent`
  est en `0x532231e4` (type de l'événement en `[r1]`, état en `[[r1+4]]` : 1, 2, ...) ; chaque
  touche y reçoit ses codes (par exemple un type donnant 0x15 à l'état 1, 0x13 à l'état 2). Les
  codes de Fn ne sont pas établis (seul 22 vu à l'appui long).
- Piste retenue pour le comportement : au point d'entrée de OnEvent (déjà crocheté par la molette
  coupée), une touche dont la ligne Hold n'est pas Off voit son appui retenu ; au premier code de
  maintien, la fonction Hold s'exécute par un appui et un relâchement injectés avec le réglage de
  la touche échangé le temps de l'appel ; au relâchement sans maintien, l'appui court est rejoué.
  Une touche dont la ligne Hold est Off garde le comportement natif.
- T-HOLD0 (diagnostic, `dialProbe: 'hold'`, avec la molette coupée) : l'anneau de 7 touches ne
  note plus les codes du déclenchement (5 à 8) ni une touche égale à la dernière notée (un maintien
  répété prend une case). Vérifié : `dial_probe.py` (31 cas), `snap_dof_probe.py`,
  `grain_tag_probe.py`, tests.
- **Résultat T-HOLD0 (2026-11-09)** : Fn « 22 23 » (court comme long) ; haut « 26 28 » puis
  « 26 27 28 » ; bas 29 31 / 29 30 31 ; gauche 32 34 / 32 33 34 ; droite 35 37 / 35 36 37.
  Certitude forte : chaque touche du pavé a appui / maintien répété / relâchement ; **Fn n'a pas de
  code de maintien** (22 appui, 23 relâchement).
- Lecture statique de la traduction (`0x532231e4`) : type d'événement de Fn 0x1b ; état 2 avec
  sous-état `[+4]` = 0 → 22, état 1 → 23 ; un sous-état non nul (maintien) part sur le retour
  « rien » (`0x53223708`, `bne 0x53223424`). Wireless : le même sous-état donne 60 (Hold Wireless),
  le pavé 27 / 30 / 33 / 36 (`0x53223738` : sous-état 0 → 26, sinon 27). Le maintien de Fn est
  donc probablement envoyé, puis jeté (à confirmer sur le boîtier : code 99 dans l'anneau).
- Visée : `OnEvent` aiguille par contrôleur (`0x53228c4c(0x5320aefc(0x5320ad88()))` = `[r0]`) ;
  0x08000000 et 0x08000002 vont à `0x5320c844`, table des 64 codes, qui appelle le modèle des
  touches de façon synchrone (`0x532a0d70`). D'où l'échange du réglage le temps de l'appel.
- Octets des lignes Hold (`settings_layout_probe.py` repassé) : seuls `0xacf`, `0xae3`, `0x84a` sont
  sans aucun accès d'écriture ; `0x806` : accès larges dans `0x5373xxxx` sur `[objet + 0x14] + 0x804`,
  des champs de bits d'un bloc matériel (lecture `0x536e2298` aussi), pas l'enregistrement ;
  `0x88e` : écritures de mot `+0x88c` dans `0x5355xxxx`, sur l'enregistrement de l'objet des valeurs
  vivantes (disposition différente des réglages, vu en T-DOF4). Certitude moyenne pour ces deux.
  `0xb26` / `0xb27` écartés (hors recopie des BOX). RAM : `0x558043be` (appui retenu), `0x558043bf`
  (Hold exécuté), derniers octets libres de la zone remise à zéro.
- **T-HOLD1** (`holdButtons`, `hold.ts`) :
  - lignes « Hold Fn Button », « Hold Macro Button », « Hold WB Button », « Hold ISO Button »,
    « Hold Drive Button » (noms des 21 langues formés sur « Hold Wireless Btn. » de chaque langue,
    caractères vérifiés) après Macro Button : écran de 15 lignes, listes 0x020001c2 à 0x020001c6,
    réglage = la fonction (0 Off) ;
  - Fn maintenu : le retour « rien » de `0x53223708` devient le code 99 vers `OnEvent` ;
  - filtre à l'entrée de `OnEvent` (après celui de la molette) : en visée, touche dont la ligne
    Hold n'est pas Off, pavé hors déplacement du collimateur : appui retenu ; premier maintien →
    appui et relâchement de la touche envoyés à `OnEvent` (après sa première instruction) avec son
    propre réglage (0x922, 0xac5, 0xabb, 0x924, 0x926) mis à la fonction Hold puis rendu ;
    relâchement sans Hold → l'appui court rejoué puis le relâchement continue. Une ligne Hold Off :
    rien ne change.
  - Vérifié : `hold_probe.py` (136 cas, avec et sans molette coupée, et la traduction de Fn),
    `wb_button_probe.py` (15 lignes, listes, icônes, noms : 105 noms vérifiés), `dial_probe.py`,
    `snap_dof_probe.py`, `grain_native_probe.py`, `grain_tag_probe.py`, tests.
- **Résultat T-HOLD1 (2026-11-09)** : Hold Fn ne marche pas (les autres ne sont pas signalés en
  défaut). Le build n'avait pas No movie (Movie Settings revenu en P, « Movie / Wireless Button ») :
  oubli de ma part dans les options du build de test (T-DOF6 aussi). Demande : ranger les lignes
  par paires (Fn Button puis Hold Fn Button, etc.).
- T-HOLD2 : No movie remis ; lignes dans l'ordre Fn, Hold Fn, ISO, Hold ISO, Drive, Hold Drive,
  WB, Hold WB, Macro, Hold Macro, puis Wireless, Hold Wireless, Focus, Keep AE Lock, One Push AE.
  Sonde des touches gardée pour voir si le maintien de Fn (99) arrive. Vérifié : `wb_button_probe.py`
  (ordre), `hold_probe.py`, `dial_probe.py`, `snap_dof_probe.py`, tests.
- **Résultat T-HOLD2 (2026-11-09)** : après un appui long sur Fn, l'anneau ne montre que 22 et 23 :
  certitude forte, **le boîtier n'envoie aucun maintien pour Fn** (le crochet du code 99 est retiré).
- Horloge : le noyau est T-Kernel (chaînes `tk_ext_tsk`). Enveloppes `svc #6` avec le code de
  fonction en `ip` ; par l'ordre et le nombre d'arguments (0x804f à 0x8052 : un argument chacun,
  puis les minuteries cycliques 0x8053 à 0x8057 : 1, 1, 1, 1, 2, et les alarmes 0x8058 à 0x805c :
  1, 1, 2, 1, 2), **`tk_get_otm` = code 0x80510100, enveloppe `0x53050b7c`** (appelée par
  `0x5304df20` et `0x536afc84`, qui relisent SYSTIM { haut en + 0, bas en + 4 }, en ms).
  Certitude forte. (`0x55375fb4`, très lu, est l'index d'un journal circulaire, pas une horloge.)
- **T-HOLD3** : Fn chronométré. À l'appui, le mot bas de `tk_get_otm` est noté en `0x558043a0` ;
  au relâchement, 600 ms ou plus lancent la fonction Hold (au relâchement), sinon l'appui court.
  Les touches du pavé gardent le premier code de maintien. Build sans sonde, avec No movie.
  Vérifié : `hold_probe.py` (Fn chronométré, y compris le retour à zéro de l'horloge),
  `wb_button_probe.py`, `dial_probe.py`, `snap_dof_probe.py`, `grain_native_probe.py`, tests.
- **Résultat T-HOLD3 (2026-11-09) : validé par l'utilisateur** (« C'est parfait ») : Hold Fn
  chronométré (600 ms, au relâchement), Hold des touches du pavé, lignes rangées par paires,
  No movie.

## Release 0.9.3, étape D (2026-11-09)

- Version 0.9.3 (package.json), README : grain, Snap DOF, lignes Hold, listes Wireless complètes,
  molette arrière désactivable. Contenu : tout ce qui a été validé sur le boîtier depuis la 0.9.2.
- **0.9.3-RC1** construit par le moteur de l'application avec les options qu'elle envoie (mode
  pellicule : WB, Macro, Snap DOF, Hold, grain ; No movie et Rear dial off cochés ; 3 films, XPan) :
  autocontrôle complet vrai, reconnu et reconstruit à l'octet près par l'inspection.
- **0.9.3-RC1 validé sur le boîtier ; 0.9.3 publiée (2026-11-09)** : PR rollk2/Ricoh-GRModFilm#6
  fusionnée dans `main`, release `v0.9.3` créée par l'utilisateur dans l'interface web (le push de
  tag est refusé depuis la session), construction verte (Windows, macOS, Linux, SHA256SUMS).

## Rouleau chargé : lignes de menu verrouillées (2026-11-09, préparation)

- Inventaire des onglets (build T-HOLD3, émulé ; titres par la fonction de dessin de chaque ligne,
  `TOP_SET_TITLE 0x5339dc70`, ou par le premier texte qu'elle charge quand elle demande des objets
  absents). Table des onglets `0x5407d3f8` ; descripteur : nombre `+0x8b`, pages `+0x80`, dessin
  `+0x8c + 8 × ligne`, identifiant `+0x1bc + 4 × ligne`.
- Still Image Settings (`0x53b36dec`, 38 lignes, pages 0, 8, 16, 19, 26, 31, 35) : Focus 05d, Face/Eye
  05e, AF Assist Light 05f, Snap Focus Distance 060, Full Press Snap 061, Focus Peaking 062, AF.C 063,
  MF Auto Magnification 065 ; Exposure Mode 066, AE Metering 067, ISO Setting 0b8, Flash Mode 0dd,
  Program Line 068, ND Filter 069, Auto EV Compensation 06a, Link AE and AF Point 06b ; White Balance
  04e, WB Fine-tuning 06c, AWB in Tungsten Light 06d ; Still/Movie 06e, Snap Distance Priority 06f,
  GF-2 Flash Mode 070, Macro Mode 071, Drive Mode 00e, AA Filter Simulator 0db, HDF 13f ; File Format
  072, Aspect Ratio 073, Crop 074, JPEG Recorded Pixels 075, Color Space 076 ; Image Control 012,
  Peripheral Illumin. Corr. 120, D-Range Correction 0ba, Noise Reduction 0bc ; Shake Reduction 07b,
  Auto SR Off 07c, Horizon Correction 07d (identifiants 0x02000xxx).
- Décision de l'utilisateur : masquer, rouleau entamé, Image Control, Aspect Ratio, Crop, Drive Mode,
  File Format, JPEG Recorded Pixels, Color Space ; garder Setup (Format, dossiers, numérotation).
  Question ADJ / Fn : ces réglages comme Off tant que le rouleau est chargé (à étudier).
- **T-LOCK1** (`rollLock`, `GR3X_ROLL_LOCKED_LINES` dans `film-roll.ts`) : la fonction de visibilité
  des lignes (`linesHidden`, appel du constructeur d'onglets `0x5319a978`) masque en plus les sept
  lignes quand un rouleau est chargé : mode U (octet de mode 1 à 6, `*0x55063f30`), Film Roll Mode
  (bit 0 de `0x9b1`), rouleau démarré (bit 1) et compteur `0x9b2` non nul, lus dans
  l'enregistrement en cours ; sinon la visibilité du boîtier avec ses arguments. Le menu est
  reconstruit à chaque ouverture (T18-HIDE1) : les lignes reviennent dès le rembobinage. Aucun site
  nouveau. Application : option envoyée avec le mode pellicule, inscrite dans la recette.
- Vérifié : `lock_probe.py` (122 cas sur la visibilité ; menu natif : 36 lignes photo, 29 rouleau
  chargé, autres onglets identiques), `film_roll_check.py` (mis à jour pour Snap DOF, 46, et le
  verrou), `hold_probe.py`, `wb_button_probe.py`, `dial_probe.py`, `snap_dof_probe.py`,
  `grain_native_probe.py`, tests.
- **Résultat T-LOCK1 (2026-11-09) : validé par l'utilisateur** (« Tout fonctionne »).
- Fonctions Fn (texte `0x53292ed0` émulé, 0 à 46) : 10 File Format, 11 JPEG → RAW, 12 JPEG → RAW+,
  13 Aspect Ratio, 14 Crop, 15 JPEG Recorded Pixels, 23 Drive Mode, 24 Drive, 25 Continuous
  Shooting, 26 Self-timer, 27 Image Control (Color Space n'en a pas). Fonctions du levier ADJ
  (nom `0x53292810`, 0 = Off) : 1 Focus, 2 Snap Focus Distance, 3 File Format, 4 Aspect Ratio,
  5 JPEG Recorded Pixels, 6 AE Metering, 7 ISO, 8 Flash Mode, 9 Flash Exp. Comp. (flou en round 10),
  0x0a Drive, 0x0b Self-timer, 0x0c Image Control, 0x0d One Push AE, 0x0e Outdoor View, 0x0f
  Framerate, 0x10 Crop, 0x11 Touch AF, 0x12 Snap Distance Priority, 0x13 GF-2.
- **T-LOCK2** (`rollLock`) : rouleau chargé, les fonctions 10 à 15, 23 à 25 et 27 deviennent Off en
  tête des crochets du mode pellicule sur `GetEventCustomize` (Fn, ISO, Drive, et donc aussi les
  lignes Hold) et `GetEventSwitchWlan` (Wireless, `ip` gardé) ; les cinq lecteurs de case ADJ
  (`0x5324633c` + 12 i) passent par une enveloppe (premier mot) qui lit la case comme avant puis
  rend Off (0) pour 3, 4, 5, 0x0a, 0x0c, 0x10. Self-timer reste libre. Conséquence : l'écran ADJ Mode
  Setting montre aussi Off pour ces cases tant que le rouleau est chargé (même lecteur).
- Vérifié : `lock_probe.py` (Fn et Wireless : 10 Off, 66 gardées ; ADJ : 30 Off, 300 gardées ;
  registres), `film_roll_check.py` (verrou pris en compte sur ses réglages aléatoires),
  `hold_probe.py`, `wb_button_probe.py`, `dial_probe.py`, `snap_dof_probe.py`,
  `grain_native_probe.py`, tests.
- **Résultat T-LOCK2 (2026-11-09) : validé par l'utilisateur** (« Cela fonctionne parfaitement »).

## Lignes masquables depuis l'application (2026-11-09, préparation)

- Décisions : les 7 réglages demandés ; masqués partout (comme la vidéo) ; chaque réglage masqué
  prend la valeur choisie dans l'application (écrite au démarrage dans l'enregistrement en cours et
  les BOX) ; un réglage masqué quitte aussi les listes des touches et du levier ADJ.
- Réglages (fiche de liste du menu `0x53b3c6c0` + 0x40 × n : nombre, set → table d'index en valeur
  puis écrivain ; lecteurs `0x5324xxxx`) :
  | Réglage | Ligne | Octet | Valeurs (ordre du menu → valeur) | Fn | ADJ |
  |---|---|---|---|---|---|
  | Face/Eye Detection | `0x0200005e` | `0x12c` | 3 : 0, 1, 2 (écrivain `0x53273064`) | 8 | non |
  | AF Assist Light | `0x0200005f` | `0x12e` | 2 : 1 (On), 0 (Off) (`0x5324bbb4`) | non | non |
  | AF.C Setting | `0x02000063` | `0x13c` | 2 : 1 Focus-priority, 2 FPS-priority (`0x5324bc68`) | non | non |
  | MF Auto Magnification | `0x02000065` | `0x140` | 2 : 1 (On), 0 (Off) (`0x532426c0`) | non | non |
  | Flash Mode | `0x020000dd` | `0x164` | 4 : Flash On, On + Red-eye, Slow-speed Sync, Slow Sync + Red-eye = 0..3 (fiche 12 : 2 valeurs, selon le modèle) (`0x5324beac`) | 20 | 8 |
  | GF-2 Flash Mode | `0x02000070` | `0xb22` | 2 : 0, 1 (`0x532734ec`, publie un événement) | 41 | 0x13 |
  | Macro Mode | `0x02000071` | `0x110` | 2 : 1 (On), 0 (Off) (`0x53273438`) | 45 (GR Mod Film) | non |
- Note : `+0x110` est Macro Mode (ce qu'on prenait pour la priorité Snap en T-DOF1) ; la valeur
  vivante du DOF exige Macro Off (`0x532711e4`).
- Décision (2026-11-09) : Macro Mode reste ; six réglages masquables.
- Listes ADJ Mode Setting : fiches 65 à 69 (titres 0x1b0 à 0x1b4), tables `GR3X_ADJ_LISTS` de 19
  fonctions, nombre `mov r0,#0x13` en `0x531b3bac` + 8 i. Le filtre des fonctions des touches
  `0x531b9410` est appelé par les trois constructeurs (principal, Wireless, Hold Wireless).
- **T-HIDE1** (`hiddenSettings`, `hidden-settings.ts`) : lignes masquées par identifiant (avec la
  vidéo) ; fonctions des touches refusées par le filtre et rendues Off dans les crochets
  `GetEventCustomize` / `GetEventSwitchWlan` ; fonctions ADJ lues Off par l'enveloppe des lecteurs
  de case et retirées des cinq listes (après la retouche du flou), nombres réduits ; au chargement
  des réglages (crochet de l'échafaudage round 10), chaque valeur écrite dans l'enregistrement en
  cours (`*0x55063f34`) et les huit BOX (`0x55063f38` + 4 i, pointeurs hors RAM sautés).
  Application : section « Hide camera settings » (interrupteur et valeur par réglage, avec le
  mode pellicule), recette du firmware, inspection.
- Vérifié : `hidden_probe.py` (lignes dans tous les modes, menu natif, filtre, boutons Off, ADJ Off
  et listes, valeurs écrites et autres octets intacts), `film_roll_check.py`, `lock_probe.py` (mis
  à jour), `hold_probe.py`, `wb_button_probe.py`, `dial_probe.py`, `snap_dof_probe.py`,
  `grain_native_probe.py`, tests. Build T-HIDE1 : Face/Eye Off, AF Assist Off, AF.C Focus-priority,
  MF Auto Magnification Off, Flash Mode Flash On, GF-2 Off (valeurs des menus par l'ordre des
  tables, noms à confirmer sur le boîtier : les listes dessinent des icônes).
- **Résultat T-HIDE1 (2026-11-09)** : « tout m'a l'air d'avoir disparu » (protocole détaillé non
  suivi ; noms des valeurs Face/Eye et GF-2 non confirmés). Demande : sortir aussi Flash Exposure
  Comp.
- Flash Exposure Comp. : fiche de liste 13 (titre 0x7f, 10 valeurs) ; flottant en `+0x168`
  (écrivain `0x5324bf68`, `vstr s0`), table `0x53b592e0` : +1.0, +0.67, +0.33, 0, -0.33 ... -2.0 ;
  aucune ligne propre dans Still Image Settings ; fonction Fn 21 ; fonction ADJ 9, qui est le flou de
  GR Mod en round 10 (retirée de l'ADJ seulement sans le flou).
- **T-HIDE2** : `flashComp` ajouté (valeur = index de la table, 0.0 par défaut ; le mot exact lu
  dans la table du firmware est écrit en 4 octets au chargement). Vérifié : `hidden_probe.py`,
  `film_roll_check.py`, `lock_probe.py`, autres sondes, tests.
- **Erreur sur T-HIDE1 / T-HIDE2 (signalée le 2026-11-09)** : GF-2 s'est retrouvé actif. Valeurs vérifiées
  par les icônes que le menu dessine (extraites du firmware) : Face/Eye 0 = ON, 1 = Auto Area, 2 = OFF
  (`0x532932e0`) ; GF-2 0 = ON (icône GF-2), 1 = OFF (icône barrée) (`0x53294120`) ; AF Assist 0 = OFF,
  1 = ON ; AF.C 1 = priorité mise au point, 2 = FPS ; Flash Mode 0 Flash On, 1 anti-yeux rouges,
  2 Slow, 3 Slow + anti-yeux rouges ; MF Auto Magnification 0 = Off. Les builds de test avaient donc
  mis Face/Eye sur ON et GF-2 sur ON. Libellés de l'application corrigés. Leçon : ne plus choisir
  seul les valeurs imposées d'un build de test ; les demander à l'utilisateur.
- Les écrivains GF-2 (`0xb22`) et Snap Distance Priority (`0xa3c`, 0 = actif) s'excluent : activer
  l'un écrit 1 (inactif) dans l'autre.

## Bogue de la lecture (2026-11-09, T-PLAY1)

- Protocole de l'utilisateur : P (tasse), U rouleau (livre), Lecture : livre ; extinction, Lecture :
  livre ; U (clé), Lecture : clé ; P (stylo), Lecture : **clé** au lieu du stylo.
- Lecture (certitude moyenne, cohérente avec la brique 5 de la phase 2) : la lecture s'ouvre dans
  le « dossier en cours » `[0x53584c74() + 0x248] + 0x11c`, que le boîtier ne change qu'en créant un
  dossier. Le dossier unique des modes libres (T22-NAME2) est plus ancien que ceux des rouleaux :
  une photo de P y va sans création, le dossier en cours reste celui du rouleau.
- **T-PLAY1** : à la sortie du crochet de SetFilePath du mode pellicule (forme du dossier des modes
  libres), si le dossier de la photo est fixé (rouleau, mode libre ou donné), le dossier en cours le
  prend. Vérifié : `film_roll_check.py` (678 cas « folder in use » : le dossier en cours suit la photo,
  inchangé quand le boîtier choisit seul), autres sondes, tests. Build sans réglages masqués.
- **Résultat T-PLAY1 (2026-11-09) : échec.** 1 : l'avant-dernière photo ; 2, 3 : la vue ; 4 : la
  dernière vue du rouleau au lieu de la photo de P. Relecture du code : `+0x118` / `+0x11c` sont la
  mémoire d'une **demande de nouveau dossier** (création `0x535b2ac4` : si `+0x117`, `0x53585188`
  les remplit, sinon `0x5358519c` les remet à (−1, 0)), pas le dossier de la lecture. Correctif
  retiré.
- Lecture révisée (supposé, cohérent avec les quatre réponses) : la lecture s'ouvre sur le dernier
  fichier dans l'ordre DCF, c'est-à-dire du dossier de plus grand numéro (une fonction nommée
  `MoveToLastFile` existe). Les dossiers de rouleau, créés après, ont des numéros plus grands que le
  dossier unique des modes libres. Piste : à l'ouverture de la lecture, se placer sur la **dernière
  photo prise** (le boîtier la connaît : `RequestDeleteLastShot`) au lieu du dernier fichier DCF.
- Lecture, statique : les noms de fonctions du service des fichiers (`0x53c5e6e8` ...) servent aux
  messages d'erreur ; `MoveToLastFile` = `0x534e3e04`, `MoveToCreationFile` = `0x534e4030` (recherche
  `0x534e91c4`, 0 si trouvé). Ouverture `0x534e40c8(this, kind)` (appelée par `0x534e0a80`,
  `0x534e0aa0`) : contrôle du fichier en cours `0x534e3e84` (repli sur MoveToLastFile s'il n'est plus
  valable), puis, si `this[2]` est nul et `this[3]` (« un fichier a été créé ») levé,
  MoveToCreationFile, et `this[3]` remis à 0.
- **T-PLAY0** (diagnostic, `playProbe`, `play-probe.ts`) : l'anneau des touches note à l'ouverture
  10 + this[2], 20 + this[3], 30 + (this[6] & 7) ; MoveToCreationFile 50, sa recherche 60 (trouvé)
  ou 61 ; MoveToLastFile 77. Imprimé par la photo suivante. Vérifié : `play_probe.py`,
  `grain_tag_probe.py`.
- **Résultat T-PLAY0 (2026-11-09)** : sans lecture préalable, la lecture montre la photo de P (anneau
  vide : la première ouverture après l'allumage ne passe pas par `0x534e40c8`). Cas qui échoue (vue,
  Lecture, P, Lecture → la vue) : « 61 10 20 30 10 20 30 » : une recherche du fichier créé ratée
  (61), puis l'ouverture sans drapeau « créé » (this[3] = 0).
- Le drapeau est levé par `0x534e3038` à la réception du message `0x2d601003` (aiguillage
  `0x534e1994`). Message envoyé par `0x5358691c`, depuis la fermeture du fichier créé (`0x535a8938`,
  `0x535a89a4`), selon `0x535ba278` (ajout à l'index des fichiers, `0x535b32d8`, qui rappelle
  SetFilePath) : réussi → fichier créé retenu (`0x53584e74`, `0x53584da8`) et message ; sinon index
  marqué à reconstruire (`+0x50`) et pas de message. Hypothèse : l'index suppose qu'une photo
  s'ajoute à la fin (dossier le plus récent) ; une photo de P dans le dossier plus ancien échoue.
- Idée de l'utilisateur : la dernière photo prise a le plus grand numéro de fichier (il avance de
  un en un, tous dossiers confondus). Correctif visé : à l'ouverture, placer la lecture sur la
  dernière photo (son dossier, retenu par le mode pellicule ; son numéro, compteur du boîtier).
- **T-PLAY0b** (diagnostic, `playProbe: 'ref'`) : à l'ouverture, la référence du fichier courant
  (octet de type `+6`, demi-mots `+8` et `+0xa`) en groupes de deux chiffres (+ 100 pour imprimer
  « 00 ») ; MoveToLastFile 77. Vérifié : `play_probe.py`.
- **Résultat T-PLAY0b (2026-11-09)** : photo 115 / 7404 affichée, imprint « 74 04 00 01 15 74 04 » :
  la référence de la lecture est **type `+6` = 0, dossier `+8` = 115, numéro `+0xa` = 7404**
  (certitude forte).
- Requête d'enregistrement (`0x535a87a0`, r7) : `+0x10` dossier (rangé en `+6` du support, lu avec
  100 par défaut par `0x535b2e64`), `+0x12` numéro (rangé en `+2`, comparé à 9999 par `0x535b2188`).
- **T-PLAY2** (`playLast`, `play-last.ts`) : en `0x535a88ac`, dossier et numéro de chaque photo
  retenus en `0x558043a8` avec un drapeau ; à l'ouverture (`0x534e40c8`), drapeau levé : référence
  de la lecture = cette photo, this[3] = 0, drapeau baissé ; puis le contrôle natif (repli
  MoveToLastFile si le fichier n'est pas là). Vérifié : `play_last_probe.py`, `film_roll_check.py`,
  `lock_probe.py`, `hold_probe.py`, tests. Application : envoyé avec le mode pellicule.
- **Résultat T-PLAY2 (2026-11-09) : échec** (étape 4 : la vue du rouleau). Hypothèse : la référence
  posée est refusée par le contrôle (`0x534ea298`, fichier absent de l'index qui a refusé la photo
  de P), d'où le repli MoveToLastFile.
- Mémoire du correctif déplacée en `0x558043b8` (dossier avec le bit 15 pour drapeau, numéro), libre
  dans les builds publiés, pour garder l'anneau de la sonde disponible.
- **T-PLAY2d** (`playLast: 'diag'`) : T-PLAY2 avec relevés dans l'anneau : enregistrement retenu 41,
  ouverture avec (42) ou sans (43) drapeau, contrôle de la référence 80 trouvé / 81 absent,
  MoveToLastFile 77. Vérifié : `play_last_probe.py`, `grain_tag_probe.py`, `film_roll_check.py`.
- **Résultat T-PLAY2d (2026-11-09)** : étape 5 = la vue ; anneau « 43 » sept fois : aucune photo
  retenue (pas de 41), ouvertures sans drapeau. En `0x535a88ac`, le dossier et le numéro de la
  requête valent encore 0 : la création `0x535ba278` les donne.
- **T-PLAY3 / T-PLAY3d** : retenue déplacée après la création (ses deux appels `0x535a88d8`,
  `0x535a890c` enveloppés : création, puis dossier et numéro de la requête, résultat rendu) ;
  diagnostic : 41 retenue, 44 création sans valeurs valables. Vérifié : `play_last_probe.py`
  (deux appels, résultats 0 et 1), `film_roll_check.py`, `grain_tag_probe.py`.
- **Résultat T-PLAY3d (2026-11-09) : correctif validé sur le boîtier.** Étape 5 : la photo de P.
  Anneau « 42 43 43 41 42 43 43 » : la photo de P retenue (41), la lecture placée dessus à
  l'ouverture suivante (42), aucun repli (pas de 81 ni de 77), les ouvertures suivantes inchangées.
  Le build publié prend `playLast` (sans relevés), envoyé par l'application avec le mode pellicule.

## Stabilisation selon la vitesse : recherche statique (2026-11-09)

Certitude : **statique** (lecture du code), sauf mention.

- Réglages (enregistrement des réglages, `[objet + 4]`) :
  - **Shake Reduction** : octet `+0x4f6`, 1 On, 0 Off (lecture `0x53245378`, écriture `0x532731d4`) ;
  - **Auto SR Off** : octet `+0x4f8`, 0 On, 1 Off (lecture `0x53245384`, écriture `0x5327321c`) ;
    lignes de menu `0x0200007b` et `0x0200007c` (enregistrements de liste 42 et 43).
- **Valeur SR effective `0x53271dc4(objet)`** : `+0x4f6`, mise à 0 si `+0x44` non nul (vidéo), ou si
  le mode d'entraînement (`0x53271738` : `+0x484`, ou `+0x486` / `+0x4a8` selon `+0x472`) n'est ni 0
  ni 5 (retardateur, télécommande) et que `+0x4f8` vaut 0. C'est la seule fonction qui la calcule ;
  appelée par `0x532731a0` et par la mise à jour complète `0x53272034` (rangée en `+0x10f` d'un
  enregistrement de commande).
- **Envoi `0x532731a0(objet)`** : `0x5354cdf8(*0x53525d5c(), valeur)`, propriété vivante **`0xed`**
  (`0x5354b564(valeurs, 1, 0xed, &octet, 0)`). Les deux écritures du menu l'appellent après avoir
  rangé leur octet.
- **Vitesse courante** : `0x53548930(*0x53525d5c())` rend en `s0` un flottant, le **Tv APEX**
  (log2 de 1/temps : 1/60 s ≈ 5,91 ; 1/30 ≈ 4,91 ; 1/125 ≈ 6,97), lu sous verrou en
  `[[valeurs + 0x518]] + 0x4bc`. Preuve : l'affichage des infos de prise de vue (`0x531a2124`) le
  passe à `0x532aae20`, qui le formate par `0x536c07a8` (index = arrondi de Tv × 8 + 0x44 dans la
  table des fractions `0x53d63418`, chaîne « 1/%d » `0x53b22228`).
- Exposition : `StartStillExpopsureProcess` (`0x534323d0`) lit un temps 64 bits en
  `[[objet + 0x14]] + 0xa58` (« expTimeInMs »).
- **Consommateurs de la SR vivante** (suite, statique) : l'octet vivant est en `+0x7d3` de
  l'enregistrement vivant (`[[valeurs + 0x518]]`), rangé par `0x5355b964` (qui publie l'événement
  `0xed`), lu par un seul accesseur, `0x5354ae2c(valeurs)`. Ses quatre appels donnent la valeur à
  **`DspStateService::SetStatus`** (`0x535781c4`, chaîne `src/DspStateService.cpp`), élément 8 :
  - `0x53497bc4` : à l'événement `0x82` (**changement de la vitesse vivante**), le gestionnaire
    `0x53497b08` envoie la vitesse (élément `0x15`, Tv × 8), puis la SR (élément 8) ;
  - `0x53497c24` : à l'événement `0xed` (changement de la SR) ;
  - `0x535785b4` : envoi complet de l'état ; `0x5349786c` : copie de l'état de prise de vue.
  Le boîtier renvoie donc lui-même la SR à chaque changement de vitesse.
- **T-SR1** (`srSpeed: { seconds: 1/20, diag: true }`, `sr-speed.ts`) : les quatre appels passent
  par notre accesseur : la SR vivante, puis, si elle est On, la vitesse vivante (`0x53548930`) ; plus
  rapide que le seuil, 0. Frontière un sixième d'IL au-dessus du seuil (1/20 : Tv 4,5), comparaison
  sur les bits du flottant (entiers signés). Le menu, ses écritures et la valeur vivante ne changent
  pas. Diagnostic : l'anneau note chaque changement (60 SR Off, 61 On, 62 Off par la vitesse ; octet
  `0x558043b6`, libre, après le nom du dossier du rouleau). Instruction `vmov` (cœur ↔ simple
  précision) ajoutée à l'assembleur. Vérifié : `sr_speed_probe.py` (4 appels × 3 valeurs SR × 12
  vitesses, anneau ; échoue avec un autre seuil ou sans le diagnostic annoncé), toutes les autres
  sondes sur le même build, tests `gr3x-sr-speed.test.ts`.
- **Résultat T-SR1 sur le boîtier (2026-11-09) : validé.** Mode Tv (en M la vitesse se règle à la
  molette arrière, coupée par `rearDialOff`) : 1/15 → 61, 1/40 → 62, Shake Reduction Off → 60,
  mode P scène sombre / claire → 61 / 62 selon la vitesse (« 62 61 62 60 62 61 62 », puis
  « 61 62 60 62 61 62 61 »). **Test physique confirmé** par l'utilisateur : à 1/20 (SR active) les
  photos sont plus nettes qu'à 1/25 (SR coupée), avec le même mouvement : le boîtier applique bien
  la SR envoyée à `DspStateService`. Réglages masqués : disparus. Un petit bogue de lecture reste,
  à traiter plus tard.
- Conséquence relevée : avec la molette arrière coupée, le mode M ne permet plus de régler la
  vitesse. Demande : Fn maintenu + molette avant pour remplacer la molette arrière.

### T-SR2 : le seuil dans la liste de Shake Reduction (2026-11-09)

- Décision de l'utilisateur : la ligne **Shake Reduction** porte le seuil elle-même : Off, 1/4000
  (toujours active), 1/3200 … 30" (53 valeurs, tous les tiers d'IL du boîtier). Au-dessus du seuil la
  SR est coupée, en dessous elle est active. Fn + molette avant remplacera Snap DOF si cela marche.
- Plus aucun octet de bourrage libre dans l'enregistrement (`settings_layout_probe.py` : les 25
  libres sont pris ; `0x93b` écarté, `0xb26` / `0xb27` hors recopie des BOX). Le seuil est donc
  rangé dans **l'octet de Shake Reduction lui-même** (`+0x4f6`) : 0 Off, 1 = 1/4000 (le On d'usine :
  rien ne change pour une BOX jamais réglée), 1 + k la vitesse k. Il suit les BOX et P, Av, Tv, M
  comme Shake Reduction. Lecteurs de l'octet dans l'enregistrement : l'accesseur `0x53245378`
  (bouton SR `0x53227550`, panneau `0x5328b010`, icônes `0x53197bb8`, `0x532a4f18`, `0x533676ac`), la
  valeur vivante `0x53271dd8`, l'écriture `0x532731d4`, les recopies `0x53248b60`, `0x5326db68`.
  Les deux premiers rendent désormais 1 pour toute vitesse ; les recopies gardent l'octet.
- Liste (enregistrement 42 : fonctions `0x531b3af4` compte, `0x531b5258` dessin, `0x531b6d84`
  écriture, `0x531b84dc` valeur courante, référencées par lui seul) : 53 valeurs ; dessin Off avec
  l'icône `0x1ae` et le texte 2, une vitesse avec l'icône On `0x1b0` et son texte (52 textes ajoutés
  dans les 21 langues) ; écriture par `0x532731d4` (Off puis la valeur : la valeur vivante change,
  l'état du DSP est renvoyé). Le bouton SR fait vitesse → Off → 1/4000.
- Correctif trouvé par la sonde : pour un seuil plus lent qu'une seconde (Tv négatif), la
  comparaison des bits s'inversait. Clé d'ordre : bits négatifs inversés (`x ^ 0x7fffffff`).
- Build T-SR2 : celui de T-SR1 sans relevé SR, avec la liste, plus la sonde des touches
  (`dialProbe: 'hold'`, molette arrière coupée) pour relever les codes de la molette avant avec Fn
  maintenu. Vérifié : `sr_speed_probe.py` (seuils de toute la liste, sans enregistrement, accesseur,
  valeur vivante avec et sans vidéo, compte, dessin des 53 valeurs, textes des 21 langues, écriture,
  valeur courante), toutes les autres sondes, tests.
- **Résultat T-SR2 sur le boîtier (2026-11-09)** : la liste fonctionne ; le seuil 1/20 marche ; en U3
  le seuil revient à 1/4000 tant que la BOX n'est pas enregistrée (comportement normal d'une BOX) ;
  le bouton SR fait vitesse → Off → 1/4000. Demande : voir la main SR de l'écran apparaître et
  disparaître selon la vitesse.
- **Codes de la molette avant** (anneau des touches de T-SR2) : Fn maintenu, un cran dans chaque
  sens : « 04 22 09 10 23 » ; sans Fn : « 19 09 10 09 10 ». La molette avant arrive à
  `ActionModel::OnEvent` sous les codes **9 et 10** (un par sens ; certitude moyenne, le sens reste
  à confirmer ; 19 non expliqué).
- Main SR de l'écran (statique) : son image est choisie en `0x533676ac` (accesseur de Shake
  Reduction, 1 → une image, sinon l'autre) ; la surveillance des réglages `0x532a4f18` compare la
  valeur à sa copie (`+0x8f0`) et fait redessiner au changement.
- **T-FN1** : T-SR2, plus (1) ces deux appels passent par un accesseur « affiché » : le réglage,
  puis Off quand la vitesse vivante est plus rapide que le seuil ; (2) `fnDial` (filtre des appuis
  longs, `hold.ts`) : en visée, pendant que l'appui de Fn est retenu, la molette avant (9, 10)
  envoie à OnEvent les codes de la molette arrière (24, 25 ; sens supposé), puis le relâchement de
  Fn est retenu ; l'appui de Fn est retenu même avec sa ligne Hold sur Off (un appui long y vaut un
  appui court). Vérifié : `hold_probe.py` (Fn + molette, Fn seul avec et sans Hold, hors visée,
  molette seule ; sans `fnDial` sur T-SR2), `sr_speed_probe.py` (icône), toutes les autres sondes,
  tests.
- **Résultat T-FN1 (2026-11-09) : échec.** Mode M, Fn maintenu + molette avant : rien ne bouge ;
  anneau « 22 09 09 10 23 » (Fn retenu, la molette avant arrive bien en 9 / 10). Hold Fn marche,
  l'appui court de Fn ne marche plus (à éclaircir : la fonction de Fn de l'utilisateur).
- Lecture statique : `OnEvent` appelle pour la visée (`0x08000000`) le gestionnaire `0x5320c844`
  (table de sauts `0x5320c874`, entrée code - 1) : 24 → action `0x24`, 25 → `0x25`, 9 → `0x22`,
  10 → `0x23`, exécutées par `0x532a0d70`. L'envoi de 24 / 25 devrait donc y arriver.
- **T-FN2** (`fnDial: 'diag'`) : T-FN1, plus l'anneau note le retour d'OnEvent après l'envoi (70 + 0
  ou 1) et l'arrivée dans les cas 24 / 25 du gestionnaire de la visée (74, 75 : entrées de la table
  détournées). Vérifié : `hold_probe.py` (notes, registres gardés), autres sondes, tests.
- **Résultat T-FN2 (2026-11-09)** : « 22 09 74 71 23 » : le code 24 envoyé arrive dans le cas 24
  du gestionnaire de la visée (74), OnEvent rend 1 (71), mais la vitesse ne change pas.
- Statique : la traduction (`0x532231e4`) donne 9 / 10 pour les types bruts `0x22` / `0x23`
  (molette avant) et 24 / 25 pour `0x24` / `0x25` (molette arrière), sans autre détail ; le cas
  construit la liste d'événements de l'action (méthode 8 du singleton `0x5320b55c`, action 0x24) et
  `0x532a0d70` poste chacun (`0x532289a0`).
- **T-FN3** : T-FN2, plus le nombre d'événements de chaque action de molette (80 + n) noté avant le
  poste, aux quatre appels (24, 25, 9, 10) : pour comparer l'envoi et la molette avant seule.
- **Résultat T-FN3 (2026-11-09)** : Fn + molette avant « 22 09 74 81 71 23 » : l'action 0x24 poste
  bien un événement (81), comme la molette avant seule (« 09 81 », qui change l'ouverture), mais la
  vitesse ne change pas. Hypothèses : le traitement de l'événement relit l'événement brut (molette
  avant), ou refuse pendant que Fn est physiquement tenu.
- **T-FN4** : la réécriture se fait à la source : dans la traduction (`0x532231e4`, premier
  `ldrh r3,[r1]`), pendant que l'appui de Fn est retenu, un événement brut de la molette avant
  (`0x22` / `0x23`) devient celui de la molette arrière (`0x24` / `0x25`), dans `r3` et dans
  l'événement (en RAM) ; « Hold exécuté » mis, le relâchement de Fn ne fait rien. Le filtre de la
  molette coupée laisse passer 24 / 25 pendant ce temps. Relevés T-FN2 / T-FN3 gardés. Vérifié :
  `hold_probe.py` (traduction avec et sans Fn, autres types, filtre de la molette, relâchement),
  autres sondes, tests.
- **Résultat T-FN4 (2026-11-09) : validé en Snap Distance Priority** : Fn + molette avant change le
  DOF. En M, la vitesse se règle au levier ADJ, pas à la molette arrière (méprise de départ) : les
  essais T-FN1 à T-FN3 en M ne pouvaient rien montrer. Décision : Snap DOF retiré ; Fn + molette
  avant remplace la molette arrière coupée.
- Constat de l'utilisateur : Fn réglé sur AE ne marche plus en M. Cause : depuis T-FN1 l'appui de Fn
  était retenu jusqu'au relâchement même sans fonction Hold (un verrouillage tant que Fn est enfoncé
  ne peut pas tenir). Avec la réécriture de T-FN4, retenir Fn n'est plus nécessaire.
- **T-FN5** : Fn sans fonction Hold : appui et relâchement passent tout de suite, l'état note
  seulement Fn enfoncé (22) jusqu'au relâchement ; avec une fonction Hold, Fn reste retenu comme en
  0.9.3. Build sans relevé, sans Snap DOF. Vérifié : `hold_probe.py`, autres sondes, tests.
- **Résultat T-FN5 (2026-11-09)** : AEL ne marche pas en M (comportement natif) ; avec une autre
  fonction, Fn marche en M et P. Fn + molette avant marche, mais déclenche aussi la fonction de Fn :
  l'utilisateur préfère la fonction au relâchement. La main SR ne suit pas la vitesse : reportée à
  une version future.
- Décisions pour la 0.9.4 : Fn toujours retenu avec Fn + molette avant (comme T-FN4 : la fonction
  au relâchement, rien après un tour de molette) ; Fn + molette avant automatique avec « Rear dial
  off » et les lignes Hold (mode pellicule), indiqué dans l'application ; la stabilisation selon la
  vitesse a sa propre case (`srSpeed`), sans lien avec le mode pellicule ; la main SR (option `icon`)
  hors de la release ; Snap DOF retiré de l'application.
- Moteur et recette : options `srSpeed` (round 10) et `fnDial` (déduite de `rearDialOff` avec les
  lignes Hold, enregistrée explicitement : les builds 0.9.3 se reconstruisent à l'identique).
  Application : case « SR by shutter speed », texte de « Rear dial off » complété, Snap DOF plus
  envoyé. **0.9.4-RC1** construite par le moteur (réglages masqués de l'utilisateur, verrou, lecture,
  stabilisation, molette coupée) : auto-contrôle et inspection vérifiés ; sondes sur un build
  équivalent ; tests.
- Correction de l'utilisateur : pas de case pour la stabilisation selon la vitesse. Elle est mise
  dans tout build GR III / IIIx complet, comme la case AF Point de Mode Memory (1/4000, le On
  d'usine : rien ne change tant qu'une autre vitesse n'est pas choisie). La RC1 est inchangée (elle
  avait déjà `srSpeed`).
- **Résultat 0.9.4-RC1 (2026-11-10) : validée par l'utilisateur** (« Tout fonctionne »), sauf un
  bogue de lecture restant, à décrire et traiter plus tard. Publication de la 0.9.4 demandée.

## Après la 0.9.4 (2026-11-10)

- 0.9.4 publiée (PR #7, fusionnée). Suite décidée : bogues trouvés à l'usage ou mode lecture.

## Inventaire ADJ / touches (travail de nuit, 2026-11-10)

Certitude : **émulée** pour les noms (fonctions natives `0x53292ed0` et `0x53292810` exécutées,
textes de la ligne anglaise), **statique** pour les listes (tables lues dans le firmware 2.10).

### Fonctions des touches (Fn, ISO, Drive, Wireless, Hold), numéros de `0x53292ed0`

| N° | Nom | ADJ équivalent |
|---|---|---|
| 0 | Off | 0 Off |
| 1 | Focus | 1 Focus |
| 2 | Set MF | aucun (action) |
| 3 | Set Snap | aucun (action) |
| 4 | Set Tracking AF | aucun (action) |
| 5 | Enable AF | aucun (action ; absent des listes Wireless) |
| 6 | AF+AE Lock | aucun (action ; absent des listes Wireless) |
| 7 | AE Lock | aucun (action ; absent des listes Wireless) |
| 8 | Face/Eye Detection | **aucun** (masqué par GR Mod Film au choix) |
| 9 | Snap Focus Distance | 2 Snap Focus Distance |
| 10 | File Format | 3 File Format |
| 11 | JPEG → RAW | aucun (action) |
| 12 | JPEG → RAW+ | aucun (action) |
| 13 | Aspect Ratio | 4 Aspect Ratio |
| 14 | Crop | 0x10 Crop |
| 15 | JPEG Recorded Pixels | 5 JPEG Recorded Pixels |
| 16 | Framerate | 0x0f Framerate (vidéo, dans aucune liste ADJ photo) |
| 17 | Still/Movie | aucun (retiré avec No movie) |
| 18 | AE Metering | 6 AE Metering |
| 19 | ISO Setting | 7 ISO |
| 20 | Flash Mode | 8 Flash Mode |
| 21 | Flash Exposure Comp. | 9 Flash Exp. Comp. (le flou de GR Mod en round 10) |
| 22 | ND Filter | aucun (GR IIIx / selon le modèle) |
| 23 | Drive Mode | **aucun** (seul Drive, 0x0a, est sur l'ADJ) |
| 24 | Drive | 0x0a Drive |
| 25 | Continuous Shooting | **aucun** |
| 26 | Self-timer | 0x0b Self-timer |
| 27 | Image Control | 0x0c Image Control |
| 28 | Shake Reduction | **aucun** |
| 29 | One Push AE in M Mode | 0x0d One Push AE (absent des listes Wireless) |
| 30 | 4-way Controller Action | aucun (action) |
| 31 | Outdoor View Setting | 0x0e Outdoor View |
| 32 | Wireless LAN Setting | aucun (listes Wireless seulement) |
| 33 à 36 | Preview | aucun (33 dans la liste Wireless seulement) |
| 37 | (sans nom) | aucun |
| 38 | Touch AF | 0x11 Touch AF |
| 39 | Snap Distance Priority | 0x12 Snap Distance Priority |
| 40 | HDF | aucun (selon le modèle) |
| 41 | GF-2 Flash Mode | 0x13 GF-2 |
| 42 | Film Advance (GR Mod Film) | **aucun** (action) |
| 43 | Retake (formes de test seulement) | aucun |
| 44 | White Balance (GR Mod Film) | **aucun** |
| 45 | Macro Mode (GR Mod Film) | **aucun** |
| 46 | Snap DOF (0.9.3, retiré en 0.9.4) | aucun |

Listes des touches : Fn / ISO / Drive / Hold, table de 36 numéros `0x53b4eb7c` (0 à 22, 39, 41,
23 à 26, 40, 27 à 30, 38, 31), filtrée par `0x531b9410`, plus 42, 44, 45 de GR Mod Film ; Wireless
`0x53b4ebcc` (34 numéros) et Hold Wireless `0x53b4ebf4` (32) : sans 5, 6, 7, 29.

### Levier ADJ

- Les **cinq cases** (ADJ Mode Setting) proposent la **même liste de 19 fonctions** (`0x53b4eba0`,
  `0x53b5a430`, `0x53b5a404`, `0x53b58fb0`, `0x53b5a4b4` : 0, 1, 2, 3, 4, 0x10, 5, 6, 7, 8, 9, 0x12,
  0x13, 0x0a, 0x0b, 0x0c, 0x0d, 0x11, 0x0e ; Framerate 0x0f n'y est pas).
- **Toute fonction ADJ existe déjà côté touches.** Uniformiser revient donc à amener sur l'ADJ des
  fonctions de touches.
- Une fiche ADJ est un **réglage à valeurs** (table `0x53b39a14`, 20 fiches de 0x44 octets :
  dessin de la valeur i, valeur courante, choix, nombre de valeurs). Les **actions** (AE Lock, Set
  MF, Preview, JPEG → RAW, Film Advance…) n'ont pas de sens sur l'ADJ.
- Contraintes connues (GR Mod, `adj-softfocus.ts`) : le constructeur parcourt exactement 0x550
  octets (20 fiches) ; **agrandir la table a figé le GR IV**. La boucle de dessin demande les
  valeurs jusqu'au plus grand nombre de valeurs de toutes les fiches (32 aujourd'hui). La méthode
  sûre est de **réutiliser un numéro de fiche** existant : c'est ce qu'a fait le flou (fiche 9 en
  round 10).
- Numéros réutilisables : **0x0f (Framerate)** n'est dans aucune liste photo, et sa fiche ne sert
  qu'en vidéo (gabarit vidéo fixe 0xc, 1, 6, 0xf, 0xe) : libre dès que No movie est coché. **8
  (Flash Mode)** et **0x13 (GF-2)** seulement si l'utilisateur les masque (réglages masqués), donc
  pas garantis.

### Candidats pour l'ADJ, par intérêt

| Fonction | Valeurs | Faisabilité | Remarque |
|---|---|---|---|
| Shake Reduction (28) | Off, vitesses | bonne : nos fonctions de liste (T-SR2) existent ; fiche 0x0f avec No movie | au plus ~30 valeurs (boucle de dessin) : une sélection, par exemple Off, 1/4000, 1/250, 1/125, 1/60, 1/30, 1/15, 1/8, 1/4, 1/2, 1" |
| White Balance (44) | Auto, Multi Auto, Daylight… | moyenne : il faut la liste native de WB (lignes et réglage fin) | le réglage fin et la température de couleur ne tiennent pas dans une fiche |
| Macro Mode (45) | Off / On | bonne (deux valeurs) | utile si la touche Macro sert à autre chose |
| Continuous Shooting (25), Drive Mode (23) | — | inutile | déjà couverts par Drive (0x0a) |
| Face/Eye Detection (8) | 3 valeurs | bonne | masqué dans le build de l'utilisateur : sans intérêt pour lui |
| Actions (2 à 7, 11, 12, 30, 33 à 36, 42) | — | non | pas des réglages |

**Recommandation** : une seule fiche nouvelle garantie (0x0f, avec No movie). La mettre sur
**Shake Reduction** (sélection de vitesses) ; Macro Mode et White Balance seulement si l'on accepte
de prendre une fiche masquée (8 ou 0x13) quand elle est libre, ou de tenter l'agrandissement de la
table (risque de blocage, à essayer en dernier). À décider par l'utilisateur.

## Icône SR de l'écran de prise de vue (travail de nuit, 2026-11-10)

- **Pourquoi T-FN1 à T-FN5 n'ont rien changé** (statique, certitude forte) : `0x533676ac` choisit
  entre les chaînes « On\n » (`0x540560bc`) et « Off\n » (`0x54055968`) et les passe à
  `0x536b8150` : c'est une **commande de la console de débogage**, pas l'icône. `0x532a4f18` est une
  surveillance de réglages (copies datées en `+0x8c0` … `+0x900`) qui ne dessine rien.
- **Le vrai choix de l'icône** (statique, certitude moyenne) : `0x532a9ae0(modèle, r1, r2, r3, [sp])`,
  appelé une seule fois, en `0x53170e30`, par l'affichage des informations de prise de vue, avec des
  octets de l'enregistrement d'affichage `[vue + 0x4e8]` (le même qui donne la vitesse affichée,
  `+0x4ec`) : r1 `+0x940`, r2 `+0x8c8`, r3 `+0x928`, [sp] `+0x8f8`. Si r1 n'est pas nul : l'icône de
  [sp] par `0x53293a20` ; sinon r2 et r3 choisissent `0x1ae` (0, 0), `0x1af` (0, 1), **`0x1b0` (1, 0)**,
  `0x1b1` (1, 1). `0x1b0` / `0x1ae` sont les icônes On / Off de la ligne Shake Reduction du menu
  (`0x53293990`). Le sens exact de r1 (`+0x940`, probablement la vidéo) et de r3 reste à confirmer.
  Autre choix des mêmes icônes, `0x532b656c`, pour la lecture (données de la note constructeur de
  la photo, balises 0x0e, 0x0f, 0x55, 0x80) : sans rapport avec la prise de vue.
- **T-SR3** (`srSpeed: { icon: 'diag' }`, `sr-speed.ts`) : l'appel `0x53170e30` passe par une
  enveloppe : si r1 = 0 et r2 non nul (SR affichée On) et que la vitesse vivante est plus rapide que
  le seuil de Shake Reduction, r2 est donné nul (icône Off) ; le cinquième argument reste en [sp]
  (tout ce qui est empilé est dépilé avant le saut). Relevé : l'anneau des touches note chaque
  changement de 60 + (r2 non nul) + 2 (r3 non nul) + 4 (r1 non nul) + 8 (r2 forcé à 0), octet RAM
  `0x558043b7` (libre). Build : la configuration de la 0.9.4 (réglages masqués de l'utilisateur,
  verrou, lecture, molette coupée avec Fn + molette avant), plus l'icône et l'impression de
  l'anneau. Vérifié : `sr_speed_probe.py` (360 appels : l'icône forcée seulement dans les cas
  attendus, arguments, pile et registres gardés, notes), toutes les autres sondes, tests.
- Inconnue que seul le boîtier tranchera : l'affichage redessine-t-il l'icône quand seule la vitesse
  change ? Si les notes montrent 69 (SR forcée) sans que l'icône change, il faudra provoquer le
  rafraîchissement.

## Études de faisabilité (travail de nuit, 2026-11-10)

Certitude : **statique** (lecture du code 2.10), rien d'essayé sur le boîtier.

### Crop 40 mm (point 6)

- Le crop natif est un **flottant**, l'agrandissement par rapport au 28 mm : réglage en `+0x4c4` de
  l'enregistrement, écrit par `0x53252684(objet, s0)` (valeur vivante par `0x5354c918`) ; la liste
  prend ses valeurs dans la table `0x53b591d4` : 1,25 (35 mm), 1,7857 (50 mm), 1,0 (Off). 40 mm
  serait 1,4286.
- Mais le reste du boîtier **classe** cette valeur : par seuils (`0x536a30c0`, `0x5355da18` : au moins
  1,7857 → 2, au moins 1,25 → 1, sinon 0 ; 1,4286 tomberait dans la classe du 35 mm, donc les tailles
  d'image et l'affichage du 35 mm) ou par **égalité exacte** (`0x535f4810` : un pointeur de table
  pour 1,0 / 1,25 / 1,7857, **0 sinon**, donc un risque de plantage). 1,7857 est chargé à 13 endroits
  (`0x530189b0`, `0x5301a67c`, `0x53283744`, `0x532837c4`, `0x532aa520`, `0x532aa574`, `0x532aa6d8`,
  `0x532aa72c`, `0x535544ac`, `0x5355da18`, `0x5355dbd8`, `0x535f4828` … `0x535f48d8`,
  `0x536a30c0`), 1,25 en immédiat (`vmov`) à d'autres. Une quatrième valeur native demanderait une
  classe 3 partout, avec ses tables (tailles, affichage, Exif, AF) : **long et risqué**.
- **Voie recommandée** : la mécanique des formats de GR Mod (identités 4 à 10, `image-pipeline.ts`,
  `liveview.ts`, `geometry.ts`), déjà validée sur le boîtier (XPan 65:24). Un format « 40 mm » serait
  un cadre 3:2 réduit à 70 % (28/40) au centre : environ 11,8 Mpx, visée avec le cadre affiché
  (pas d'agrandissement de la visée comme le crop natif), Exif à 28 mm. Il faut ajouter à la
  géométrie un facteur d'échelle (aujourd'hui un format prend la plus grande zone possible). Effort
  moyen, 2 ou 3 builds de test.

### Dust removal à la demande (point 10)

- `DustRemovalModel` (`0x5320b6dc(0x5320ad88())`, assertions « Model/DustRemovalModel.cpp ») :
  entrée **`0x532ae708(modèle, type)`** → `0x532ae59c` :
  - type 1 : **nettoyage manuel**, celui du menu (`0x531e9bd0`, `0x531a9608`, contrôleur
    `DustRemovalMenuController`) ;
  - type 2 : au démarrage (`0x53225a80`), si le réglage `+0x9b6` (`SetupStartUpDustRemoval`) le
    permet ;
  - type 3 : à l'extinction (`0x53225aa0`), selon `+0x9b8` (`SetupShutDownDustRemoval`).
  Chaque type poste le message `0x4c418809` (`0x532286dc`) avec son numéro ; la routine elle-même
  (ultrason) reste celle du boîtier, **sans rien toucher à sa fréquence ni à son amplitude**.
- **Faisable** : une fonction de touche (ou de ligne Hold) « Dust Removal » qui appelle
  `0x532ae708(modèle, 1)`, exactement comme le menu. À vérifier sur le boîtier : ce que le menu fait
  autour (écran d'attente `0x531a94f0`), et que l'appel depuis la visée est accepté. Plusieurs
  passes : enchaîner à la fin de la précédente (événement de fin à trouver).
- **« À la rentrée de l'objectif » existe déjà** : c'est le réglage natif de Dust Removal « à
  l'extinction » (type 3). Rien à développer, seulement à l'activer dans le menu.
- Carte des poussières (point 11) : demande d'analyser une image sur le boîtier (comme le
  développement de la V2) ; à étudier avec le décodeur JPEG.

### Taille du grain (point 7)

- Le grain natif (« Granulation », `0x5367ad3c`) ne reçoit qu'**un niveau** (`+6` des paramètres
  d'effet, lu en `0x535031b0` : 0 sans, puis 3 / 2 / 1). Le niveau ne règle que l'**intensité** : 0x100,
  0x80 ou 0x40, appliquée à des courbes de 256 valeurs construites depuis trois tables
  (`0x538f19d4`, `0x538f1bd4`, `0x538f1dd4`). La texture est faite par le moteur d'image du boîtier
  (objets `0x5376bba0`, `0x53678b7c(…, 0x40, 0x40, …)` : une tuile de 64 × 64 ?). **Aucun paramètre de
  taille** natif.
- Deux voies :
  1. **Essai sur le natif** (hypothèse) : changer la taille de tuile 0x40 (`0x5367b018`) ou étirer
     la texture. Un build de test par valeur, à comparer à l'œil ; risque de blocage si le
     tampon ne suit pas (essayer d'abord plus petit, 0x20).
  2. **Le grain logiciel** de GR Mod Film (`grainSoftware`, `jpeg_grain.c`, avec une ligne Size),
     déjà construit en T-GRAIN5 / T-GRAIN6 et écarté pour sa lenteur : la taille y existe ; à
     reconsidérer seulement si la lenteur est acceptable pour une « grosse » taille.

- Décisions du 2026-11-10 sur le travail de nuit : ADJ / touches fermé (rien à faire) ; crop 40 mm documenté et fermé ; taille du grain fermée ; dust removal : un menu qui affiche la carte des poussières puis lance un dust removal (V2) ; T-SR3 en test sur le boîtier.
- **Résultat T-SR3 (2026-11-10) : validé sur le boîtier.** La main change ; anneau « 61 69 61 » puis
  « 61 69 61 69 » : SR affichée On (61), forcée Off par la vitesse (69), à chaque passage du seuil.
  L'écran redessine bien l'icône quand seule la vitesse change.
- Intégration : le moteur met l'icône avec `srSpeed` (enveloppe sans relevé) ; la recette l'enregistre
  à part (`srIcon`), si bien que les firmwares 0.9.4 (liste sans icône) se reconstruisent à
  l'identique : la 0.9.4-RC1 est toujours reconnue (inspection vérifiée), un nouveau build l'est
  aussi. Vérifié : test de la recette, `sr_speed_probe.py` et les autres sondes sur un build
  équivalent, tests.

## Bogue de lecture restant (2026-11-10)

- Questionnaire (0.9.4) : scénarios A à M justes (P seul, U seul, U → P (C), P → U, vue sans avance,
  rallumage, rallumage + photo, parcours, suppression, RAW+JPEG, U1 → U2 avec ou sans avance, U1 → U2
  sans photo). **Bogue : scénario N** : en U1, une vue avec Film Advance, molette sur P, une photo,
  lecture : **la vue de U1 s'affiche** (l'avant-dernière). Le scénario C, semblable, était juste :
  la différence reste à trouver.
- **T-PLAY4d** (`playLast: 'files'`) : la configuration de la prochaine version (avec la main SR),
  plus les relevés de la lecture : chaque photo retenue est notée 41 (premier appel de la création,
  `0x535a88d8`) ou 45 (second, `0x535a890c`), puis son dossier et son numéro modulo 100 (imprimés
  00 à 99) ; 44 une création sans dossier ni numéro valables ; ouverture 42 (photo retenue) ou 43 ;
  contrôle 80 / 81 ; MoveToLastFile 77. Vérifié : `play_last_probe.py` (notes par appel, dossier et
  numéro), toutes les autres sondes, tests.
- **Résultats T-PLAY4d (2026-11-10)** : scénario N juste (U1 100-7401, P 101-7472, ouverture sur la
  photo de P ; anneau « 42 43 43 43 43 43 43 » : la lecture s'ouvre à chaque photo parcourue, seule
  la première ouverture prend la photo retenue). Avec un rouleau rembobiné (dossier de U1 plus grand
  que celui de P) : juste aussi, anneau « 01 75 42 43 43 43 43 » (photo de P retenue, dossier 101,
  numéro …75, puis ouverture dessus). Variantes V1 à V7 (attente, aller-retour de la molette,
  extinction, vue sans avance, deux photos en P, U2, menu ouvert) : **aucune en défaut**. Le bogue
  vu avec la 0.9.4-RC1 n'est pas reproduit.
- Signalé en passant (2026-11-10) : le compteur des pellicules ne repart pas à zéro après un
  formatage de la carte. À traiter avec son propre protocole.
- Décision de l'utilisateur (2026-11-10) : bogue de lecture **abandonné** (non reproduit).

## Formatage : tous les rouleaux rembobinés (2026-11-10, T-FMT1)

- Constat : après un formatage, le compteur ne repartait pas à zéro. Le firmware ne surveillait pas
  le formatage : un dossier de rouleau disparu n'était vu qu'à l'avance suivante (T19-CARD3), et le
  formatage recrée le dossier 100 (un rouleau rangé dans 100 continuait). Décision : **tous les
  rouleaux rembobinés dès la fin du formatage**.
- Formatage (statique) : `MediaFormat` (`src/MediaFormat.cpp`), un seul appel, `0x534e62a0`
  (`bl 0x534f0658`, tâche des supports), qui rend son indicateur d'erreur (`[this + 0x11]`, 0 fait) ;
  l'appelant poste ensuite `0x25480206` avec le résultat.
- **T-FMT1** (`formatRewind`, `film-format.ts`) : formatage réussi → octet RAM `0x558043b6` à 1 (rien
  d'autre dans cette tâche). Au crochet du compteur (`0x532aa1f4`, tâche de l'interface, comme
  l'action Rewind) : octet effacé, puis chaque rouleau entamé (bit 2 de `0x9b1`, vue non nulle) des
  six BOX remis à la vue 0 et enregistré (`0x53826c54`, n + 2), ainsi que l'enregistrement en cours
  (1) si son mode est un mode U ; puis le compteur comme avant. Tous les registres et les drapeaux
  gardés. Moteur : mis avec le mode pellicule, enregistré à part dans la recette (`formatRewind`) :
  la 0.9.4-RC1 reste reconnue. Vérifié : `format_probe.py` (formatage réussi ou raté, 90
  combinaisons de BOX, de mode et d'enregistrement en cours), toutes les autres sondes, tests (370).
  Build de test construit par le moteur (configuration de la prochaine version, avec la main SR),
  auto-contrôle et inspection vérifiés.
- **Résultat T-FMT1 (2026-11-10) : échec.** Après le formatage en U1 : compteur de U1 inchangé (3/xx),
  U2 inchangé (2/xx) ; en U1, une vue + Film Advance : nouveau rouleau (l'ancien mécanisme du dossier
  disparu, T19-CARD3) ; rallumage : compteurs gardés ; formatage annulé : U2 inchangé.
- **T-FMT2** (`formatRewind: 'diag'`) : T-FMT1 plus l'anneau des touches imprimé : 50 + le résultat du
  formatage (0 réussi), 60 + le nombre de rouleaux rembobinés au crochet du compteur. Vérifié :
  `format_probe.py` (notes), toutes les autres sondes, tests.
- **Résultat T-FMT2 (2026-11-10)** : après formatage, compteurs de U1 et U2 inchangés ; anneau
  « 51 » : le formatage a été vu, **son résultat vaut 1 quand il réussit** (T-FMT1 attendait 0, d'où
  aucun rembobinage ; pas de 60). Certitude forte pour la valeur 1 ; la valeur d'un échec reste
  inconnue (aucun échec provoqué).
- **T-FMT3** : rembobinage quand le résultat vaut 1 ; relevés gardés. Vérifié : `format_probe.py`
  (0, 1, 7), autres sondes, tests.
- **Résultat T-FMT3 (2026-11-10) : validé sur le boîtier.** Le compteur revient à zéro après le
  formatage ; anneau « 51 64 » : formatage vu (résultat 1), puis 4 rouleaux rembobinés au crochet du
  compteur (BOX de U1 et U2, enregistrement en cours, et un autre rouleau entamé). Les builds de
  l'application prennent `formatRewind` (sans relevés) avec le mode pellicule.

## Release 0.9.5 (2026-11-10)

- Contenu : la main SR qui suit la vitesse (T-SR3), le rembobinage de tous les rouleaux au formatage
  (T-FMT3). Version 0.9.5, README mis à jour.
- **0.9.5-RC1** construite par le moteur (même configuration que la 0.9.4-RC1 : réglages masqués de
  l'utilisateur, verrou, lecture, stabilisation, molette coupée avec Fn + molette avant) : auto-contrôle
  et inspection vérifiés ; la 0.9.4-RC1 reste reconnue. Sondes sur un build équivalent (dont
  `format_probe.py`), tests (370, les 5 échecs connus des données privées).

## Rewind Film sur un bouton (2026-11-10, T-RWB1)

- Demande : « Rewind Film » assignable dans Fn Button Settings, avec une confirmation. Décision :
  double appui ; sur le boîtier, l'écran de message prend les touches pendant qu'il est affiché,
  d'où : appui sur le bouton → la question de Rewind Film, ~4 s ; **OK pendant ce temps → le rouleau
  est rembobiné**, puis « New roll loaded. » ; sans OK, rien.
- Ouvrir l'écran Execute / Cancel du menu depuis un bouton : non trouvé (les fonctions ouvrent leurs
  écrans par des événements propres, 0x93 pour White Balance) ; écarté.
- **T-RWB1** (`rewindButton`) : fonction 46 (la place de Snap DOF, retiré en 0.9.4), texte « Rewind
  Film » (celui de la ligne du menu), icône de Film Advance. Appui (U, Film Roll Mode, rouleau
  entamé) : octet du message à 2, étape 0, passage à l'écran de message `0x08000007`
  (`0x5316c9d8(gestionnaire, id, courant)`, comme l'action d'ouverture `0x53226738`). Texte : 2 → la
  question (texte du film + 4). Minuterie : 4 s pour la question. Retour de l'écran de message par
  OK avec 2 : `filmRollRewind` ; rembobiné → octet 1, l'écran de message rouvert sur « New roll
  loaded. » ; sinon effacé. Minuterie seule : effacé, rien. Moteur : mis avec le mode pellicule
  (WB et Macro), enregistré dans la recette (`rewindButton`). Vérifié : `rewind_button_probe.py`
  (appui dans 25 cas, textes, OK avec et sans rembobinage, minuterie), toutes les autres sondes
  (mises à jour pour la fonction 46), tests. La 0.9.5-RC1 reste reconnue.
- **Résultat T-RWB1 (2026-11-10) : la fonction marche** (question, OK rembobine et affiche « New roll
  loaded. », sans OK rien ; hors U, rien). Demandes : MENU pendant la question doit annuler et revenir
  à la visée (il ouvrait le menu) ; afficher « MENU : Cancel » dans la question ; ranger les
  fonctions de GR Mod Film groupées en fin de liste.
- **T-RWB2** : (1) la question du bouton est un texte à part (celui de l'écran du menu reste
  inchangé) : la question de Rewind Film, puis « MENU: » et le « Cancel » du boîtier dans chaque
  langue (texte `0x2aa`, à côté d'Execute `0x2a9`) ; (2) depuis l'écran de message, pendant la
  question, tout autre écran demandé (MENU ouvre le menu) devient la visée, la question effacée ;
  (3) ordre des fonctions ajoutées : Film Advance, Rewind Film, White Balance, Macro Mode (avec Snap
  DOF, l'ancien ordre est gardé : les builds 0.9.3 se reconstruisent à l'identique). Vérifié :
  `rewind_button_probe.py` (21 langues, MENU), `film_roll_check.py` (ordre), toutes les autres
  sondes, tests. La 0.9.5-RC1 reste reconnue.
- **Résultat T-RWB2 (2026-11-10)** : MENU annule et revient à la visée ; OK rembobine ; ordre des
  fonctions juste. Mais « MENU: Cancel » n'apparaît pas : la question avait quatre lignes, l'écran de
  message n'en montre que trois (certitude moyenne).
- **T-RWB3** : la question du bouton en trois lignes : la première ligne de la question de Rewind
  Film, « OK: » et l'Execute du boîtier (`0x2a9`), « MENU: » et son Cancel (`0x2aa`), dans chaque
  langue (« Rewind the film? / OK: Execute / MENU: Cancel »). Vérifié : `rewind_button_probe.py`
  (21 langues, trois lignes), autres sondes, tests.
- **Résultat T-RWB3 (2026-11-10)** : l'écran de message n'affiche que la **première ligne** du texte
  (photo de l'utilisateur : « Rewind the film? » et le bouton OK). Décision : pas de texte pour MENU ;
  MENU garde l'annulation (retour à la visée). La question redevient celle de Rewind Film (T-RWB1) ;
  le texte à part de T-RWB2 / T-RWB3 est retiré.

## Release 0.9.6 (2026-11-10)

- Contenu : Rewind Film sur un bouton (question, OK rembobine, MENU ou l'attente annule), fonctions de
  GR Mod Film groupées en fin de liste (Film Advance, Rewind Film, White Balance, Macro Mode).
- 0.9.6-RC1 construite par le moteur : auto-contrôle et inspection vérifiés ; la 0.9.5-RC1 reste
  reconnue. Sondes sur un build équivalent (10, dont `rewind_button_probe.py`), tests (371).

## Ordre des ratios (Aspect Ratio), 0.9.7 (2026-11-12)

- Demande du 2026-11-10 : réorganiser les ratios comme les recettes d'Image Control. Choix de
  l'utilisateur : « Ordre seulement » (3:2 et 1:1 se déplacent aussi, rien n'est masqué).
- Mécanisme : le menu Aspect Ratio et le cycle de la touche Fn suivent déjà une table d'ordre des
  identifiants (`geometry.ratios.map(r => r.id)`, écrite aux `orderSites`) : 3:2 = 0, 1:1 = 3, ratios
  ajoutés 4 à 10. Rien dans le firmware ne dépend de la position d'un ratio (certitude haute : la
  table était déjà réécrite pour les ratios ajoutés, et la sonde `adj_probe.py` vérifie la table).
- `planGr3xMenu(requests, order?)` (`geometry.ts`) : sans ordre, ou avec l'ordre habituel
  `[0, 3, 4, ...]`, le plan est celui d'avant (les anciens builds se reconstruisent à l'identique) ;
  sinon une permutation exacte des identifiants du menu (erreur `bad-ratio-order` autrement).
- Recette (`ratio-recipe.ts`) : `ratioOrder` n'est écrit que s'il diffère de l'ordre habituel ; relu
  et vérifié à l'inspection. Moteur : `BuildOptions.ratioOrder`.
- Application (GR III / IIIx) : un seul bloc de création, nommage et placement (demande du
  2026-11-12) : la liste des ratios suit l'ordre du menu, avec 3:2 et 1:1 en lignes fixes (ni
  modifiables ni supprimables), et des flèches haut et bas à gauche de chaque ligne. La ligne
  « Factory » et le bloc « Menu order » séparé sont retirés (le GR IV garde sa ligne Factory).
  L'ordre est gardé dans le projet ; un ratio retiré quitte l'ordre, un ratio ajouté va en fin.
- Vérifié : tests `gr3x-ratio-order.test.ts` (plan, recette, build du moteur inspecté) et
  `gr3x-ui.test.mjs` (déplacements, ordre envoyé au build) ; émulation du cycle Fn sur un build
  réordonné (XPan, 3:2, 4:3, 1:1). À tester sur le boîtier.

## Réglages masqués et Mode Memory (T-HIDE3, 2026-11-12)

- Constat (cahier, correctif du 2026-11-11) : GF-2 Flash Mode masqué restait proposé dans Mode Memory.
- Cases de Mode Memory (table `0x53b4d550`, 24 éléments), textes anglais lus en émulation (certitude
  haute) : 0 ISO Setting, 1 EV Compensation, 2 Focus, 3 Focus Peaking, 4 AE Metering, 5 Flash Mode,
  6 Flash Exposure Comp., 7 White Balance, 8 Still/Movie, 9 Snap Distance Priority, **10 GF-2 Flash
  Mode**, 11 Macro Mode, 12 Drive, 13 Self-timer, 14 AA Filter Simulator, 15 HDF, 16 Aspect Ratio,
  17 Crop, 18 Image Control, 19 ADJ Mode Setting, 20 Shooting Info. Display, 21 Playback Info.
  Display, 22 Image for Playback, 23 Outdoor View Setting. Attention : l'ordre des noms internes
  `AfterReleaseModeMemory…` n'est pas celui des cases (GF2FlashMode est le dernier nom, mais la case 10).
- Octet de chaque case (setter de l'élément, écrit dans les 8 enregistrements) : 0 `0xaee`, 1 `0xaf0`,
  2 `0xaf2`, 3 `0xaf4`, 4 `0xaf6`, 5 `0xaf8`, 6 `0xafa`, 7 `0xafc`, 8 `0xafe`, 9 `0xb00`, 10 `0xb24`,
  11 `0xb02`, 12 `0xb04`, 13 `0xb06`, 14 `0xb08`, 15 `0xb1e`, 16 `0xb0a`, 17 `0xb0c`, 18 `0xb0e`,
  19 `0xb10`, 20 `0xb12`, 21 `0xb14`, 22 `0xb16`, 23 `0xb18`.
- Fusion à l'allumage (`0x5324075c`, modes libres ; `r0` l'objet dont `+4` est l'enregistrement des
  cases, `r1` l'enregistrement chargé, `0x532406fc` l'enregistrement d'usine) : case à 0 → la valeur
  d'usine remplace la valeur (Flash Mode `+0x164` par `0xaf8`, Flash Exp. Comp. `+0x168` par `0xafa`,
  GF-2 `+0xb22` par `0xb24`). Émulé : case à 0, la valeur choisie dans l'application était remplacée
  par celle d'usine (bogue latent en P, Av, Tv, M) ; case à 1, elle reste.
- Masquables sans case dans Mode Memory : Face/Eye Detection, AF Assist Light, AF.C Setting, MF Auto
  Magnification.
- Correctif (`hidden-settings.ts`, champ `memory` de Flash Mode, Flash Exposure Comp. et GF-2) : la case
  est retirée de la liste (méthode de visibilité qui renvoie 0, comme Still/Movie avec No movie, V1-RC4)
  et écrite à 1 (« mémorisée ») avec la valeur, au chargement des réglages, dans l'enregistrement en
  cours et les huit stockés. Avec `afPoint` seulement (tout build complet l'a).
- Audit des autres voies : menu (lignes masquées), touches, Hold, Wireless et Hold Wireless (même
  filtre `0x531b9410`, une touche qui la portait fait Off), levier ADJ (listes raccourcies, case lue Off),
  Mode Memory (ce correctif). Pas d'écran de panneau de contrôle sur GR III (aucun contrôleur trouvé).
  Restent visibles, non modifiables : les icônes de l'écran de prise de vue et les informations de
  lecture qui montrent la valeur imposée (non étudiées).
- Vérifié : `film_roll_check.py` (3 cases cachées, textes 0x79, 0x7f, 0x49, Still/Movie toujours
  caché), `hidden_probe.py` (cases écrites à 1), émulation de la fusion native, `guard_probe`,
  `hold_probe`, `wb_button_probe`, `sr_speed_probe`, `rewind_button_probe`, `format_probe`, tests.
  Build T-HIDE3 par le moteur (réglages masqués habituels), auto-contrôle et inspection vérifiés.
- **Résultat T-HIDE3 (2026-11-13)** : Flash Mode, Flash Exposure Comp. et GF-2 Flash Mode absents de
  Mode Memory, les autres cases présentes ; aucun des sept réglages masqués visible dans le menu, les
  touches ou le levier ADJ. La valeur gardée à l'allumage n'a pas pu être vue sur le boîtier (vérifiée
  en émulation seulement).
- **Résultat ordre des ratios (application de test 0.9.7, 2026-11-13)** : ordre du menu, cycle Fn, cadrages,
  ratio gardé au rallumage, verrou du rouleau et ordre gardé dans l'application : tout bon.

## Hide Settings dans le boîtier : étape 0, recherche (2026-11-13)

Décision du 2026-11-13 : une ligne « Hide Settings » dans Setup ouvre une liste de 7 cases (les
réglages masquables) ; la liste de l'application est supprimée ; décocher laisse la case de Mode
Memory « mémorisée ». Plan : T-HSET1 (ligne et écran), T-HSET2 (effet), T-HSET3 (listes ADJ).

- **Onglet Setup** : descripteur `0x53b36a54` (entrée du tableau des onglets `0x5407d408`, copié en
  RAM à `0x55001ec8`), **30 lignes sur 38** possibles, 11 pages (premières lignes 0, 7, 11, 13, 15,
  17, 20, 23, 25, 27, 29 : la dernière page n'a qu'une ligne, `0x02000124`). Même méthode que
  Customize Settings pour Film Roll Mode (descripteur recopié avec une ligne de plus).
- **Ligne qui ouvre un écran** : la ligne Memory (`0x0200009b`) se dessine par `0x53196bcc` :
  `0x5339de20(ligne, 0)` puis `0x5339dc70(ligne, 0x208 titre, 0x209 aide)`. Notre ligne : la même avec
  nos textes. Les touches : `ActionModel::OnEvent` lit l'identifiant courant une seule fois
  (`0x53221a4c`) ; un identifiant inconnu y est traduit (déjà fait pour Date Imprint) : le nôtre
  devient `0x0200009b`.
- **Fabrique** (`0x5316f3b8`) : pour `0x0200009b`, `0x53170670` crée **une seule fois** un
  `ModeMemoryController` (`operator new` `0x536af2a8` de 0x18c octets, constructeur `0x53207424`) et le
  garde en `+0x184` de la fabrique. Le constructeur pose le titre (`0x533a2ba0(+0x15c, 0x208)`), met les
  24 états à 1, **remplit la liste une fois** (`0x53207348`, table `0x53b4d550`) et prépare les lignes
  (`0x532067dc`). Notre écran : une seconde instance, construite par la fabrique pour notre
  identifiant ; après le constructeur, sa liste remplacée par nos 7 cases, son titre par le nôtre.
  Nos 7 états peuvent vivre dans ses octets d'état (`+0x174..`), inutilisés par nos cases.
- **Stockage** : l'enregistrement n'a plus d'octet libre (`sr-speed.ts`). L'octet `0x905` (case AF
  Point de Mode Memory) n'utilise que le bit 0 ; ses deux seuls accès (`afPointRead`, `afPointReset`)
  comparent l'octet entier à 1. Bits 1 à 7 : nos 7 réglages, si ces deux accès masquent le bit 0 et
  si l'écriture de la case AF Point garde les autres bits.
- **RAM** : la zone remplie de zéros du round 10 est pleine (elle finit à `0x558043c0`). Il faut un
  mot pour garder notre instance : à trouver (candidat : l'emplacement de la fabrique d'un écran de
  test d'usine, jamais ouvert en usage normal).
- **ADJ Mode Setting** : chaque liste (`GR3X_ADJ_LISTS`) est lue à 2 endroits par `movw/movt`
  (`0x531b71cc`/`0x531b895c`, `0x531b71fc`/`0x531b8990`, `0x531b722c`/`0x531b89c4`,
  `0x531b725c`/`0x531b89f8`, `0x531b728c`/`0x531b8a2c`) ; leur longueur vient de 5 fonctions d'une
  instruction (`0x531b3bac + 8 i`, `mov r0,#0x13`). Filtrage en direct : ces 15 endroits.
  À établir en T-HSET3 : copie filtrée en RAM (allouée une fois) ou réécriture sur place si la zone
  est inscriptible.

### Build T-HSET1 : ligne Hide Settings et écran de 7 cases (2026-11-13)

- Option `hideMenu` (`hide-menu.ts`, branchée dans `adj.ts`, `datestamp.ts`, `shutdown.ts`,
  `film-roll.ts`) ; build de recherche seulement pour l'instant (pas encore dans le moteur).
- Ligne « Hide Settings » (identifiant `0x020001d0`) dans Setup juste après Firmware Info/Options
  (ligne 23) : insertion commune à Setup seul, avec la ligne de l'image d'extinction ou avec End Screen
  (`insertSetupLines`) ; les pages suivantes commencent une ligne plus loin.
- Écran : celui de Mode Memory, partagé. À l'entrée de la fabrique, pour notre identifiant ou celui de
  Memory, la fabrique est appelée pour Memory, puis la liste de l'écran est remplacée si elle n'est pas
  celle demandée (nos cases sont numérotées à partir de 32) : nos 7 cases recopiées (insertion native
  `0x532071fc` si le vecteur est plein), ou la copie native de Mode Memory (`0x53207348`) ; les lignes
  préparées à nouveau (`memoryListSetup`) et le titre posé (`0x533a2ba0` : le nôtre ou `0x208`). Aucune
  RAM à nous : la liste dit laquelle est affichée.
- Les 7 cases : textes natifs Face Detection `0x37`, AF Assist Light `0x3a`, AF.C `0x51`, MF Auto
  Magnification `0x5b`, Flash Mode `0x79`, GF-2 Flash Mode `0x49`, Flash Exposure Comp. `0x7f`. États
  dans les octets d'état de l'écran (`+0x174 + k`), bit k + 1 de l'octet `0x905` (bit 0 : AF Point de
  Mode Memory, qui ne touche plus que lui). Lus à l'ouverture de l'écran, écrits par chaque case dans
  l'enregistrement en cours et les sept stockés.
- Nom de la ligne en 21 langues, chaque caractère déjà présent dans les textes du boîtier de la langue
  (vérifié en émulation) ; ja, ko, zh en « ne pas afficher les réglages » (設定を表示しない, 설정 표시 안
  함, 设置不显示, 設定不顯示) faute des caractères de « cacher ».
- Vérifié : `hide_menu_probe.py` (Setup, touches lues comme Memory, fabrique dans les deux sens et
  insertion native, autres identifiants inchangés, dessin, bascule, écriture et lecture des bits, AF
  Point sur le bit 0), `film_roll_check.py` (adapté : AF Point sur le bit 0 avec Hide Settings) et les
  autres sondes sur T-HSET1 et T-HIDE3, tests ; sans l'option, T-HIDE3 se reconstruit à l'identique.
- Risque à voir sur le boîtier : l'écran partagé (titre, nombre de lignes au passage d'une liste à
  l'autre). V1-RC2 avait montré qu'une liste mal préparée éteint le boîtier.
- **Résultat T-HSET1 (2026-11-13)** : la ligne est là, mais l'écran montre 7 lignes de Mode Memory
  (ISO Setting, EV Compensation, Focus, AF Point, Focus Peaking, AE Metering, White Balance : la liste
  visible de Mode Memory, Flash Mode et Flash Exp. Comp. masqués, coupée à nos 7 lignes).
- Cause (lue dans le code, certitude haute) : le constructeur de l'écran pose une seule fois les textes
  de chaque ligne (`0x53206990`, depuis la liste) et l'action OK de chaque ligne (`0x53206860`, un
  foncteur vers la bascule de l'élément, posé par `0x533a8a18`) ; le remplissage à l'ouverture
  (`0x53206a30`) ne redessine que les coches. Changer la liste changeait donc les coches et le nombre de
  lignes, pas les textes ni les actions (OK aurait basculé les cases de Mode Memory).
- **T-HSET1b** : après chaque changement de liste, ces deux fonctions sont rappelées sur l'écran,
  comme dans le constructeur. Sondes : `hide_menu_probe.py` (les deux appels, dans l'ordre, avec
  l'écran), `film_roll_check.py`, `hidden_probe.py`, `guard_probe.py`.
- **Résultat T-HSET1b (2026-11-13), validé sur le boîtier** : « Hide Settings » sous Firmware
  Info/Options, titre et 7 lignes justes ; deux cases cochées gardées en revenant et après extinction ;
  Mode Memory normal (titre, lignes, coches) après passage par Hide Settings ; AF Point décoché puis
  recoché sans effet sur nos cases.

### Build T-HSET2 : les cases cachent réellement les réglages (2026-11-13)

- Les mécanismes de T-HIDE1 / T-HIDE3 testent désormais le bit de la case (octet `0x905` de
  l'enregistrement en cours, `gr3xHideBitsLoad`) en plus de leurs listes fixes : visibilité des lignes
  du menu (`linesHidden`), filtre des fonctions des listes de touches (`0x531b9410`, Hold et Wireless
  compris), touche qui porte encore une fonction cachée (GetEventCustomize `r2`, GetEventSwitchWlan
  `r6`) : Off, cases ADJ lues Off (`rollLockAdj*`), cases Flash Mode (5), Flash Exposure Comp. (6) et
  GF-2 (10) de Mode Memory (méthode de visibilité, la liste étant recopiée à chaque retour depuis
  Hide Settings). Effet immédiat, sans redémarrage.
- Cocher Flash Mode, GF-2 ou Flash Exposure Comp. met aussi sa case de Mode Memory à 1 (« mémorisée »)
  dans l'enregistrement en cours et les sept stockés ; décocher ne la touche pas (décision du
  2026-11-13). La valeur du réglage n'est jamais écrite : elle reste celle du moment.
- Avec Hide Settings, la liste « Hidden settings » de l'application est refusée au build.
- Vérifié : `hide_menu_probe.py` (lignes, filtre, touches, ADJ, cases de Mode Memory, écriture des cases,
  11 combinaisons de cases), `film_roll_check.py` (adapté), `guard_probe`, `hold_probe`,
  `wb_button_probe`, `sr_speed_probe`, `rewind_button_probe`, `format_probe`, tests ; T-HIDE3 se
  reconstruit à l'identique.
- Pas encore : la liste des fonctions proposées dans ADJ Mode Setting (T-HSET3).
- **Résultat T-HSET2 (2026-11-13), validé sur le boîtier** : protocole complet juste (lignes du menu,
  touche Fn sans effet, case ADJ lue Off, listes de Fn Button Setting, case de Mode Memory, valeur de
  Flash Mode gardée après rallumage en P, tout revient en décochant).

### Build T-HSET3 : les listes d'ADJ Mode Setting suivent Hide Settings (2026-11-13)

- Recherche : chaque liste (enregistrements de liste 65 à 69 de `0x53b3c6c0`) est lue à trois endroits,
  tous `ldrb rD,[r3,rI]` avec `r3` l'adresse de la liste : le dessin d'une ligne (`+0x10` du
  record, lecture à `+0x28`, `ldrb r4,[r3,r4]`), le choix (`+0x18`, à `+0x20`, `ldrb r1,[r3,r4]`) et la
  fonction courante (`+0x20`, à `+0x14`, `ldrb r4,[r3,r1]`) ; la longueur est `mov r0,#0x13; bx lr`
  (`0x531b3bac + 8 i`). Rien d'autre ne lit les listes.
- Voie A (aucune RAM, aucune copie) : la longueur devient le nombre de fonctions non cachées de la
  liste, chaque lecture le n-ième élément non caché (`hsAdjFind`), selon les bits de `0x905`. Effet
  immédiat. Fonctions concernées : Flash Mode (8), GF-2 (0x13), Flash Exposure Comp. (9, sauf avec le
  flou ADJ du round 10).
- Vérifié : `hide_menu_probe.py` (les 5 longueurs et les 15 lectures pour 11 combinaisons de cases,
  registres gardés, chaque lecture appelle bien son calcul), `film_roll_check`, `guard_probe`,
  `hold_probe`, `wb_button_probe`, `sr_speed_probe`, `rewind_button_probe`, `format_probe`,
  `adj_softfocus_probe`, tests ; T-HIDE3 se reconstruit à l'identique.
- **Résultat T-HSET3 (2026-11-13), validé sur le boîtier** : Flash Mode et GF-2 absents des 5 listes
  d'ADJ Mode Setting une fois cochés, sans ligne vide ni doublon ; le choix dans la liste raccourcie est
  bien enregistré ; une case qui portait Flash Mode reste lue Off ; tout revient en décochant.

## Clôture de la 0.9.7 (2026-11-13)

Préparée sous le numéro 0.9.8 (builds 0.9.8-RC1, artefacts 0.9.8-test), publiée en **0.9.7** (décision du
2026-11-13 : la 0.9.7 n'avait jamais été publiée).

- Moteur : avec le mode pellicule (et `afPoint`, toujours là), tout build reçoit `hideMenu` ; la liste
  de l'application (`hiddenSettings`) reste acceptée pour les anciennes recettes (0.9.4 à 0.9.7, qui se
  reconstruisent à l'identique) et exclut `hideMenu`. Recette : `hideMenu` noté et relu.
- Application : la liste « Hidden settings » est retirée ; un texte renvoie à Setup > Hide Settings.
  Décision du 2026-11-13 : après la mise à jour, rien n'est caché tant que ce n'est pas coché dans le
  boîtier (la note de version le dit).
- README : Hide Settings et l'ordre des ratios.
- **0.9.8-RC1** construite par le moteur comme l'application (options de `rc094.mjs` sans la liste) :
  auto-contrôle et inspection vérifiés, « Hide Settings » et `hideMenu` présents dans le firmware
  décodé ; sondes sur le build de recherche équivalent (T-HSET3) ; tests (412, plus les 5 échecs dus aux
  fichiers de test absents).
- **Résultat 0.9.8-RC1 (2026-11-13), validé sur le boîtier** : protocole complet juste (Hide Settings
  coché puis gardé après rallumage, rouleau, Rewind Film, SR par vitesse, Fn + molette avant, ordre du
  menu Aspect Ratio). Prête à publier.

## Image des réglages (version 0.9.8, dernière avant la v1.0) : étape 0, recherche (2026-11-13)

Décisions du 2026-11-13 : un seul fichier sur la carte ; au chargement tout est réappliqué (les
rouleaux rembobinés) ; GR Mod Film ouvre le fichier et l'applique au premier allumage après le flash.

- **La carte est le lecteur `C:`** : les fonctions de diagnostic du boîtier y écrivent (`C:\wlaninfo.txt`
  `0x530159d8`, `C:\BLE_RF.txt` `0x533e2230`) et lisent (`C:\audioCnf.txt` `0x535671c0`).
- **Système de fichiers** (certitude haute, deux usages concordants) : un objet à table virtuelle,
  `[0x53594d74() + 0x14]` ou `[[0x53627bdc() + 4] + 0x38]` :
  `+0x14 (fs, "C:", 0)` carte disponible ; `+0x1c (fs, chemin, mode, &descripteur, &erreur)` ouvrir
  (mode 1 lecture, vu en `0x5362d714` ; mode 0 écriture, vu pour `C:\BLE_RF.txt`) ;
  `+0x24 (fs, descripteur, tampon, taille, &erreur)` lire ; `+0x28 (fs, descripteur, tampon, taille, 0)`
  écrire ; `+0x20 (fs, descripteur, &erreur)` fermer. Service de plus haut niveau, verrouillé :
  `0x5362e238 (svc, chemin, 0)` existence, `0x5362d8e4 (svc, chemin, tampon, taille)` lecture d'un
  fichier entier (3 essais, `0x5362d838` / `0x5362d714`). À établir en T-SET1 : le comportement exact
  du mode 0 (création, troncature) et la tâche d'où l'appeler.
- **Réglages** : l'enregistrement en cours (`*0x55063f34`) et les sept stockés (`0x55063f38 + 4 n`), de
  `0xb26` octets sauvegardés (`GR3X_APP_DATA_WRITE`, film-format.ts) ; Setup, Fn, ADJ, Mode Memory, BOX,
  octets de GR Mod Film compris. Le fichier : en-tête (signature, version du format, modèle, version de
  GR Mod Film), les huit enregistrements, une somme de contrôle par enregistrement et globale.
- **Lignes du menu** : deux lignes dans Setup (« Save Settings to Card », « Load Settings from Card »),
  sur le modèle de Rewind Film : le dialogue Oui/Non de Create New Folder, détourné par l'octet de mode
  (`GR3X_REWIND_MODE`), avec nos questions et nos messages de fin.
- **Import** : valeurs passées au garde-fou, octets des rouleaux remis à zéro (rembobinés), chaque
  enregistrement sauvegardé ; les valeurs en cours ne sont relues qu'au démarrage : message « éteindre
  et rallumer », à confirmer en T-SET2.
- **Application** (T-SET3) : appliquer une seule fois au premier allumage demande une marque persistante ;
  l'enregistrement n'a plus d'octet libre : à chercher (autre emplacement des données d'application).

### Build T-SET1 : « Save Settings to Card » (2026-11-13)

- Option `settingsFile` (`settings-file.ts`, branchée dans `adj.ts`, `datestamp.ts`, `film-roll.ts`) ;
  build de recherche seulement pour l'instant.
- Ligne `0x020001d1` dans Setup, juste après Hide Settings. Elle ouvre le dialogue de Create New Folder,
  comme Rewind Film, avec l'octet de mode à 2 (posé par la fabrique) ; le contrôle de carte et de place est
  gardé (le rembobinage le saute) ; question, texte de fin et action selon le mode (0 boîtier, 1 rembobinage,
  2 enregistrement, 3 échec de l'enregistrement : « Settings not saved. »). Sans l'option, le code du
  dialogue est celui de la 0.9.6 (anciens builds identiques).
- L'enregistrement : système de fichiers `[0x53594d74() + 0x14]`, carte « C: » vérifiée, `C:\GRFILM.SET`
  ouvert en mode 0, en-tête de 0x20 octets (`GRFS`, format 1, taille 0xb28, 9 enregistrements, modèle
  1 GR III / 2 GR IIIx, version de GR Mod Film), puis l'enregistrement en cours et les huit stockés, chacun
  suivi de la somme 32 bits de ses octets ; fermeture ; tout échec met l'octet de mode à 3 (et ferme le
  fichier ouvert). Fichier attendu : 25 772 octets.
- Textes en 21 langues (ligne, question, fin, échec), chaque caractère déjà présent dans les textes du
  boîtier de la langue (vérifié en émulation ; ja, ko, zh et es sans le point d'interrogation qui manque).
- Lecteur `readGr3xSettingsFile` (en-tête, modèle, longueur, somme de chaque enregistrement).
- Vérifié : `settings_file_probe.py` (Setup, touches, fabrique, contrôles, textes et action par mode,
  enregistrement avec un système de fichiers simulé : appels, octets relus par le lecteur, registres ;
  échecs : pas de carte, ouverture ou écriture refusée, enregistrement hors RAM), le fichier produit relu par
  le lecteur TypeScript, `hide_menu_probe` (adaptée), les autres sondes, tests (415) ; T-HIDE3 et la
  0.9.7-RC1 se reconstruisent à l'identique.
- À voir sur le boîtier : le mode 0 de l'ouverture (création, écrasement), l'appel depuis le dialogue.
- **Résultat T-SET1 (2026-11-13), validé sur le boîtier** : ligne et messages justes ; `GRFILM.SET` de
  25 772 octets, identique en taille après deux sauvegardes (le mode 0 crée ou écrase) ; sans carte, refus
  ou « Settings not saved. » ; Rewind Film (ligne et touche) et Create New Folder inchangés. Le fichier du
  boîtier relu par le lecteur : en-tête juste (GR III, 0.9.8), les neuf sommes justes, contenu cohérent (cases
  de Hide Settings, rouleaux, noms des films) ; le neuvième enregistrement (stocké 7) est vide.

### Build T-SET2 : « Load Settings from Card » (2026-11-13)

- Ligne `0x020001d2` dans Setup, juste après « Save Settings to Card » ; même dialogue, octet de mode 4
  (5 après un échec : « Settings not loaded. ») ; fin : « Loaded. Restart the camera. » (21 langues, ja,
  ko, zh reformulés en « appliquer les réglages de la carte » faute du caractère de « lire »).
- `installGr3xSettingsLoad` : 1) contrôles avant toute modification : carte, les huit pointeurs
  d'enregistrement en RAM, `C:\GRFILM.SET` ouvert en lecture (mode 1), en-tête (`GRFS`, format 1, taille,
  nombre, modèle de ce boîtier ; la version n'est pas contrôlée, décision du 2026-11-13), puis la somme de
  chaque enregistrement, lus par morceaux de 0x100 octets sur la pile ; fichier fermé. 2) Fichier rouvert,
  chaque enregistrement lu à sa place (en cours, stockés 0 à 6), le neuvième (stocké 7, l'enregistrement
  d'usine, vide) lu et jeté. 3) Pour chacun des huit : vue 0 (rouleau rembobiné), puis sauvegarde comme le
  boîtier (`GR3X_APP_DATA_WRITE`, indice 1 pour l'enregistrement en cours, 2 + n pour le stocké n, 0xb26
  octets). Les réglages actifs ne sont relus qu'au démarrage, où le garde-fou de GR Mod contrôle tout.
- Vérifié : `settings_file_probe.py` (ligne, touches, fabrique en mode 4, textes et action des modes 4 et 5 ;
  chargement complet : enregistrements remplacés, vue 0, huit sauvegardes aux bons indices, le neuvième
  intact ; refus sans aucune modification ni sauvegarde : pas de carte, ouverture refusée, autre fichier,
  autre modèle, autre format, enregistrement abîmé au début, au milieu et à la fin, fichier coupé, fichier
  vide, pointeur hors RAM), `hide_menu_probe` (adaptée), les autres sondes, tests ; anciens builds
  identiques.
- À voir sur le boîtier : que l'arrêt ne réécrive pas l'enregistrement en cours avec les valeurs actives
  d'avant le chargement (les BOX ne sont pas concernées).
- **Résultat T-SET2 (2026-11-13), validé sur le boîtier (100 %)** : chargement juste (réglages de P,
  case de Hide Settings, BOX U1 revenus après redémarrage ; rouleaux rembobinés) ; l'arrêt ne réécrit pas
  l'enregistrement en cours avec les anciennes valeurs ; fichier absent : « Settings not loaded. », rien
  ne change.

### T-SET3 : le fichier de réglages dans GR Mod Film, et 0.9.8-RC1 (2026-11-13)

- Décision du 2026-11-13 : voie A. L'application ouvre un `GRFILM.SET` (carte « Settings file » de la
  page Image Control, mode pellicule), le contrôle comme le boîtier (`readGr3xSettingsFile`), montre le
  modèle et la version, et l'écrit à la racine de la carte avec le firmware (ligne dans la confirmation) ou
  seul ; un fichier de l'autre modèle est gardé mais jamais écrit. La préparation de la carte ne déplace
  que les anciens firmwares et scripts : `GRFILM.SET` reste. Le chargement se fait dans le boîtier.
- Moteur : tout build du mode pellicule (avec la touche Macro, sans Snap DOF) reçoit `settingsFile`, la
  version écrite dans le fichier étant `GR3X_SETTINGS_PROGRAM_VERSION` (égale à `package.json`, test) ;
  recette : `settingsFile.version`. Les anciens fichiers restent reconnus (T-HIDE3, 0.9.7-RC1 vérifiés ;
  la 0.9.6-RC1 du scratchpad ne l'était déjà pas avec le code de la 0.9.7 publiée).
- Vérifié : test de l'interface (ouverture, refus d'un fichier abîmé, écriture, autre modèle), tests (417),
  capture de l'application avec le vrai fichier du boîtier (lu valide, GR III, 0.9.8).
- **0.9.8-RC1** construite par le moteur comme l'application : auto-contrôle et inspection vérifiés ;
  « Hide Settings », « Save Settings to Card » et « Load Settings from Card » présents.
- **Résultat 0.9.8-RC1 et application de test 0.9.8 (2026-11-13), validés sur le boîtier** : Save / Load
  Settings to / from Card, Hide Settings, rouleau, Rewind Film, SR par vitesse, Fn + molette avant, menu
  Aspect Ratio ; dans l'application, `GRFILM.SET` ouvert, contrôlé et écrit sur la carte avec le firmware,
  puis chargé dans le boîtier. Prête à publier.

### Version 0.9.9 (2026-11-13) : site web et packs

- Site web (GitHub Pages) : l'application tourne dans le navigateur (`ui/src/webhost.ts`, `ui/src/zip.ts`),
  page « Features » pour les interrupteurs, langue de l'appareil en anglais par défaut, guides désactivables.
- Packs de recettes (`.grfrecipes`) et de ratios (`.grfratios`), `ui/src/packs.ts` : aucun changement du
  firmware.
- Seul changement du firmware : la version écrite dans l'en-tête de `GRFILM.SET` passe à `0.9.9`
  (`GR3X_SETTINGS_PROGRAM_VERSION`). Le chargement ne contrôle pas la version (décision du 2026-11-13) :
  un fichier écrit par la 0.9.8 se charge avec la 0.9.9 et inversement.
- Vérifié : `settings_file_probe.py` sur un build complet 0.9.9 (enregistrement, chargement, 14 cas de
  refus), fichier produit relu par le lecteur TypeScript (GR III, 0.9.9, 9 enregistrements, 25 772 octets),
  tests (394).

## Étude AF et autonomie, statique (2026-11-14)

Demande de l'utilisateur : regarder, en parallèle des tests de la V1, ce que le logiciel peut faire pour la
vitesse de l'AF et l'autonomie. Rien n'est construit ni flashé à ce stade.

### Carte nommée de l'enregistrement des réglages (certitude : forte)

- Le RTOS contient la liste des noms des propriétés, séparés par des virgules (`CommonTv,CommonAv,…`, 1 043
  noms). Elle suit exactement l'ordre des 1 043 champs de `settings_layout_probe` : le champ 45 est
  `StillFocusAreaCenter` à `+0x120`, déjà trouvé le 2026-11-02. Carte complète (indice, nom, décalage,
  taille) : `tools/gr3x/fixtures/gr3-settings-named.json` (GR III 2.10).
- Accesseurs : `ldr r3,[r0,#4]; ldrb r0,[r3,#déc]; bx lr`, un par champ ; les « imprimeurs » de la console
  de débogage appellent l'accesseur puis affichent un texte par valeur, ce qui donne le nom des valeurs.

### AF

- AF hybride : détection de phase sur le capteur (« Zaf » : `ZafDefocus`, `ZafPredictor`, `ZafCorrelation`,
  `HybridAfInfo`, `EnableZafDirection`, `EnableDefocusLowerLimit`), complétée par le contraste
  (`ZafContrast`, `CafWobbling`, `GetContrastPeak`). Moteur : `AfLensDrive`, `LensFocusControl`.
- **`StillAfRange` (`+0x13e`, accesseur `0x53244038`)** : 0 `10cmToInfinity`, 1 `10cmTo50cm`, 2
  `50cmToInfinity` (textes `0x53b2e174`, `0x53b2e184`, `0x53b2e190`). Un limiteur de mise au point. Une ligne
  de menu complète existe (descripteur `0x53b3c880`, identifiant `0x56`, contrôle `0x531b7d44`, table
  `0x53b590dc` = 0, 1, 2) mais le GR III ne l'affiche pas. `MovieAfRange` (`+0x510`) pour la vidéo.
  À vérifier : que le moteur d'AF lise bien ce champ (l'accesseur n'a que le menu et la console pour
  appelants ; le moteur peut passer par la table des propriétés). Test proposé : forcer 2, essayer de faire
  le point à 30 cm (refus attendu) et mesurer la vitesse à 2 m et à l'infini.
- **`CommonReleasePermissionAfS` (`+0x116`)** : `InFocus`, `AfNotRunning`, `AllTime` ;
  **`CommonReleasePermissionAfC` (`+0x118`)** : les mêmes et `Auto`. Lus par la logique de déclenchement
  (`0x5328e450`, `0x5328e504`, `0x5328e464`, `0x5328e4d4`, `0x5323e148`) ; aucune ligne de menu.
  `StillAfCActionPriority` (`+0x13c`) : `Focus` / `Release` (la ligne AF.C du menu).

### Énergie

- `SetupSleep` (`+0x9ac`) et `SetupAutoPowerOff` (`+0x9a4`) : Off, 1, 3, 5, 10, 30 min ;
  `SetupMonitorPowerSaving` (`+0x9b4`) : Off / On ; `SetupBleMode` (`+0x991`) : `AlwaysOff`, `AlwaysOn`,
  `LinkPowerState` ; `SetupLcdBrightness` (`+0x97b`) : M7 à P7 ; `SetupOutdoorMonitor` (`+0x983`).
- La cadence de la visée (`LV_MODE`, `LV_INTEG_TIME`) n'apparaît que parmi les drapeaux de réglage d'usine :
  la changer touche au capteur et à l'AF par contraste (une visée plus lente rend l'AF plus lent). Profond
  et risqué, non retenu pour l'instant.
- Une console mesure le courant par organe (`"Time (sec)","Lap (sec)","Cis","Sd","Lens","Wlan","Batt"`) :
  piste pour mesurer l'effet d'un réglage, à étudier.

### Limiteur de mise au point : ligne cachée et build T-AFR1 (2026-11-14)

- Fiche de liste 7 (`0x53b3c880`, entre AF.C Setting, fiche 6 / ligne `0x02000063`, et MF Auto
  Magnification, fiche 8 / ligne `0x02000065`), donc ligne **`0x02000064`** très probablement : nombre
  `0x531b39dc` (3), choix → valeur par la table `0x53b590dc` (0, 1, 2), écrivain `0x532426b0`
  (`strb` à `+0x13e`, rien d'autre : pas d'avis au moteur d'AF), contrôle `0x531b7d44`.
- Indice défavorable : le texte « 10cm-∞ » existe en 21 langues, mais ni « 50cm-∞ » ni « 10cm-50cm » ; la
  ligne n'a jamais été traduite pour le GR III (code partagé avec un autre modèle ?).
- Lectures directes de `+0x13e` : copies de l'enregistrement (`0x5324719c`, `0x5326cdcc`), autres
  structures (`0x53491880`, `0x533ff614`, `0x535a7008`, `0x5373f2f0`). Le moteur d'AF ne lit pas le champ
  par l'accesseur ; une lecture par la table des propriétés reste possible. Seul le boîtier tranchera.
- **Build T-AFR1** : le 1.0.0-RC1 GR III et `hiddenSettings: { afRange: 2 }` (entrée de test ajoutée au
  tableau `GR3X_HIDEABLE` par le script de build, pas dans le dépôt) : 50 cm à l'infini écrit à chaque
  chargement dans l'enregistrement en cours et les huit BOX. Conséquence : l'ancien mécanisme de 0.9.4
  remplace la ligne Hide Settings du boîtier, absente de ce build.
- Vérifié : `hidden_probe.py` (copie temporaire connaissant `afRange` : valeur écrite, lignes, touches et
  ADJ inchangés), `film_roll_check.py`, `guard_probe.py`, `lock_probe.py`, `hold_probe.py`,
  `wb_button_probe.py`. SHA-256 `bd355ea3…409e86`.
- À voir sur le boîtier : refus de faire le point à 30 cm (si le limiteur agit), vitesse à 2 m et à
  l'infini comparée au RC1.

## Retours du 1.0.0-RC1 (2026-11-14)

- Piste AF arrêtée par l'utilisateur : il ne veut pas de fonction nouvelle (limiteur) mais un AF existant
  plus rapide et plus précis, surtout en basse lumière (« l'AF est mou »). T-AFR1 non testé, mis de côté.
- **Bogue 1 : l'écran vibre avant la mise au point, pas toujours** (seuil de SR réglé sur une vitesse,
  lumière faible). Cause (certitude forte) : la SR donnée au DSP est recalculée à chaque changement de la
  vitesse de la visée (événement 0x82) ; en basse lumière la mesure fait osciller la vitesse autour du seuil,
  la SR se coupe et se rallume, et chaque bascule recentre le capteur. Avec 1/4000 (toujours active), jamais.
- **Correctif (choix de l'utilisateur : hystérésis)** : `srSpeed.hysteresis` (`sr-speed.ts`, recette
  `srHyst`, mise par le moteur avec `srSpeed`) : SR coupée seulement à 2/3 d'IL au-dessus de la frontière
  (`GR3X_SR_BAND`), rallumée sous la frontière ; entre les deux, l'état donné en dernier reste (octet RAM
  `0x558043b7`, 1 On, 2 Off par la vitesse, 0 SR Off ; pris à la note de l'icône, diagnostic seulement :
  les deux sont exclus). L'icône SR suit la même règle (lit l'état, ne l'écrit pas). Les builds sans `srHyst`
  (RC1 et avant) se reconstruisent à l'identique (vérifié sur le 1.0.0-RC1 GR III et GR IIIx).
- Vérifié : `sr_speed_probe.py` étendu (les trois états avant chaque cas, l'état après, la bande ; 6 384 cas
  du menu ; l'icône ne modifie pas l'état) sur GR III et GR IIIx avec l'hystérésis, inchangé sur les RC1 ;
  contre-épreuve : la sonde échoue si elle attend l'hystérésis sur un RC1 ; les 13 sondes sur les deux
  boîtiers ; tests. Candidat **1.0.0-RC2** = RC1 + hystérésis.
- **Bogue 2 : en U1 mode pellicule, allumage, déclenchement, pas de superposition ; la photo suivante a
  fonctionné.** Détails à préciser (premier essai non retenu). Piste : l'allumage en U force la
  multi-exposition après Mode Memory (V1-RC4) ; un réveil de veille ne passe pas par l'allumage ; à
  reproduire.

## Version 1.1 : fusion de GR Mod 0.8.15+ (2026-11-16)

- Demande de l'utilisateur : son GR IV Monochrome arrive ; fusionner l'amont (Maxwooow) pour pouvoir le
  mettre à jour avec un firmware custom au plus tôt.
- Fusion de `Maxwooow/ricoh-grmod` (`9d73fff`, 2026-11-16 ; point commun `8b4ca5e`, 0.8.5) : 16 fichiers en
  conflit, 47 blocs. Choix : la structure de l'amont (un programme par firmware du boîtier, `this.gr3` /
  `this.g4` dans le moteur ; applications Android et iOS ; textes revus ; langue de l'application seule), et
  tout ce que GR Mod Film ajoute (mode pellicule, pages Features et Community, packs, site web, programme qui
  ne se met jamais à jour lui-même, notre page de releases).
- Mode pellicule limité aux programmes 2.10 / 1.60 : `filmModeChoosable` vérifie la version, le moteur ne
  passe les options du mode pellicule qu'au programme 2.10 (`Gr3Program210`) ; le lecteur de recette de ce
  programme les relit (les portages ne les enregistrent pas).
- Retirés avec l'amont : le firmware passerelle 1.12 (`outputBridge`) ; trois tests de `gr3x-ui.test.mjs`
  adaptés.
- Corrigé au passage : `ReleasePagePrefix` (page d'une release) pointait vers les releases de l'amont.
- Vérifié : les 1.0.0-RC2 GR III et GR IIIx se reconstruisent octet pour octet avec le code fusionné ;
  tests (496, avec les fichiers GR III 2.10, GR IIIx 1.60, GR IV 1.20 et 1.21 = GR IV Monochrome 1.10 et
  1.11, téléchargés chez Ricoh, SHA-256 conformes) ; `go test` ; les 13 sondes du mode pellicule sur GR III
  et GR IIIx (build 1.1.0) ; GR IV Monochrome 1.11 et 1.10 : firmwares construits par le moteur, 22 contrôles
  et relecture vérifiée ; le site construit un firmware Monochrome depuis le zip Ricoh (vérifié à la relecture).
- Outil : le code de l'amont importe des types sans `import type` ; les scripts de build hors Vitest passent
  par `esbuild` (`npx esbuild script.mjs --bundle --platform=node --format=esm`).
- Version 1.1.0 (`GRFILM.SET` écrit « 1.1.0 » ; `settings_file_probe.py` repassé).

## GR IV Monochrome : « No movie », étude statique (2026-11-17)

Décision de l'utilisateur (2026-11-16) : après la 1.1, supprimer la vidéo du GR IV Monochrome est le premier
chantier GR IV, avant le mode pellicule. Adresses du **GR IV 1.20 = Monochrome 1.10** (`fwdc248b.bin`, SHA-256
de l'archive Ricoh `bde05b3b…8af12`) ; le 1.21 / Monochrome 1.11 a le code décalé de 0x1800 (à vérifier avec
les cartes de portage de `tools/port`). Base du RTOS `0x53000000`. Rien n'est construit.

- **Même cadre logiciel que le GR III** : cinq onglets de menu (photo, vidéo, lecture, personnalisation,
  réglages) construits une fois par `TopMenuController` (`0x531b5494`, documenté par l'amont dans
  `gr4v120/aspect/menuwide.ts`) à partir de cinq descripteurs listés en RAM à `0x55001e78`. Descripteur de
  l'onglet vidéo : **`0x53dc7bd0`** (6 lignes ; lecture `0x53dc783c`, personnalisation `0x53dc6b38`, réglages
  `0x53dc7110`).
- **Pièce 1, onglet vidéo (certitude forte, lu dans le code)** : le premier mot de chaque descripteur est
  un pointeur de méthode de visibilité (`0x531b1084`, `0x531b108c`, `0x531b1094`, `0x531b109c` : chacune
  `mov r0,#1 ; bx lr`), comme sur le GR III. Le constructeur le recopie dans le contrôleur
  (`this + 0x230 + onglet × 0x38c`) ; le démarrage (`0x531b3cdc`) choisit l'onglet enregistré, appelle sa
  visibilité et passe au suivant tant qu'elle rend 0. Masquer l'onglet vidéo : faire pointer le premier mot de
  `0x53dc7bd0` vers une fonction qui rend 0. Attention : le code de l'amont élargit les descripteurs
  (`menuwide.ts`, copies de 42 lignes) : la copie de l'onglet vidéo doit porter la même méthode.
- **Pièce 2, blocage du mode vidéo (certitude forte pour l'octet, moyenne pour les chemins)** : l'octet
  photo / vidéo `CommonStillMovie` est à **`+0xb76`** de l'objet des réglages (`CommonStillMovieBackup` à
  `+0xb77`), lu par **`0x5329b310`** (`ldrb r0,[r0,#0xb76]`, 56 appelants ; trouvé par la chaîne
  `userDataModel->GetCommonStillMovie() == UserData::StillMovie_Still`). Écrivain : **`0x532790ac(modèle,
  valeur)`**, écriture en `0x532790b8`, puis avis de changement (propriété `0x162`, élément `0xf`) ; son seul
  appelant direct, `0x532aeb10`, est une routine qui applique un bloc de réglages. Même crochet que
  T20-VID2 : à l'entrée, toute valeur non nulle devient 0. Risque connu : 13 autres écritures de `+0xb76`
  (`0x532add94`, `0x5354cc1c`, `0x53550220`, `0x5355a7a0`, `0x5355e1fc`, `0x535652b8`, `0x53568950`,
  `0x5357307c`, `0x53576b2c`, `0x5357dbc0`, `0x5358126c`, `0x5358b874`, `0x5358f294`) sont des recopies de
  blocs, qui contournent l'écrivain (un boîtier éteint en mode vidéo, un réglage rechargé).
- **Pièces 3 et 4 (à faire)** : lignes « Still/Movie » (menu photo et menu vidéo) et « Movie Edit » (menu
  lecture) à retrouver par identifiant ; fonctions des touches « Still/Movie » (`ToggleStillMovie`) et
  « Framerate » à retirer des listes ; textes de la touche latérale à renommer (21 langues). Le Monochrome
  partage le fichier du GR IV : mêmes adresses.
- Outils (hors dépôt) : extraction du RTOS (`Firmware` + `sectionsOf`), `armdis.py` (capstone, base
  `0x53000000`), références de chaînes et d'appels par motifs de mots.

## GR IV Monochrome 1.11 : « No movie », lignes et fonctions Fn (2026-11-20)

Complète l'étude du 2026-11-17 (onglet, lecteur et écrivain du réglage photo/vidéo). Code : `core/src/fw/gr4v121/aspect/nomovie.ts`.

- **Lignes Still/Movie et Movie Edit** (certitude forte, lues dans les descripteurs, émulées). Descripteur Still `0x53dc8b18`
  ligne 18 (id `0x02000082`), Playback `0x53dc8ea4` ligne 16 (id `0x04000033`). La visibilité d'une ligne est un pointeur
  de méthode à `descripteur + 0x254 + 8 * ligne` (nul : toujours visible) ; on y met une méthode qui répond 0
  (`mov r0,#0 ; bx lr`). La ligne 8 du descripteur Movie n'a pas besoin de traitement : l'onglet entier est caché.
- **Fonctions Fn** (certitude forte). Trois listes d'octets (`0x53de6764` 39 fonctions, `0x53de67fc` 35, `0x53de695c` 37 ;
  constructeurs `0x531dd108`, `0x531dd188`, `0x531dd20c`) passent chaque fonction au même filtre `0x531d7be0(f)` (0 :
  non listée). Seuls appelants du filtre : ces trois constructeurs.
  - Texte des fonctions : `0x5339045c(this, f)` (43 valeurs distinctes sur f = 0..45) donne un numéro de texte ;
    la ligne anglaise du tableau de textes est en RAM `0x55003cf4` (désignation : entrée = rangée + 4 * numéro).
    Résultat : **18 = Framerate, 19 = Still/Movie** (0 Off, 1 Focus, 12 File Format, 15 Aspect Ratio, 30 White Balance,
    31 Image Control, 32 Shake Reduction, 36 Enable Sleep Mode, 37 Airplane Mode, 43 Touch AF, 44 HDF, 45 Red Filter ...).
    Sur le GR III les numéros étaient 16 et 17 : la liste du GR IV a deux fonctions de plus avant eux (Focus Limiter, Switch Record Memory).
  - Patch : le premier mot du filtre (`sub r0,r0,#0x19`) est remplacé par un saut vers un relais qui répond 0 pour 18 et 19,
    puis refait le `sub` et revient en `0x531d7be4`. Les ids 25, 30, 44 et 45 ont des conditions propres (état du boîtier) : inchangées.
- **Vérification** : `tools/gr4v121/nomovie_probe.py` (émulation Unicorn) : lignes, onglet, filtre (18 et 19 refusées, les 38
  autres fonctions comme le fichier officiel), lecteur, écrivain ; `core/test/gr4-nomovie.test.ts` (construction, auto-contrôle, relecture).
- Pas encore trouvé : les noms du bouton latéral (équivalent du renommage T20-VID4 du GR III) : à voir avec les touches (P2).

## GR IV Monochrome 1.11 : touches et appuis longs, état des lieux (2026-11-20, statique)

- Réglages natifs de touches (liste des noms de réglages) : `CustomSwitchFn`, `CustomSwitchLeft`, `CustomSwitchRight`,
  `CustomSwitchDown`, `CustomSwitchWLanShort`, `CustomSwitchWLanLong`, `CustomSwitchFocusSetting`, `CustomSwitchAeLockHold`,
  `CustomSwitchMModeOnePushAE` (et `CustomAdjMode1..5` pour le levier ADJ). Pas de « Up » (ISO du GR III) ni de lignes Hold pour Fn
  et le pavé : seul le Wireless a un appui long natif.
- Écran « Fn Button Setting » : contrôleur `FnButtonCustomController` + `FnListController`. Sept lignes de choix de fonction
  dessinées par `0x531d3690 ... 0x531d3928` (même fonction de texte `0x5339045c(modèle, f)`) : cinq sur la liste `+0x1b4` (39 fonctions),
  une sur `+0x1c0` (35), une sur `+0x1cc` (37) ; mapping probable : Fn, Left, Right, Down, WLan court = `+0x1b4`, WLan long = `+0x1c0`,
  Focus = `+0x1cc` (à confirmer par l'émulation du dessin). Les textes des fonctions (ligne anglaise `0x55003cf4`) : voir la section No movie.
- À établir ensuite : le champ de chaque réglage dans l'enregistrement, l'exécution d'une fonction (équivalent de `GetEventCustomize` et
  `GetEventSwitchWlan` du GR III), la traduction des événements de touches (équivalent de `0x532231e4`), les octets libres.
- Appuis longs, premiers repères (2026-11-20, statique, certitude moyenne) : la traduction des événements matériels en codes de
  touches (équivalent du `0x532231e4` du GR III) est en **`0x5325825c`** sur la 1.21 (même structure : `ldrh r3,[r1]`, types `0x1b` Fn,
  `0x20` à `0x24` pavé et molette) ; son seul renvoi est la table de méthodes `0x53de5288` (celle du `0x53b4dcf8` du GR III). Le point
  d'entrée de type `OnEvent` (fonction qui aiguille selon l'écran courant, `bl 0x5325eec0`) est probablement `0x532568c0`. À confirmer
  par émulation, puis par un build de diagnostic des codes de touches (équivalent de T-HOLD0) avant d'écrire les lignes Hold.
- **Build de diagnostic des touches (2026-11-20)** : `keydiag.ts` (option de test `keyDiag`). Point d'entrée des codes de touches de la 1.21
  confirmé : `0x53258098` (la traduction `0x5325825c` y saute avec le code dans `r1`, comme `0x532231e4` vers `0x53221a1c` sur le GR III ;
  première instruction `mov ip,sp`). Anneau de 7 codes + octet d'indice à `0x55839038` (le mot FRAME_LOOK et le suivant : build sans
  garde-fou), imprimé par la datation sur les images de 720 pixels (`{ words }`, comme le diagnostic de la halation) ; les codes du
  déclenchement 5 à 8 et une répétition immédiate sont omis. Vérifié par `tools/gr4v121/keydiag_probe.py` (anneau, registres, `sp`) et
  `nomovie_probe.py` sur le même fichier. Pas encore testé sur le boîtier.

## GR IV Monochrome 1.11 : exécuteurs de fonctions et listes Fn étendues (2026-11-20, test)

- Correction de lecture : pour `ldrls pc,[pc,r0,lsl #2]`, la table commence deux mots **après** l'instruction suivante (`b défaut`) ; un index
  de table = numéro de fonction + 1 quand l'appelant passe `f + 1`. Les analyses de défauts ci-dessous en tiennent compte.
- `GetEventSwitchWlan` = `0x53398320` (table `0x53398488`) : assertion (message `GetEventSwitchWlan`, sans effet) pour les fonctions
  5, 6, 7, 33, ce qui explique les listes B et C sans elles. `GetEventCustomize` = `0x53399990` (table `0x533999bc`) : toutes les
  fonctions 0 à 44 ont un traitement. Les six fonctions de texte d'aide par touche (`0x5351ca64`, `cdb4`, `d104`, `d454`, `d7a4`, `dab4`)
  répondent 0 sans effet pour 23 et 37.
- `fnlists.ts` (option de test `fnAll`) : 23 Flash Exposure Comp. et 37 Airplane Mode ajoutées aux listes A et B, 23 à C (tables
  recopiées plus longues, constructeurs `0x531dd108/188/20c` repointés). Vérifié : tables relues dans le fichier construit. 5, 6, 7, 33
  restent exclues de B et C (leur exécuteur les refuse). Pas testé sur le boîtier.
- À faire : retirer Framerate de la liste ADJ ; étendre l'ADJ ; fonctions nouvelles.
- (2026-11-20, suite) La liste C (septième ligne de Fn Button Setting, réglage `CustomSwitchFocusSetting`) n'est plus modifiée :
  l'utilisateur la règle comme il veut aujourd'hui. `fnAll` n'ajoute que 23 et 37 aux listes A et B.
- **Liste ADJ Mode Setting** : table d'octets `0x53de6790`, 19 fonctions `[0,1,2,3,4,5,19,6,7,8,9,11,12,13,14,15,16,20,17]` (constructeur
  `0x531dce2c`, sans filtre de modèle) : **18 Framerate et 10 (Flash Exposure Comp., repris par le flou de GR Mod) n'y sont pas** ; rien
  à retirer pour Framerate. **Red Filter n'est pas une fonction ADJ** (fonctions 0 à 20).
- Enregistrement d'une fonction ADJ (table `0x53dcb494`, 0x5c octets) : cinq méthodes (nom `+0x10`, dessin `+0x18`, « est courante » `+0x20`,
  fixer `+0x28`, nombre de valeurs `+0x30`). Exemple Touch AF (20) : table d'octets des valeurs `0x53de6d7c`, nombre 5 (`0x531bbcec`), dessin
  par les aides générales `0x53391ba8` (icône) et `0x533900f4` (texte) de la valeur, lecture `0x532a0d94`, écriture par l'objet `0x53241240`.
  Chaque nouvelle fonction demande son lecteur, son écrivain et ses valeurs (énumérations globales) : à lire réglage par réglage.

## GR IV Monochrome 1.11 : Red Filter sur le levier ADJ, à la place de Framerate (2026-11-20, test)

Module `adjredfilter.ts` (option de test `adjRedFilter`), sonde `tools/gr4v121/adjredfilter_probe.py`.
- Même principe que le flou du GR III (`gr3x/adj-softfocus.ts`) : la table des fonctions ADJ garde ses 21 enregistrements (agrandie, elle
  a figé le boîtier chez GR Mod) ; l'enregistrement 18 (Framerate, absent de la liste ADJ Mode Setting) devient celui de Crop avec quatre
  gestionnaires : nombre = 2, « est courante » = celui de la liste du menu Red Filter (`0x531d7a28`), « fixer » = celui de cette liste
  (`0x531d5f80`, queue `b 0x53346338` qui appelle l'écrivain `0x53346260` de l'octet `0x9b4`), dessin = texte de la valeur par
  `0x533907e0` (comme la liste) posé sur la ligne de la bande (`0x5359468c` puis `0x535a1a60`). Valeurs 0 et 1 de la table `0x53de6eb8`.
  Lecteur `0x532a0eec` (octet `0x9b4` de l'objet des réglages). Menu photo : ligne Red Filter (id `0x02000135`, ligne 23, Mono seulement).
- Nom : texte 155 (« Red Filter », celui des listes Fn) ; icône : 40 x 40 dessinée (anneau et demi-disque), numéro 738.
- Liste d'ADJ Mode Setting (`0x53de6790`) recopiée avec 18 en dernier ; sa longueur est fixée par un petit relais à l'endroit de
  `add r6,r4,#0x13` (`0x531dce68`) : 20 sur le Monochrome (numéro de modèle 2), 19 ailleurs.
- Limite : les relais du nom et de l'icône de la fonction 18 valent pour tous les modèles du fichier (le Framerate du GR IV non Mono
  n'a plus de nom dans l'ADJ) ; incompatible, pour l'instant, avec l'aperçu d'exposition (mêmes points d'accroche, la construction
  échoue franchement) : à fusionner avant d'en faire une option du produit.
- Vérifié en émulation : enregistrement 18 seul changé, gestionnaires (compte, courante, fixer, dessin et au-delà), nom et icône (autres
  fonctions comme l'officiel), longueur de liste (3 modèles, registres conservés), liste. Pas testé sur le boîtier.

### Résultats sur le boîtier : build de test 4 (Mono 1.11, 2026-11-20, rapportés par l'utilisateur)

- Levier ADJ : s'ouvre normalement, sans gel. **Red Filter** proposée dans ADJ Mode Setting et fonctionnelle une fois affectée (nom, icône, Off/On).
- Suppression de la vidéo : onglet Movie absent, lignes Still/Movie et Movie Edit absentes, Framerate et Still/Movie absentes des listes Fn. Aucun reste de vidéo signalé.
- Listes Fn étendues : Flash Exposure Comp. et Airplane Mode proposées et actives (Fn, pavé, Wireless).
- Diagnostic des codes de touches : le texte s'affiche (date et codes lus en haut à gauche de l'image en lecture).

### Codes de touches du Mono 1.11 : relevé sur le boîtier (build de test 4, 2026-11-20)

Lecture : le diagnostic imprime deux mots, chacun octet de poids fort en premier ; l'anneau se lit octets 0 à 6, le dernier octet est
la prochaine case ; ordre chronologique : à partir de cette case. Décimal. Les gestes ne sont pas notés par l'utilisateur : l'ordre
est reconstruit (à confirmer).

| Touche | Appui court | Appui long | Certitude |
|---|---|---|---|
| Bas | 29, 31 | 29, **30**, 31 | forte (vu seul) |
| Gauche | 32, 34 | 32, **33**, 34 | forte |
| Droite | 35, 37 | 35, **36**, 37 | forte |
| Haut (Macro) | 26, 28 | 26, **22**, 28 | moyenne (code de maintien 22, vu deux fois) |
| OK | 50, 53 | 50, **51**, 52 | moyenne |
| Fn | 24, 25 (probable) | 24, 25, sans code de maintien (probable) | faible |
| Molette avant | 9, 10 | | probable (comme le GR III) |
| ADJ enfoncé ? | 13 | | faible |

Les touches du pavé gardent les numéros du GR III (haut 26/27/28, bas 29/30/31, gauche 32/33/34, droite 35/36/37) ; le maintien répété
n'apparaît qu'une fois (doublons consécutifs omis). À confirmer : Fn, ADJ, le 22 de la touche haut.

### Appuis longs GR IV Mono : plan (2026-11-20, décision de l'utilisateur : réglage dans le menu du boîtier)

- Ordre des gestes confirmé par l'utilisateur (un geste, une photo, une photo à blanc) : molette avant, Fn court, Fn long, haut court,
  haut long, bas court, bas long, gauche court, gauche long, droite court, droite long, OK court, OK long, puis ADJ (seul 13 apparaît :
  probablement ADJ enfoncé). Fn = 24 (appui) et 25 (relâchement), sans code de maintien ; molette avant = 9 et 10.
- Écran « Fn Button Setting » : les lignes sont des enregistrements de 0x4c octets d'une table commune (`0x53dd007c`, premier titre 0x1f9),
  une ligne de sous-menu par réglage ; ajouter cinq lignes à ce sous-menu revient à ce qu'`adjslots` a dû faire (un enregistrement de
  sous-menu ne tient que cinq lignes) : trop lourd pour un premier pas.
- Piste retenue : cinq lignes « Hold » dans l'onglet Customize (même mécanisme que les lignes Exposure Preview et Soft Focus du menu photo :
  `addListRecords`, `hookControllerFactory`), une liste de fonctions par touche (les fonctions des listes Fn, filtrées par modèle).
- Exécution : filtre à l'entrée d'`OnEvent` (`0x53258098`) comme `gr3x/hold.ts` ; la fonction Hold est exécutée par un appui et un relâchement
  de Fn injectés (Fn = 24 / 25) avec le réglage de Fn (`obj + 0x1468`, getter `0x5329f50c`) échangé le temps de l'appel : la touche haut n'a
  pas de réglage propre, Fn sert de porteur pour les cinq. Fn court ne change pas sans Hold ; Fn long = durée entre 24 et 25 (`tk_get_otm`).

### Appuis longs : moteur de test (2026-11-20) : `holdbuttons.ts`, option de test `holdTest`

- Fn = 24 appui / 25 relâchement : confirmé par la lecture de la traduction (`0x5325825c`, type brut `0x1b`, état 2 puis sous-état 0 -> 24, état 1 -> 25).
- Port de `gr3x/hold.ts` : filtre à l'entrée d'`OnEvent` (`0x53258098`, chaîné après le diagnostic des touches), vue en direct seulement (contrôleur
  `0x08000000` / `0x08000002`, lu par `0x53240cac`, `0x53240e20`, `ldr r0,[r0]`), horloge `tk_get_otm` = `0x53067d94` (vérifié : mêmes mots que
  `0x53050b7c` du GR III), état et heure dans les mots libres `0x55839030` et `0x55839020`. La fonction Hold est exécutée par un appui et un
  relâchement de Fn injectés (24 / 25) avec l'octet de fonction de Fn (objet des réglages + `0x1000` + `0x468`, getter `0x5329f50c`) échangé
  le temps de l'appel : la touche haut n'a pas de réglage, Fn sert de porteur. Seuil de Fn : 600 ms. Appui court : le filtre rejoue l'appui puis
  laisse passer le relâchement. Fonctions de ce build (octets dans le fichier) : Fn 21 (ISO), haut 45 (Red Filter), bas 32 (Shake Reduction),
  gauche 15 (Aspect Ratio), droite 26 (Drive Mode).
- Vérifié en émulation (`tools/gr4v121/holdbuttons_probe.py`, 37 cas : passage des touches sans Hold, hors vue en direct, court / long de chaque
  touche, champ de Fn restauré, pile intacte, seuil de Fn à 599 et 600 ms). Pas testé sur le boîtier.
- Restent : les cinq lignes « Hold » dans Fn Button Setting (décision de l'utilisateur, comme sur GR III) et les octets de réglage à la place de la
  table ; pas de garde « le pavé déplace le point AF » (analogue du GR III non trouvé, sans effet tant qu'aucun Hold n'est réglé).
- Test 5 sur le boîtier : **aucun appui long ne fonctionne** (2026-11-20). Cause probable : la garde « vue en direct » (contrôleur `0x08000000` ou
  `0x08000002`, valeurs du GR III) ne correspond pas au GR IV : seul `0x08000000` a une table de touches (`0x53243ec4`, entrées Fn 24, haut
  26 à 28, bas 29 à 31, ...), les ids `0x0800000c/e/10/12/16/17/18` ont d'autres gestionnaires. Test 6 : garde élargie à toute la famille
  `0x08xxxxxx` et mesure de l'identité du contrôleur (octet bas) à chaque événement d'une touche à Hold, imprimée par la datation (option
  `holdDiag`). Remarque : les codes 21, 22, 23 sont produits par la traduction (`0x53258790`, `0x53258968`, `0x5325863c`) pour un autre type
  brut : le 22 vu avec la touche haut longue n'est peut-être pas le maintien de la touche haut mais cet autre événement.
- Test 6 sur le boîtier : bande `00000000 03000000` après cinq appuis courts (10 événements) : l'identité du contrôleur a toujours l'octet bas 0
  (`0x08000000`) : **la garde n'est pas en cause**. L'objet des réglages (`0x53241240` : `0x550832a8`) est bien dans la plage testée. Hypothèse
  suivante : les codes de maintien ne viennent plus (ou pas) quand l'appui est retenu : test 7 déclenche aussi par la durée à tous les
  relâchements (comme Fn), et la bande note les étapes du filtre (0x10 + touche appui, 0x20 maintien, 0x30 relâchement, 0x40 appui rejoué,
  0x80 fonction lancée, 0xA0 retour ; touches 0 Fn, 1 haut, 2 bas, 3 gauche, 4 droite). Émulation : 45 cas.
- Test 7 sur le boîtier (marqueurs de la bande, 5 photos) : le filtre détecte et lance sur les cinq touches (`80`/`A0` Fn, `81`/`A1` haut par la
  durée ; `A2`, `A3` bas et gauche avec une rafale de codes de maintien `22`, `23`, `24` ; droite idem) mais aucune fonction ne s'exécute.
  Cause : l'octet échangé était **`0x1468`**, qui n'est pas le réglage de Fn. Les getters des réglages de touches sont contigus
  (`0x5329f500 + 0xc * k`, octets `0x1468 + k`) ; `0x5329f50c` (octet **`0x1469`**) est celui que lisent les gestionnaires de Fn
  (`0x5339c22c`, `0x5339eb9c`, `0x533a0448`, l'aide `0x5351ca60`), `0x5329f53c` / `0x5329f548` (`0x146d` / `0x146e`) ceux du Wireless court et long
  (`GetEventSwitchWlan`), `0x5329f554` (`0x146f`) celui de Focus. Le champ `0x1468` n'est lu que par l'aide `0x5351c8b4` (une ligne avant Fn).
  Correction : `FN_OFFSET = 0x469`. Build de test 8.

### Lignes Hold dans Fn Button Setting : étude statique (2026-11-20)

Les appuis longs du test 8 fonctionnent sur le boîtier (l'utilisateur, 2026-11-20). Étude de l'écran « Fn Button Setting » du GR IV :
- Contrôleur `FnButtonCustomController` : table de méthodes `0x53dd42c8` (destructeur `0x531e97d0`, **constructeur `0x531ea034`**), `FnListController`
  `0x53dcc900`. Le constructeur crée 7 widgets de l'écran depuis la table `0x53dd40d4` (descripteurs de 0x18 octets : panneau, titre, liste ...),
  puis `0x531e9d20` met en place la **liste de 6 lignes** (`mov r2,#6`, six octets de type `0x22`, `0x5359453c(liste, types, 6, 0x3a)`, comme
  `0x53394610(liste, types, 8, 0x3a)` du GR III), `0x531e9c04` (valeurs / aide), titre `0x1f7`.
- Lignes (elements de 0x4c octets, `0x53dd007c ...`, titre en `+0x3c`) : Fn Button 0x1f9, ISO Button 0x1ff, Drive Button 0x201, White Balance Button 0x203,
  Image Control Button 0x205, Movie Button 0x207, Hold Movie Button 0x209, Focus Settings 0x2c, Keep AE Lock 0x20b, One Push AE in M Mode 0x20f,
  Shutter Button Setting 0x211 (la liste visible a 6 lignes, genres 0 à 5 : table d'octets `0x53dd4310`).
- Ouverture d'une ligne : `0x531e9b14` : genre -> identifiant de contrôleur `0x020000e5` (0), `e6` (1), `e7` (2), `e8` / `e9` (3, selon `0x5340171c` : Mono),
  `ea` (4), `eb` (5) ; valeurs / aide aux sites `0x531ea0e0`, `0x531ea19c`, `0x531ea534` (tables de sauts à 6 cas), boucles `cmp r4,#6` en `0x531ea634`,
  `0x531ea6b4`, `0x531eadb4`, `0x531eaf94`, arrêt de la dernière ligne `0x531ea35c` / `0x531ea444`.
- Pour ajouter cinq lignes (Hold Fn, haut, bas, gauche, droite) : agrandir les six octets de types, les tables de genres et d'éléments, un cas de plus
  à chacun de ces ~10 sites, cinq identifiants de contrôleur et cinq enregistrements de liste (celui d'une ligne existante avec nos « fixer » et « est courant »
  qui lisent les octets Hold). Même chantier que `wb-button.ts` du GR III.

### Ligne « Hold Fn » dans Fn Button Setting : étape 1 (2026-11-20, test)

`holdlines.ts` (option de test `holdLines`, avec `holdTest`), sonde `tools/gr4v121/holdlines_probe.py` (45 cas). Une ligne, « Hold Fn Button », sous les six lignes :
- Écran : 7 lignes de type `0x22` (`0x531ea084` appelle notre mise en place), genre 6 (octet `0x53dd4316`, mot `0x53dd4314`), boucles `cmp r4,#6` -> 7
  (`0x531ea634`, `0x531ea6b4`), valeur dessinée pour le genre <= 6 (`0x531ea684`), dernière ligne `0x531ea444` -> 6 ; titre `0x531ea524` (texte 1040),
  valeur courante `0x531ea18c` (l'octet Hold), ouverture `0x531e9b14` (contrôleur `0x020000ec`, qui tombe dans le défaut de l'usine `0x53187df8`
  = le FnListController mis en cache), description `0x531ea0b8` (le genre 6 lit comme le 0).
- Liste : enregistrement 127 = celui de Fn Button (73) avec nos « fixer » et « est courante » sur l'octet Hold ; SetCurrentMenu fait le lien.
- Les réglages des lignes natives : Fn `0x925`, ISO `0x926`, Drive `0x927`, WB / Image Control `0x928`, Movie `0x929`, Hold Movie `0x92a`, Focus `0x92b`,
  Keep AE Lock `0x92c` (getters `0x532a0dfc + 8 k`, octets de l'objet des réglages) ; le réglage « vivant » lu par les exécuteurs est `0x146x` (Fn `0x1469`).
- L'octet Hold est en RAM (`0x55839032`, non sauvegardé : Off à chaque allumage) : les octets sauvegardés viendront ensuite.

### Lignes Hold : étape 2, cinq lignes rangées par touche, octets sauvegardés (2026-11-20, test)

Étape 1 validée sur le boîtier (la ligne « Hold Fn Button » s'affiche, s'ouvre et enregistre, l'appui long de Fn la lit). Étape 2 (`holdlines.ts`, 201 cas
dans `holdlines_probe.py`, `holdbuttons_probe.py` repassée sur le fichier) :
- Onze lignes, dans l'ordre demandé par l'utilisateur : Fn Button, Hold Fn Button, ISO Button, Hold ISO Button, Drive Button, Hold Drive Button, (White Balance /
  Image Control) Button, Hold (White Balance / Image Control) Button, Hold Macro Button, Movie Button, Hold Movie Button. La table des genres (11 octets, nouvelle,
  cinq lecteurs repointés) donne l'ordre ; boucles, dernière ligne, valeurs jusqu'au genre 10.
- Correspondance Hold -> touche à confirmer sur le boîtier : ISO = gauche, Drive = droite, la quatrième ligne = bas, Macro = haut (celle du GR III).
- Octets des réglages : lancement `UserDataInitValue` (`0x5354754c`, bloc par défaut `0x5508ba28`) émulé (`/scratchpad/initwrites.py`) : les décalages d'enregistrement
  jamais écrits sont ceux déjà pris par GR Mod (`0x109..0x10b`, `0x489..0x48b`, `0x90f`, `0x94b`, `0x99a`, `0x99b`) et d'autres : retenus `0xf9`, `0xfa`, `0xfb`, `0xe6`, `0xe7`
  (aucun accesseur ne les lit), soit `0x550832ac + décalage` ; ils suivent l'enregistrement (U1 à U3, Save / Load Settings). Valeur lue au delà de 45 : Off.
- Les contrôleurs `0x020001e0 .. 0x020001e4` sont remplacés par `0x020000ec` pour l'usine seulement (`hookControllerFactory`) : elle rend le FnListController en cache ;
  SetCurrentMenu les relie aux enregistrements 127 à 131 (copies de l'enregistrement 73, nos « fixer » et « est courante »).

## GR IV Mono : ligne « Macro Button » et fonction « Macro Mode » (2026-11-20)

- Fonction 46 = « Macro Mode » : appui court natif de la touche haut (codes 26 puis 28 réinjectés par le filtre de touches `orig`).
  Texte : le 184 du boîtier (« Macro Mode »), icône : fleur dessinée, n° 739 (`installMacroIcon`). Ajoutée à la liste A seulement
  (`fnlists.ts`, paramètre `macro`). Le filtre des fonctions 0x531d7be0 l'accepte. Preuve : sondes `holdlines_probe.py` (247 contrôles),
  texte et icône identiques au firmware officiel pour les autres fonctions.
- Ligne « Macro Button » (genre 11) dans Fn Button Setting, entre « Hold Image Control/WB Button » et « Hold Macro Button » (12 lignes).
  Octet propre : enregistrement + 0x7a (`MACRO_BYTE`) : 0 = Macro Mode (natif), 255 = Off, sinon la fonction. Liste de contrôleur 0x020001e5.
- `holdbuttons.ts` : la touche haut exécute sa fonction propre (octet 0x7a) ; les autres touches avec la fonction 46 (octet vivant ou Hold)
  injectent 26 puis 28. Sonde `holdbuttons_probe.py` (48 contrôles) : défaut natif, fonction, Off, 46 sur Fn / bas / gauche / droite, Hold 46.
- Non vérifié : si le réglage natif des lignes Fn / ISO / Drive / 4e accepte la valeur 46 et si le miroir vivant la suit (à voir sur le boîtier).

## GR IV Mono : les boutons personnalisés deviennent une fonction du produit (2026-11-20)

- Les options de test `fnAll`, `holdTest`, `holdLines` et `adjRedFilter` sont remplacées par une seule fonction `customButtons`
  (`ExtensionFeatures.customButtons`, option moteur `customButtons`, case « Custom buttons » de la page Features).
  Elle comprend : toutes les fonctions sur toutes les touches (`fnlists.ts`), les lignes Hold et la ligne Macro Button
  (`holdlines.ts`), le filtre des touches avec appuis longs (`holdbuttons.ts`, réglages lus en direct dans l'enregistrement
  des réglages) et ADJ Red Filter (`adjredfilter.ts`).
- Enregistrement dans le micrologiciel : octet de fonctions n° 2, bit 64 (`package.ts`), relu par `inspect`.
- Ordre d'installation (contraintes trouvées en combinant avec les autres fonctions) :
  1. listes Fn, filtre des touches, icône Macro, icône Red Filter : avant les menus ;
  2. lignes Hold et Macro Button : après le tampon date, l'aperçu d'exposition et le menu HDR, car l'usine de contrôleurs
     (0x531871bc) n'accepte qu'un seul premier accroc attendu par `installDateStampMenu`, et la table des listes est copiée
     par plusieurs ajouts ;
  3. ADJ Red Filter : après l'aperçu d'exposition. `installAdjRedFilter(patch, table)` travaille sur la table copiée par
     l'aperçu, chaîne ses accroches de nom et d'icône à celles déjà posées, et relit longueur et contenu de la liste.
- Preuves : sondes d'émulation sur le build « boutons seuls » et sur le build avec toutes les autres fonctions
  (`holdlines_probe.py` 247 contrôles, `holdbuttons_probe.py` 48, `adjredfilter_probe.py` avec `--official` pointant sur un build
  de référence sans boutons personnalisés, `nomovie_probe.py`), test `core/test/gr4-custombuttons.test.ts`.
- Un seul fichier firmware sert le GR IV, le GR IV HDF et le Monochrome : la fonction est proposée pour les trois, mais seul le
  Monochrome a été essayé sur boîtier. Les libellés sont en anglais (21 langues du boîtier), l'interface en zh et en.

### Images de description de Fn Button Setting (2026-11-20)
- La description sous la liste (fonction 0x531ea0b8) affiche deux images : en haut une image 340 x 160 de la place du bouton
  (icônes 622 Fn, 695 ISO, 696 Drive, 697 4e bouton, 74 Movie), en dessous la vue de côté 120 x 160 (88 ou 372).
- Les lignes Hold lisent maintenant le genre de leur touche (Hold ISO : 695, Hold Drive : 696, Hold Image Control : 697).
- Macro Button et Hold Macro : image n° 740 fabriquée (`drawMacroPicture`, holdlines.ts) : celle de Drive, dont la pastille
  (pixels qui diffèrent entre les images ISO et Drive) est déplacée de 18 pixels vers la gauche et 17 vers le haut, au sommet de la croix.
  Preuves : image rendue et relue dans le fichier construit, sonde `holdlines_probe.py` (260 contrôles, id d'image par ligne).

## Page lue : autofocus plus rapide dans la pénombre (gr.nflaschel.de, 2026-11-20)

Source : https://gr.nflaschel.de/ (recherche personnelle de nflaschel, GR IIIx firmware 1.60, novembre 2026, non affiliée à Ricoh).
Aucune licence indiquée sur la page ; l'auteur ne propose pas le firmware modifié en téléchargement. Les notes de travail restent privées.

- Résultat annoncé : de 23 à 39 % de temps de mise au point en moins en lumière faible (médiane 660 ms → 401 ms), sans changement en bonne lumière
  (-9 à +2 %), 0 échec sur 180 appuis patchés (1 sur 165 en origine). Testé sur un seul boîtier, sur trépied, quelques scènes intérieures ;
  la netteté des photos n'a pas été vérifiée.
- Principe : l'AF final vient d'un balayage de contraste. Deux réglages ne servent qu'ensemble : une marge d'acceptation du pic plus basse, et
  49 images/s au lieu de 29 dans le mode le plus sombre.
- Les cinq changements et leurs adresses (firmware 1.60) :
  1. marges de base, 6 flottants à 0x53c16bb0 (environ 570 à 600) : multipliées par 0,32 ;
  2. fonction de la marge à 0x5340c590 : mise à l'échelle en lumière faible (b/y) adoucie en (b/y)^0,875 (le code n'est pas donné) ;
  3. nombre d'échantillons en baisse avant acceptation, à 0x53c16cc0 : 3 → 2 ;
  4. plancher de montée (mode 0), à 0x53c16d14 : 0,02 → 0,014 ;
  5. « NO29 », à 0x533f4b10 : `movhi r3,#3` → `#2` (49 images/s là où l'appareil choisirait 29).
- Coûts signalés : mauvais objet dans une scène à deux objets (3 appuis sur 85, non significatif), dispersion plus large à 49 images/s,
  risque d'échec dans le noir presque complet (une règle de repli à 29 images/s sous une luminosité mesurée serait préférable).
- Ce qui n'aide pas : forcer une cadence partout, raccourcir l'attente avant balayage, supprimer le lissage sur 3 images, changer le pas de
  l'objectif (7 à 8 impulsions par image est l'optimum à 49 images/s).
- Vérification faite ici : les valeurs d'origine aux adresses 1 (6 marges 569,2 / 569,2 / 574,5 / 597,8 / 563,3 / 563,3), 3, 4 et 5 sont
  **identiques dans nos programmes GR IIIx 1.60 (fwdc243b) et GR III 2.10 (fwdc239b)**. L'adresse 2 (fonction de marge) n'a pas été lue.
- Non applicable en l'état au GR IV Monochrome (autre programme, autres adresses).

### Autofocus en pénombre : ce que j'ai vérifié dans nos firmwares (2026-11-20)
- GR III 2.10 et GR IIIx 1.60 : mêmes adresses, mêmes valeurs d'origine (marges, 3 échantillons, plancher 0,02, `movhi r3,#3` à 0x533f4b10).
- La fonction de marge 0x5340c590 (même code dans les deux) : base = table[mode] ; rapport y = luminosité / (r2 >> 2) ; la marge devient
  base / y ; sauf si base > y, auquel cas la valeur est renvoyée telle quelle ; sinon elle est bornée par un plancher (0,25, à 0x53c16bd4)
  puis passe par la fonction 0x53153ba8, qui a l'allure d'une racine carrée avec contrôle de domaine (argument négatif = erreur).
  **La page décrit « (b/y) devient (b/y)^0,875 » sans donner son code : je n'ai pas pu retrouver exactement l'exposant d'origine.**
  Ce cinquième changement n'est donc pas reproduisible sans le patch de l'auteur ou une mesure de la fonction dans l'émulateur.
- GR IV Monochrome 1.11 : pas la même table. Une table de marges plus grande, de la même famille (569,2 / 574,5 / 597,8 / 563,3 et d'autres
  valeurs 521 à 578) se trouve à partir de 0x53ee0fd8. Les autres emplacements (échantillons, plancher, choix de cadence) n'ont pas été
  cherchés. Les mesures de la page ne valent que pour le GR IIIx : un portage GR IV demande ses propres mesures sur boîtier.

### Test AF en pénombre, GR III 2.10 (2026-11-20)
- Option de moteur `afDim` (`fw/gr3x/af-dim.ts`, `adj.ts`, `ratio-recipe.ts`, `engine.ts`), pour l'instant sans case dans l'interface : neuf mots changent
  (6 marges x 0,32, 3 → 2 échantillons, plancher 0,02 → 0,014, `movhi r3,#3` → `#2` à 0x533f4b10). Les autres changements de la page
  (exposant 0,875 de la fonction de marge) ne sont pas faits. Test `core/test/gr3x-af-dim.test.ts`.
- Un build GR III 2.10 d'essai (1 ratio, sans autre option) et une référence sans `afDim` ne diffèrent que par ces neuf mots et l'enregistrement de la recette.

### Dépôt de l'auteur : nils-fl/RicohGR (2026-11-20)
- Dépôt public, licence **MIT** (Nils Flaschel), cloné en lecture seule (aucun code exécuté). Il contient l'étude de l'AF du GR IIIx 1.60, des outils
  Python, un build d'AF testé (`tools/af_firmware.py`, 19 mots, flashé sur son boîtier le 2026-11-20) et des documents HTML.
- Le build d'AF = « X875 + FALLS2 + OPT + NO29 » : exposant 0,875 (dix mots de code à 0x5340c5f0 : trois `vsqrt` et un `vdiv`),
  2 échantillons, marges x 0,32 (six mots de données), plancher de montée 0,014, `movhi r3,#3` → `#2`.
- **Vérifié chez nous** : les dix mots de code d'origine à 0x5340c5f0 sont identiques dans notre GR III 2.10 et notre GR IIIx 1.60.
  Les 19 mots de notre option `afDim` sont maintenant les mêmes que ceux de son outil (comparés un à un, valeurs des flottants comprises).
- La fonction de marge (que je n'avais pas su décoder) : y = luminosité par pixel, b la base du mode ; d'origine, la marge vaut sqrt(max(b/y, 0,25))
  quand y >= b mais b/y quand y < b ; le patch retire le retour anticipé et applique x^0,875.
- Crédit ajouté à `credits.json`. Son code n'est pas copié : nous reprenons ses valeurs d'adresses et de mots (faits techniques), avec crédit.
- Il décrit aussi : un banc d'essai Wi-Fi en RAM (carte SD, script d'ingénierie du boîtier), un journal d'AF intégré, des recettes dans les emplacements Custom 1/2
  (non testé), des conseils de reprise du boîtier. Pas encore lus en détail ici.

## Mesure de la durée d'AF par le date imprint, « voie 2 » : plan (2026-11-21)

Demande du 2026-11-21 : mesurer la durée réelle de la mise au point sans téléphone, en l'imprimant sur la photo avec le date imprint, pour
comparer le firmware A (référence) et B (AF plus rapide). Tout est consigné ici ; rien n'est encore codé.

### Ce qui existe déjà chez nous (GR III 2.10 / GR IIIx 1.60)
- Un **anneau de recherche** de 8 octets à 0x558043a8 (`GR3X_DIAL_TABLE`, `dial-probe.ts`) : sept octets, le huitième est l'index. Le module de
  date (`datestamp.c -DKEY_DIAG`, option `grainTag: 'keys'`) l'imprime après l'étiquette de grain : chaque octet s'imprime sur **deux chiffres
  (valeur modulo 100)** ; 246 n'imprime rien. Notation `gr3xRingNote` (play-probe.ts).
- Le temps : `tk_get_otm` 0x53050b7c (millisecondes depuis le démarrage, mot bas à [sp+4]), déjà utilisé par `hold.ts`.
- Des sondes d'émulation (Unicorn) pour ce genre de crochet (`tools/gr3x/*_probe.py`).
- Contrainte : l'impression par l'anneau n'existe que dans un build avec le mode pellicule, le grain et le date imprint (`adj.ts` : « grain tag: only
  with the grain and the date imprint stage »). Le build de mesure sera donc un build GR Mod Film complet.

### Ce que dit le dépôt de l'auteur sur le code d'AF (nils-fl/RicohGR, MIT) et que j'ai relu dans notre firmware
- L'AF par contraste est dans CafProcess / CafDetection / CafWobbling (0x533f3d18 .. 0x53417990). Le répartiteur par image est **0x5340a2bc** :
  il lit le code d'action à `this + 0xc44c` (`ldrh r4,[r6,r3]`, r6 = this + 0xc000), l'aigrille (1, 2, 4, 8, 0x10, 0x20, 0x40, 0x80) et réécrit le
  nouveau code en 0x5340a354 (`strh r4,[r6,r1]`, r1 = 0x44c) à sa sortie commune (0x5340a344).
- Phases d'un appui d'après ses traces (lumière faible) : attente de l'objectif (code 2, environ 210 ms), balayage (code 4, environ 335 ms à 29 images/s),
  acceptation et fin (codes 8 et 128, environ 70 ms) ; total médian 618 ms en stock.
- La valeur d'un code « repos » n'est **pas** documentée : je ne sais pas si le répartiteur est appelé hors AF.

### Conception
1. Crochet unique à la sortie commune du répartiteur (0x5340a354) : l'instruction `strh` est remplacée par un branchement vers notre code, qui
   exécute l'instruction d'origine et garde tous les registres et les drapeaux (comme `dial-probe.ts`). Coût : une vingtaine d'instructions par image
   (200 images/s au plus), sans effet sensible sur l'AF.
2. À chaque **changement** de code d'action : lire l'heure, attribuer le temps écoulé depuis le changement précédent à la phase de l'**ancien** code,
   enregistrer le total depuis le premier changement d'une série.
3. Sorties imprimées (en dizaines de millisecondes, plafonnées à 99) : attente, balayage, fin, total, nombre de changements, dernier code, drapeau d'AF
   confirmée. Elles décrivent l'**AF qui précède la photo**.
4. Mémoire : 16 octets environ de plus que l'anneau. La zone de mise à zéro de la ronde 10 (76 octets avant 0x558043c0) est presque pleine
   (rouleau de pellicule, touche WB, mot de look, copie des réglages) : l'attribution doit être faite avec soin, et vérifiée par la sonde.

### Étapes proposées (chacune validée avant la suivante)
- **T-AFT0** (statique, fait ici) : crochet et champs identifiés ; les quatre inconnues ci-dessous restent à lever.
- **T-AFT1** : build qui note, à chaque changement de code, le **nouveau code et le temps écoulé** dans l'anneau (7 octets : environ 3 changements
  seulement). Objectif : découvrir la vraie suite de codes d'un appui sur le boîtier (le répartiteur est-il appelé hors AF, quel est le code de repos).
  Sonde d'émulation du répartiteur avec un faux objet avant tout flashage.
- **T-AFT2** : le chronomètre par phases (point 3) ; 10 appuis, vérification contre le téléphone sur 3 appuis.
- **T-AFT3** : l'A/B proprement dit (fichiers A et B identiques à 19 mots près, chacun avec le chronomètre), protocole du 2026-11-21.

### Inconnues et risques
1. Le répartiteur est-il appelé en continu ou seulement pendant un AF ? (T-AFT1)
2. Valeur du code de repos, et code qui marque « mise au point confirmée » (8 puis 128 ?). (T-AFT1)
3. Mots de RAM libres pour l'état du chronomètre. (étude de `round10.ts`, sonde)
4. Le chronomètre doit couvrir ce que l'utilisateur appelle « temps de mise au point » (demi-appui jusqu'au cadre vert) : l'attente avant le premier code
   d'action n'est peut-être pas comptée. À comparer au téléphone une fois (T-AFT2).
5. Un crochet dans le code d'AF : une erreur peut figer l'appareil. Atténuation : sonde d'émulation du répartiteur (registres, drapeaux, pile), chemin
   de retour toujours à l'instruction d'origine, build d'essai seulement.
6. Le build de mesure est un build film complet : l'utilisateur doit confirmer les options qu'il utilise d'habitude sur son GR III.

### T-AFT1 : fait (2026-11-21)
- `fw/gr3x/af-time.ts` (option de test `afTime`, avec `grainTag: 'keys'`) : crochet à la sortie du répartiteur d'AF (0x5340a354) ; à chaque changement du code d'action,
  une case de l'anneau : dizaines = durée de l'ancien code en pas de 50 ms (9 = 450 ms ou plus), unités = rang du bit de l'ancien code + 1. Heure du dernier changement
  au mot 0x55804388 (celui de la sonde de film, exclue de ce build).
- Preuve : `tools/gr3x/af_time_probe.py` (11 contrôles : registres, stockage, codage, bouclage de l'anneau). Build : build film complet (mode pellicule, grain, boutons,
  Save/Load, 2 films, ratio 65:24, SR par vitesse, AF Point) + `afTime` ; auto-contrôles passés.
- Protocole de test : `docs/protocole-T-AFT1.md`.

## GR IV Monochrome : recettes depuis une LUT dans l'application (2026-11-21)
- `core/src/color/mono.ts` : axe neutre de la LUT (moyenne des canaux, 256 points), coloration (seuil 2 / 255) et mélange des canaux (seuil 8 / 255) signalés ;
  courbe `c[i] = 16383 × LUT(S[i] / 16383)`, `S` = courbe verte de Monochrome Standard du firmware. Certitude : élevée (méthode validée sur boîtier en M3a-6 et M3b).
- Fichier construit par le site : vérifié par le moteur, sonde `mono_recipe_probe.py` 56 / 56. Détails : `docs/gr4-mono-recettes-etude.md` section 13.

## Vérification des mots de RAM partagés, GR III 2.10 / IIIx 1.60 (2026-11-22)
- Suite au gel du GR IV (les boutons Hold écrasaient le pointeur du module des places, `docs/gr4-mono-recettes-etude.md` 14.7) :
  même vérification sur le GR III. Zone des variables : les 76 octets de la ronde 10 (0x55804374..0x558043BF, remis à zéro au
  démarrage, `round10.ts`).
- Méthode : firmware complet construit comme le site (mode pellicule et toutes ses options, boutons Hold, date, 9 films, 7 ratios,
  sans vidéo, AF Point, Memory U, vitesses SR), puis le même sans boutons Hold ; pour chaque mot de la zone, nombre de sites du code
  ajouté qui l'adressent ; puis, pour chaque accès, octets réellement lus ou écrits (taille et décalage).
- Résultat : **aucun conflit dans les firmwares livrés**. Les mots des boutons Hold (0x558043A0, 0x558043BE..BF) ne sont adressés que
  par eux ; chaque autre mot appartient à une seule fonction ; le seul octet atteint depuis deux bases (0x5580439D) l'est par le mode
  pellicule lui-même (KEY_LAST + 7 + 6 et KEY_LAST + 13, l'étape du message). Le bouton WB n'utilise que 3 octets de 0x55804394
  (0x55804397 reste au mode pellicule).
- Partages connus, réservés aux builds de test, documentés dans le code : 0x55804388 (sonde de film, mesure AF T-AFT1 ; non utilisé
  par l'image d'extinction livrée), 0x55804390 (anneau de touches de diagnostic, bouton WB), 0x55804398 (file du grain, diagnostic),
  0x558043A0 (journaux des formes de test du mode pellicule, recherche T-DOF5), 0x558043A8 (sonde des molettes), 0x558043B6 / B7
  (diagnostics SR). Ils ne doivent pas être combinés avec les fonctions livrées correspondantes (c'est le cas aujourd'hui).

## 1.3.5 : mode pellicule en bêta, SR par vitesse en option bêta (2026-11-22)
- Demande : le mode pellicule passe en bêta sur le GR III / IIIx (rien sur le GR IV Monochrome) ; la stabilisation selon la vitesse
  devient une option bêta activable dans l'application, car l'objectif vibre encore à certaines vitesses malgré l'hystérésis de 2/3 IL
  (`srHyst`, depuis la 1.0.0-RC2). La vibration n'est donc pas corrigée : l'option est coupée par défaut.
- Application : interrupteur « SR by shutter speed (beta) » sur la page Features (GR III / IIIx complets seulement, enregistré dans le
  projet). Sans lui, le build ne contient plus la liste de vitesses (`srSpeed` absent). Le titre « Film mode (beta) » marque le mode
  pellicule ; il n'est proposé que sur la famille GR III / IIIx (`filmModeChoosable`).
- Risque identifié : un boîtier passé par un build avec vitesses garde dans l'octet de Shake Reduction (`+0x4f6`, par BOX) une valeur
  2.. (une vitesse). Le menu natif ne connaît que 0 (Off) et 1 (On). Correction : la garde des réglages (`guard.ts`, option `srClamp`)
  ramène toute valeur supérieure à 1 à 1 (On), au chargement des réglages, à la sauvegarde et au rappel d'un mode U.
  Code : `ldrb r2,[r0,#0x4f6]; cmp r2,#1; movhi r2,#1; strbhi r2,[r0,#0x4f6]`.
- Rejouabilité : la recette du build enregistre le drapeau à part (`srGuard`, ronde 10 seulement, jamais avec `srSpeed`) ; les
  fichiers 1.3.4 et antérieurs (sans drapeau) se reconstruisent à l'identique. Vérifié : un build 1.3.4 complet, un build 1.3.5 sans
  l'option et un avec l'option sont tous reconnus et vérifiés par l'inspection.
- Émulateur (Unicorn, fonction `fix` du build sans l'option, trouvée à 0x540F68D0, appelée par `fixAll` et par le rappel) : les 256
  valeurs de `+0x4f6` sur des enregistrements aléatoires ; 0 et 1 inchangées, 2..255 donnent 1, aucun autre octet modifié
  (0 écart). Le build avec l'option ne contient pas ce code. Certitude : forte pour le code ; le comportement du menu natif avec la
  valeur 1 est celui d'origine.
- Site (Chromium, build de production, firmware 2.10) : les deux interrupteurs apparaissent sur la page Features ; firmware
  téléchargé option coupée : la garde contient le code et passe l'émulateur (0 écart) ; option activée : pas de garde, liste de
  vitesses présente. Suite complète : 512 tests réussis ; 5 échecs dus à des fichiers de test privés absents du conteneur
  (`official.decoded`, `B.bin`, `C.bin`, `q400.xmp`), sans lien avec ce changement.
- Reste à vérifier sur le boîtier (T-SRB1) : après un build 1.3.4 avec une vitesse choisie, flasher le build 1.3.5 sans l'option :
  Shake Reduction affiche On, la main SR est normale, pas de vibration.

## GR III : mode veille (recherche du 2026-11-26, firmware 2.10)

Demande du 2026-11-25 (« il n'y a pas de mode veille sur le GR3, c'est quelque chose qu'on va devoir ajouter »). Recherche
statique dans le firmware 2.10 (certitude forte, lu dans le code et les tables) : **le GR III a déjà une veille complète**,
distincte de l'extinction automatique.
- **Réglage** : `SetupSleep`, accesseur `0x532465ac` (mot `+0x9ac` de l'objet courant ; -1 = Off), à côté de
  `SetupAutoPowerOff` (`0x532465a0`, `+0x9a4`) et `SetupMonitorPowerSaving` (`0x532465b8`, LCD Auto Dim). Valeurs de la
  liste (`0x53b58f8c`) : 60, 180, 300, 600, 1800 s, Off, comme l'extinction automatique (`0x53b59130`).
- **Logique** : `0x5322a38c` (veille possible : réglage différent de Off et état de l'appareil compatible),
  `0x5322a3f0` (s'endormir maintenant), `0x5322a4a4` (délai en ms = réglage x 1000) ; même structure que l'extinction
  automatique (`0x5322a4c8`, `0x5322a540`, `0x5322a5f4`). Texte du firmware : « wake up from sleep. ».
- **Menu** : ligne 21 de l'onglet Setup (descripteur `0x53b36a54`), identifiant `0x020000b6`, dessin `0x53198a88`
  (titre, texte `0x24d`), choix `0x531b9260` ; page 7 de Setup avec Auto Power Off (ligne 20, `0x020000b5`) et LCD Auto Dim
  (ligne 22, `0x020000b7`). Texte anglais « Sleep Mode ». Aucune méthode de visibilité sur ces lignes, et aucune de nos
  fonctions (réglages masqués, verrouillage du rouleau) ne touche `0x020000b6`.
- Constat de la campagne V1 (B3) : « extinction automatique puis réveil » ne sauvegarde pas ; un réveil ne passe pas par
  l'allumage (bogue V1 de l'avance du film après une veille).

Conclusion : rien à construire avant une vérification sur le boîtier (une minute) : **Setup, page d'Auto Power Off :
la ligne « Sleep Mode » est-elle là ? La régler sur 1 min, attendre : l'écran s'éteint-il, et un appui à mi-course le
rallume-t-il aussitôt ?** Si la ligne est là et que la veille marche, la demande est satisfaite par le boîtier (reste à
vérifier que le mode pellicule sauvegarde le rouleau avant de s'endormir, voir la remarque « Sauvegarde » plus haut). Si
la ligne manque ou si la veille ne se déclenche pas, les conditions de `0x5322a38c` (`0x53233874(…, 2)` et l'état
`0x53548638` 2 ou 3) sont les premières pistes, à étudier dans l'émulateur.

## GR III : vibration résiduelle du SR par vitesse (analyse du 2026-11-26, statique)

Rappel : la SR est donnée au DSP (`DspStateService::SetStatus`, élément 8) par quatre appels de `0x5354ae2c`, dont
`0x53497bc4` à chaque changement de vitesse de la visée (événement `0x82`). Le boîtier renvoie lui-même la SR à chaque
changement de vitesse ; avec notre règle, chaque passage de la frontière la coupe ou la rallume, et chaque rallumage
recentre le capteur. L'hystérésis de 2/3 IL (1.0.0-RC2) a réduit les bascules, sans les supprimer (1.3.5 : option bêta,
coupée par défaut).
- Vérifié cette nuit : l'appel `0x5349786c` n'est **pas** une commande. La fonction `0x534977dc` (appelée en `0x534978bc`)
  copie l'état de prise de vue (vitesse en `+0xb4`, SR en `+0xb8`, ...) dans un grand tampon (`+0x73000`), celui des
  métadonnées de la photo : la SR qu'on y écrit ne sert qu'à l'information enregistrée.
- Hypothèses restantes : **H1** la vitesse de la visée varie encore de plus de 2/3 IL (mise au point par contraste,
  scintillement, changement de cadence de la visée en basse lumière), d'où des bascules ; **H2** un des envois (envoi complet
  `0x535785b4` aux changements d'état) lit une vitesse périmée et fait un aller-retour Off / On ; **H3** la vibration ne vient
  pas d'une bascule (elle existerait alors aussi option coupée, ce que T-SRB1 n'a pas montré).
- **Essai T-SRV1 (diagnostic, à construire quand l'utilisateur le voudra)** : seuil 1/60, hystérésis, et le journal existant
  (`srSpeed.diag` : l'anneau note 60 SR Off, 61 On, 62 Off par la vitesse) imprimé sur la photo par la date ; viser en
  pénombre jusqu'à la vibration, déclencher aussitôt. Des notes 61 / 62 en alternance : H1 ou H2 ; aucune : H3.
- **Correction envisagée si H1 / H2 (T-SRV2)** : ne plus décider pendant la visée. La visée garde la SR du menu (On), et la
  règle de vitesse ne s'applique qu'une fois l'exposition figée par l'appui à mi-course, puis la SR revient à On au
  relâchement : au plus un recentrage, au moment de l'appui, et seulement quand la vitesse est plus rapide que le seuil (là
  où la SR n'est pas utile). Prérequis : identifier l'événement de l'appui à mi-course et du relâchement (pistes : les
  événements `0x35`, `0x89`, `0xaa` du déclencheur vus dans `AdjModeController`, à confirmer avec l'anneau de touches), et
  vérifier que la décision lit bien la vitesse figée (`0x53548930`) à ce moment.

### Précision de l'utilisateur (2026-11-26) et chemin d'une veille à la demande
La veille existe sur le GR III (Sleep Mode, réglée par délai), mais **aucune fonction de touche ne l'appelle** (le GR IV a
« Enable Sleep Mode », fonction Fn 36). Recherche statique (certitude forte pour le chemin, à confirmer en émulateur) :
- Objet de gestion d'énergie : classe `AppShutDownModel` (table de méthodes vers `0x53b4ded8`, gestionnaire des minuteurs
  `0x5322aaf4`), obtenu par **`0x5320afbc(0x5320ad88())`** (comme en `0x531dccb8`, qui y fixe un délai d'extinction propre par
  `0x53229918(objet, 0xb4)`).
- À l'expiration du délai de veille, le gestionnaire appelle **`0x5322a89c(objet)`** : `+0x40 = 1` (en veille), écran coupé par
  `0x5322a850` si `+0x41` est nul, événement `0x19a` publié (`0x532288b0`), minuteur relancé. L'extinction automatique publie
  `0x195`. Le gestionnaire ne relance pas la veille si `+0x40` vaut déjà 1.
- Une fonction de touche « Sleep » : objet = `0x5320afbc(0x5320ad88())` ; si `+0x40` est nul, `0x5322a89c(objet)`. Le réveil reste
  celui de l'appareil (un appui). À vérifier : le contexte (tâche) des fonctions Fn est celui du gestionnaire ; la veille
  demandée en visée seulement (pas en lecture, menu ou enregistrement), comme les autres fonctions du mode pellicule.

### T-SLP1 : « Sleep Mode » sur une touche (2026-11-26, implémenté, émulé, à essayer sur le boîtier)

- **Réveil** (lu dans le code) : le répartiteur des événements `0x5316d5dc` passe chaque événement au gestionnaire
  d'`AppShutDownModel` (`0x5322ae44`) **avant** les modèles qui exécutent les fonctions des touches. Le gestionnaire compte
  les événements 1 à 0x2d comme activité (`0x5323becc`) ; en veille, une activité réveille (`0x5322a970` : écran rallumé,
  événement `0x19b`, `+0x40 = 0`). Toutes les touches réveillent donc, comme pour la veille d'origine. Événement brut :
  `+0` type, `+4` pointeur vers l'état (octet 0 : 2 appui, 1 relâchement ; mot `+4` : sous-état, non nul pour un maintien).
- **Fonction 47 « Sleep Mode »** (`core/src/fw/gr3x/sleep-button.ts`, option `sleepButton`, mise d'office comme Rewind Film
  avec le mode pellicule et les touches WB / Macro) : texte de l'appareil `0x24d` (« Sleep Mode », 21 langues), icône
  dessinée par le programme, un croissant de lune sur la tuile Fn (`sleepModeIcon`, base des icônes du mode pellicule
  + 4, soit 680 sur le 2.10 ; sans ces icônes, `0x16e` de « Réglage affichage ext. »). Vérifié dans l'émulateur : la
  fonction 47 renvoie 680. Elle reprend les conditions du minuteur (`0x5322a3f0` sans le
  délai réglé : file d'événements, verrou, état de la visée 2 / 3, occupation, trois états de prise de vue, veille autorisée
  `+9`) puis appelle `0x5322a89c` ; elle marche donc aussi avec Sleep Mode sur Off. Disponible sur Fn, ISO, Drive, WB,
  Macro, les touches Hold et Movie (listes et exécutions de `film-roll.ts`, plafonds de `wb-button.ts` et `hold.ts` à 47).
- **Le relâchement qui suit** : indicateur `0x5580438b` (dernier octet du mot réservé `0x55804388`, utilisé seulement par
  deux builds de test, `afTime` et `filmProbe`, refusés avec la veille). Le premier T-SLP1 mettait cet indicateur en
  `0x558043b6`, qui est **aussi le drapeau de « Format = rembobinage »** (`film-format.ts`) : voir la correction ci-dessous.
  Au test d'activité du gestionnaire (`0x5322aed4`), indicateur levé : un relâchement n'est pas une activité et baisse
  l'indicateur, un maintien n'en est pas une, un appui en est une (réveil) et baisse l'indicateur.
- **Vérifié** : `tools/gr3x/sleep_button_probe.py` (63 cas, GR III 2.10 et GR IIIx 1.60 : appui, relâchement, chemins
  GetEventCustomize et GetEventSwitchWlan, chaque condition seule, autres fonctions, test d'activité, registres) ;
  contre-épreuve sur un build sans la fonction : la sonde échoue. Sondes rejouées sur les deux appareils : `hold_probe.py`,
  `wb_button_probe.py` (mises à jour : 47 n'est plus « au-dessus de la dernière »), `lock_probe.py`, `dial_probe.py`,
  `play_last_probe.py`. `guard_probe.py` échoue aussi sur un build sans la fonction (défaut antérieur de la sonde, non lié).
  Builds GR III et IIIx complets : contrôles internes, relecture vérifiée.
- **À vérifier sur le boîtier** : la touche éteint l'écran ; son relâchement ne le rallume pas ; n'importe quelle autre
  touche (et la même, appuyée de nouveau) le rallume aussitôt ; rien ne se passe en lecture, menu ou vidéo ; le rouleau et
  les réglages sont intacts après le réveil ; la veille se fait aussi avec Sleep Mode sur Off.

**Correction du 2026-11-26 (nuit), avant tout essai sur le boîtier : octet partagé avec le formatage.** Relu en préparant
T-SRV1 : `GR3X_FORMAT_FLAG` (`0x558043b6`) est levé quand la carte est formatée, et le crochet du compteur d'écran
(tâche de l'interface) rembobine alors tous les rouleaux en cours. La veille levait le même octet jusqu'au relâchement
de la touche : si le compteur était redessiné entre l'appui et le relâchement, ou si le formatage levait l'octet juste
avant un réveil, la veille pouvait **rembobiner les rouleaux** (et un formatage faire ignorer un relâchement). Le firmware
T-SLP1 envoyé (`b1c4b048...`) a ce défaut : **ne pas le flasher**. Correction : indicateur propre en `0x5580438b`
(zone remise à zéro au démarrage, mot `0x55804388` réservé à l'écran de fin et inutilisé hors des deux builds de test).
Vérifié : `sleep_button_probe.py` (65 cas, nouveau cas « l'octet du formatage reste à 0 ») sur 2.10 et 1.60 ; contre-épreuve
sur l'ancien T-SLP1 : la sonde échoue ; `format_probe.py`, `hold_probe.py`, `wb_button_probe.py`, `guard_probe.py`,
`lock_probe.py`, `play_last_probe.py` passent sur le build corrigé (2.10 ; 1.60 : format, hold, guard) ;
test `core/test/gr3x-sleep.test.ts` (octet distinct, refus avec `afTime` et `filmProbe`).
Fichier d'essai **T-SLP2** (mêmes options que T-SLP1 : mode pellicule, WB, Macro, Hold, date, afReset, afDim,
AF Point, Apply to U, verrou, dernière photo, grain) : `fwdc239b.bin` SHA-256 `7a07b0e215f6397708c40cd0ea5caf134abc047a374aee2f30402af0cd1527e9`.

Sonde de la garde (`guard_probe.py`) : elle ignorait la remise à 1 de l'octet SR `0x4f6` (garde 1.3.5, `srGuard`) et
échouait sur tout firmware avec cette garde, avant même la veille. Le manifeste dit maintenant `srGuard`, la sonde
modélise la remise à 1 : 724 appels, aucun écart (2.10).

### T-SRV1 : firmware de diagnostic de la vibration du SR (2026-11-26, construit, émulé, à essayer sur le boîtier)

- **Option de test `srDiag`** (moteur, comme `afTime`) : avec `srSpeed` et le mode pellicule, le journal du SR
  (`srSpeed.diag` : l'anneau des touches note 60 SR Off, 61 On, 62 Off par la vitesse, à chaque changement) imprimé sur
  la photo par la date (`grainTag: 'keys'`). Le reste est le build de l'utilisateur (liste des vitesses, icône,
  hystérésis de 2/3 IL, veille). « Format = rembobinage » est retiré de ce build : le journal utilise son octet
  `0x558043b6`. Refusé avec `afTime`. La relecture du fichier dit « inconnu », comme pour toute option de test.
- **Vérifié** : contrôles du conteneur ; `sr_speed_probe.py` (corrigée : elle ne suivait le journal que dans sa première
  boucle, la liste n'avait jamais été combinée au journal ; elle compte maintenant chaque appel) ; `grain_tag_probe.py`,
  `hold_probe.py`, `wb_button_probe.py`, `play_last_probe.py`, `rewind_button_probe.py`, `sleep_button_probe.py` passent.
  `lock_probe.py` échoue sur « toujours masqué », cas connu de la sonde qui suppose « sans vidéo » (absent de ce build).
- **Protocole** : Shake Reduction sur 1/60 (liste), mode P ou Av, viser en pénombre jusqu'à sentir ou voir la vibration,
  déclencher aussitôt ; recommencer 3 ou 4 fois, puis une fois en pleine lumière (contrôle). Lire la date imprimée : les 7
  derniers codes du journal. Des 61 / 62 qui alternent : H1 ou H2 (bascules), on passe à T-SRV2 (décider à mi-course).
  Aucune alternance pendant une vibration : H3 (autre cause).
- Fichier d'essai (options de T-SLP2 plus `srSpeed` et `srDiag`) : `fwdc239b.bin` SHA-256
  `479506fe663979b16865bc59e318f50c2ae2aacc5ba9c59e4f81237d0093a67c`. Sondes passées sur ce fichier : veille, maintien, WB,
  garde, dernière photo, Rewind Film, étiquette de grain, SR.
## 1.3.6 : films noir et blanc sur le GR III / IIIx (2026-11-28)

Demande de l'utilisateur : sur le GR III, « le même principe » que les recettes noir et blanc du Monochrome, avec l'import
des ratios et des recettes. Constat (certitude forte, mesuré) : la conversion des films GR III (`convertGr3xCube`) reconnaît
déjà un `.cube` noir et blanc (`isTonedMonochrome`) et le range comme tel (`fitTonedMonochrome` : une seule ligne de poids
pour R, G et B, une courbe par canal ; le boîtier le voit comme noir et blanc pour l'impression de la date). Mesure sur les
24 films de Pat David : tous reconnus, écart moyen 0,68 à 1,50 ΔE, p95 1,7 à 4,1 ; Rollei IR400 3,4 (poids bleu très négatif,
borné). Le capteur couleur garde le mélange propre à chaque film (Ortho 25 : poids 0,01 / 0,40 / 0,60 ; Acros 100 :
0,09 / 0,86 / 0,04), ce que le Monochrome ne peut pas faire. Passer par Monotone (étudié, puis écarté avec l'accord de
l'utilisateur) imposerait un seul mélange à tous les films et une ingénierie inverse invérifiable sans boîtier.
- Application : un paquet du Monochrome s'importe sur le GR III / IIIx, ses recettes deviennent des films (conversion des
  films, sans l'option `mono`). Test `core/test/gr3x-ui.test.mjs`.
- Collection : `bw-films-agfa-fuji-polaroid-rollei-gr3` et `bw-films-ilford-kodak-gr3` (famille `gr3`, mêmes LUT, noms et
  icônes, un code de film par film). Test `core/test/bw-packs-gr3.test.ts` (codes uniques, noir et blanc, écart).
- Ratios : les paquets `.grfratios` s'importent déjà sur toutes les familles (inchangé).
- Pas de changement du firmware. Publication 1.3.6 en bêta, sans essai sur boîtier (décision de l'utilisateur).

## 1.3.7 : noms des films dans toutes les langues (2026-11-30)

Constat de l'utilisateur après import des paquets noir et blanc : « Film 1, Film 2, Film 3 ». Cause (lue dans le code) : sur
le GR III, un film a un nom par langue (`slots[id].names[lang]`, envoyé au build langue par langue), et les paquets de la
collection ne nomment leurs films qu'en anglais : une application ou un boîtier dans une autre langue montrait le nom par
défaut. Défaut antérieur à la 1.3.6 (le paquet Fujifilm l'avait aussi). Correction (`applyRecipe`) : le nom anglais (sinon
le premier) est donné aux langues qui n'en ont pas, si la langue peut l'écrire (`nameProblem`). Vérifié : les 30 noms des
paquets GR III passent dans les 21 langues du firmware 2.10 ; firmware construit avec les noms dans toutes les langues,
relu « Delta 100 » en français et en japonais ; test `gr3x-ui.test.mjs`. Les films déjà importés : réimporter le paquet.

### T-FUS-GR3 : la veille bloque l'appareil (essai boîtier du 2026-12-13)

Constat de l'utilisateur : Fn réglé sur « Sleep Mode », en revenant en visée l'écran est éteint ; Fn ou Menu le rallument
tant qu'ils sont enfoncés, il se rééteint au relâchement ; le menu est inaccessible. Récupéré (autre fonction remise sur
Fn). Donc un appui réveille bien, mais quelque chose relance la veille à chaque relâchement. Cause exacte non établie : la
sonde (`sleep_button_probe.py`) testait la fonction seule (appui, relâchement, test d'activité), pas une séquence complète
d'événements avec la gestion Hold (appui de Fn retenu jusqu'au relâchement) ni le retour du menu.

Comment fait le GR IV (fonction 36 « Enable Sleep Mode », firmware 1.21, lu au désassembleur, certitude forte) :
- `GetEventCustomize` (`0x53399990`), table de sauts en `0x533999c8` : la fonction 36 va en `0x5339a138`, qui n'agit qu'à
  l'appui (`r6 = r3 = 0` : `0x5339bb7c`) et appelle `0x53397a9c` avec le modèle de la touche ;
- `0x53397a9c` vérifie des états de l'appareil (`0x53240cac`, `0x532410c0`, `0x5326ef10`, `0x5326eb20`, `0x5326eb18`,
  `0x53241540` + `0x533a33d8`, `0x5326f058`, `0x5326fc1c` : occupé, enregistrement, etc.), puis **construit un événement
  `0xCB`** (`0x5323da38`) et **le poste** au modèle (`0x531b7808`) : la mise en veille ne se fait pas dans le traitement de la
  touche, mais plus tard, par la file d'événements.
- Différence avec T-SLP1 / T-SLP2 / T-FUS-GR3 : nous appelons l'entrée de veille `0x5322a89c` directement, pendant le
  traitement de l'appui (ou du relâchement, pour une touche Hold), et nous avalons ensuite le relâchement.
Piste de correction : comme le GR IV, différer. La fonction ne fait que demander la veille ; l'entrée se fait depuis le
modèle d'énergie lui-même, une fois la touche relâchée (plus besoin d'avaler le relâchement). À établir d'abord : reproduire
le défaut à l'émulateur sur une séquence complète (appui et relâchement de Fn avec la gestion Hold, retour du menu), puis
trouver sur le GR III le point d'entrée différé (événement équivalent à `0xCB`, ou le gestionnaire de minuterie `0x5322aaf4`).

### T-SLP3 : la veille refaite sur le modèle du GR IV (2026-12-13, construit, émulé, à essayer sur le boîtier)

- **Bug reproduit à l'émulateur** sur l'ancien T-FUS-GR3, avec une séquence complète (test d'activité du modèle d'énergie
  d'abord, puis la touche ; appui de Fn retenu par le filtre Hold et rejoué, appui puis relâchement, à son relâchement) :
  Fn endort ; Fn de nouveau : l'appui réveille, mais le rejeu de l'appui au relâchement rendort aussitôt (« allumé tant que
  la touche est enfoncée »). Le cas de Menu (rallumé seulement tant qu'il est enfoncé) ne se reproduit pas : le journal de
  T-SLP3 le dira sur le boîtier.
- **Constats du désassemblage** (2.10) : le gestionnaire du modèle d'énergie (`0x5322ae44`) laisse passer l'événement qui
  réveille (il rend 0) ; l'entrée de veille et le réveil relèvent l'heure de la dernière activité (`0x536afc5c(modèle +
  0x20)`), que la minuterie (`0x5322aaf4`) compare au délai réglé ; `GetEventCustomize` n'est appelé que par les
  gestionnaires des touches Fn, gauche et droite (`0x5329e020`, `0x5329e200`, `0x5329e5b4`, tables `0x53b5c01c..`), à
  l'appui (r3 = 0, l'événement `0x102` posté avant) et au relâchement ; la touche latérale passe par `0x53299f08` avec une
  phase (r4 = 2 appui court). Le GR III relaie aussi un événement `0xCB` (`0x5318522c` vers `0x5318505c`, qui le reposte
  si l'appareil n'est pas occupé) : destination finale non établie, non utilisé.
- **Nouvelle conception** (`sleep-button.ts`, T-SLP3) : la veille au **relâchement** de la touche (r3 non nul ; touche
  latérale : appui court seulement), plus aucun relâchement avalé ; au test d'activité, un état dans `0x5580438b` : un appui
  qui réveille l'appareil met 1, le relâchement qui suit met 2 ; la fonction, avec 2, ne fait rien (la touche qui a réveillé
  ne rendort pas). Option de test `sleepDiag` : journal (80 veille, 81 ignorée, 82 refusée, 83 appui qui réveille, 84 son
  relâchement) imprimé à la place de la date.
- **Vérifié** : `sleep_button_probe.py` réécrite (176 cas, dont 10 séquences complètes ; elle reproduit le bug sur l'ancien
  firmware) ; sondes format, hold, wb, garde, verrouillage, dernière photo, Rewind, étiquette (journal) ; tests du cœur.
- Fichier d'essai **T-SLP3** (avec journal) : SHA-256 `00376922e5b5fc9916bfcbb1cb15984688a39083f95ab23dcd13fa5943b51267` ;
  protocole `docs/tests-slp3.md`.

### T-SLP3 sur le boîtier, puis T-SLP4 (2026-12-14)

- **Résultat T-SLP3** : un appui sur Fn éteint l'écran qui se rallume aussitôt, Fn encore enfoncé. Journal imprimé
  (`TRIX7663.JPG`) : **80 83 82 84**. Lecture : la fonction tourne à l'**appui** (donc r3 non nul = appui, r3 = 0 =
  relâchement, l'inverse de la lecture du code), et **un appui produit deux événements d'appui** : veille au premier (80),
  le second la réveille (83), la fonction relancée est refusée pendant le réveil (82), relâchement (84). Certitude forte
  (mesure sur le boîtier ; l'émulation de T-SLP3 avec deux événements donne « 80 83 80 », la seule différence étant la
  condition « disponible » que l'émulateur ne refuse pas pendant le réveil).
- **T-SLP4** (`sleep-button.ts`, `film-roll.ts`) : veille au relâchement (r3 = 0) ; état 3 « endormi par la touche » : tant
  que l'appareil dort, un relâchement ou une répétition de maintien n'est pas une activité (les autres événements de la même
  touche) ; un appui réveille (état 1) ; le relâchement de la touche qui a réveillé passe à 2 et sa fonction ne rendort pas ;
  un nouvel appui remet 0. Journal : 85 = un événement de la touche gardé sans réveil.
- **Vérifié** : sonde réécrite (162 cas, séquences à deux événements par appui et par relâchement : Fn endort et l'appareil
  reste endormi, Fn le réveille et il reste éveillé, Menu le réveille, une touche maintenue le réveille) ; contre-épreuve
  sur T-SLP3 ; sondes format, hold, wb, garde, verrouillage, dernière photo, Rewind, étiquette ; tests du cœur.
- Fichier d'essai **T-SLP4** (avec journal) : SHA-256 `8e96e8ca54f82ed4a4cbbbd20e27ce9d4b84fda78fe19319a2d1eee4a877357c`.

### T-SLP4 sur le boîtier, puis T-SLP5 (2026-12-14)

- **Résultat T-SLP4** : Fn maintenu, l'écran reste allumé ; relâché, l'appareil s'endort et le reste ; Fn le réveille et il
  reste éveillé ; la mi-course réveille ; rouleau intact ; marche avec Sleep Mode sur Off. Mais **l'écran est noir à
  l'allumage, après chaque photo et au retour en visée** (la veille devenue l'état de base) ; Menu ne fait que réveiller (le
  menu ne s'ouvre pas à l'appui qui réveille, comme pour la veille d'origine). Journal après une photo :
  **82 82 82 82 82 82 80**.
- **Lecture** : l'appareil appelle lui-même les fonctions des touches avec r3 = 0 (une remise à zéro de ce qui agit tant
  qu'une touche est tenue, au démarrage, après une photo, à l'entrée en visée), pas seulement au relâchement ; T-SLP4
  s'endormait à chacun (refusé pendant que l'appareil était occupé, 82, puis accepté, 80). Reproduit à l'émulateur.
  Certitude forte. Explique aussi l'écran noir « au retour en visée » de T-FUS-GR3.
- **T-SLP5** : la fonction ne fait jamais dormir. À l'appui (r3 non nul) elle **arme** (état 4) ; la veille vient à
  l'événement de **relâchement de la même touche** (son type d'événement, gardé en `0x5580438a`), vu par le test d'activité ;
  un autre type d'événement désarme ; les appels r3 = 0 ne font rien. Journal : 86 = armé. La touche latérale (appui court)
  reste immédiate.
- **Vérifié** : sonde réécrite (239 cas : remises à zéro au démarrage et après une photo sans veille, deux événements par
  appui et par relâchement, une autre touche entre l'appui et le relâchement de Fn, veille refusée) ; contre-épreuves sur
  T-SLP4 (endormi après les remises à zéro du démarrage, journal 80) ; sondes format, hold, wb, garde, verrouillage,
  dernière photo, Rewind, étiquette ; tests du cœur.
- Fichier d'essai **T-SLP5** (avec journal) : SHA-256 `cdad09e8404a4c3c127c70c32b4dc58f7efc404c7ec8ca921c5bec4d7682e9ed`.

### T-SLP5 sur le boîtier, puis T-SLP6 (2026-12-14)

- **Résultat T-SLP5** : allumage normal ; après une photo et au retour en visée l'écran reste allumé (corrigé) ; Fn tenu,
  écran allumé ; relâché, l'écran s'éteint **mais se rallume quelques instants après, sans touche** ; marche avec Sleep Mode
  Off. Journal : **83 84 86 86 86 80 85** (fin : armée deux fois, veille au relâchement, second relâchement gardé : la
  partie touche marche ; aucun 83 ensuite : le réveil ne vient pas d'une touche).
- **Cause** (désassemblage, certitude forte) : la minuterie du modèle d'énergie (`0x5322aaf4`) appelle « veille possible »
  (`0x5322a38c` en `0x5322ab80` : Sleep Mode différent de Off et état de l'appareil) ; si la réponse est 0 et que
  l'appareil dort (`+ 0x40`), elle le réveille (`0x5322ad04` : `0x5322a970(modèle, 0x19c)`). Sleep Mode était resté sur Off
  depuis le point 9 de T-SLP4. Les trois appels du réveil : `0x5322af38` (gestionnaire d'événements), `0x5322ad0c`
  (minuterie), `0x5322a9e8` (veille interdite par l'appareil, `+ 9` remis à 0).
- **T-SLP6** : endormi par la touche (état 3), « veille possible » de la minuterie répond 1 ; la minuterie continue
  (extinction automatique), le réveil par une touche et par l'appareil (veille interdite) inchangés.
- **GR IV** : sa fonction 36 poste l'événement `0xCB` ; la suite de la chaîne (qui le consomme, comment sa minuterie
  traite une veille demandée par la touche) n'est pas tracée : le modèle d'énergie du GR IV a d'autres numéros d'événements
  (pas de `0x19c` ; `0x19a` en `0x53134cd0`, `0x5313b17c`, `0x53a774a0`).
- **Vérifié** : sonde (259 cas, dont 20 sur la minuterie) ; contre-épreuve sur T-SLP5 ; autres sondes, tests du cœur.
- Fichier d'essai **T-SLP6** (avec journal) : SHA-256 `b4a2922ebea4beab3d508f45921e7b925728573e1b9c8792fe8e3062746b6692`.

### T-SLP6 sur le boîtier : validé (2026-12-14)

Allumage normal ; Fn : l'écran s'éteint et **reste éteint** (30 s) ; Fn le rallume et il reste allumé ; Sleep Mode sur
1 min : la veille d'origine se fait au bout d'une minute (non-régression) ; avec Off, la touche endort quand même ; après une
photo et au retour en visée, l'écran reste allumé ; Fn puis mi-course : réveillé, nouvelle photo sans souci. Journal :
**86 86 86 80 85 83 84** (armée, veille au relâchement, second relâchement gardé, la mi-course réveille, son relâchement ne
rendort pas), exactement la séquence de la sonde. Reste : un build sans journal (la date imprimée) pour l'usage et la release.

### AF en basse lumière : chronomètre puis option de menu (décision du 2026-12-15)

L'utilisateur veut une **ligne de menu** pour activer ou couper l'AF rapide (`dimLightAf`) sur le boîtier, et le **temps pris
par l'autofocus imprimé sur la photo**. Étape 1 : reconstruire le chronomètre T-AFT1 (`afTime`) sur la branche actuelle,
pour lire sur le boîtier la vraie suite des phases de l'AF. Fichier d'essai **T-AFT1b** (version actuelle, AF rapide actif,
chronomètre, sans la veille qui partage son mot de RAM) : SHA-256
`f773167fdb14dfc561be0bdd24369948c088cf4bd588de5f377ae1eba765e3ab` ; `af_time_probe.py` 11 contrôles, autres sondes passées.
Étapes suivantes : le chronomètre au pas de 10 ms (T-AFT2), puis la ligne de menu « Dim-light AF » et l'A/B dans un seul
firmware (T-AFT3).

### T-AFT1b sur le boîtier, et version d'usage (2026-12-17)

- **T-AFT1b** : 3 photos (au lieu de 15 : protocole mal compris). Chronomètre : R0017669 « 31 71 21 31 31 31 31 »,
  R0017670 « 21 51 61 31 51 ?1 41 », R0017671 « 21 51 51 31 81 31 41 » : **toutes les cases ont l'unité 1** (l'ancien code
  est toujours 1, phases de 100 à 400 ms), les 7 cases sont pleines à chaque photo. Le répartiteur (`0x5340a2bc`, sortie
  `0x5340a354`) tourne donc en continu pendant la visée et ne voit que les passages 1 vers un autre code ; le retour à 1 passe
  par un autre chemin. Cette méthode ne mesure pas le temps de mise au point. Suite proposée : mesurer de l'événement de la
  mi-course (touche du déclencheur, comme la veille) jusqu'à la confirmation de la mise au point (cadre vert, bip), à
  rechercher au désassembleur.
- **Veille avec Fn retenu** (`fnDial`, molette arrière coupée) : la fonction de Fn tourne après son premier relâchement ;
  la touche qui a réveillé l'appareil (état 2 à ce moment) ne doit pas réarmer : `arm` ignore aussi l'état 2. Sonde : 274 cas
  (séquences avec Fn retenu : veille au relâchement, réveil qui dure).
- **Version d'usage** (T-SLP6 sans journal, molette arrière coupée, date imprimée normale) : SHA-256
  `7f488da98ad33cfcab17caae82b6f9a551ba76cb1089258655f315b7b7f6baaa`. Sondes veille, hold, wb, garde, verrouillage,
  dernière photo, format, Rewind passées.

### Version d'usage sur le boîtier, puis T-SLP7 (2026-12-17)

- **Résultat** : molette arrière coupée, conforme ; mais avec Fn retenu (`fnDial`) **la veille demande deux appuis** sur Fn.
  Lecture : la fonction de Fn retenu ne tourne qu'**après les deux événements de relâchement** (pas entre les deux, comme
  supposé) ; armée trop tard, la veille n'arrivait qu'au relâchement suivant. Reproduit à l'émulateur sur cette version
  (1er appui éveillé, 2e en veille).
- **T-SLP7** : le relâchement de la touche, non armée, met l'état 5 ; la fonction arrivant avec l'état 5 endort tout de
  suite. Sonde : 340 cas, les deux ordres (fonction entre les relâchements ou après), réveil par Fn retenu, Menu puis Fn.
- Version d'usage **T-SLP7** (molette arrière coupée, sans journal) : SHA-256
  `efb115be6ace68848eca7dd29faa637d7588fef327b217f1b593bc52ce8c9d0b`.

### T-SLP7 sur le boîtier : validé (2026-12-17)

Molette arrière coupée. Fn court = AE-Lock (inchangé) ; « Sleep Mode » sur l'appui long de Fn (ligne Hold) : veille au
relâchement, qui dure ; Fn réveille et l'appareil reste éveillé ; la gâchette réveille ; Fn + molette avant agit comme la
molette arrière ; photo puis retour en visée normal. La veille sur une touche est terminée (T-SLP1 à T-SLP7).

### Recherche AF : où l'appareil chronomètre lui même sa mise au point (2026-12-17, statique, GR III 2.10)

But : mesurer le vrai temps de mise au point (T-AFT1b a montré que le répartiteur `0x5340a354` tourne en continu et ne
mesure pas l'AF). Recherche des chaînes liées au résultat de l'AF, puis de leurs références dans le code (capstone,
paires `movw`/`movt`).

- **Chronomètre de débogage de Ricoh** (certain) : la console de service a une option `InfocusTimeMeasure` (table de noms
  `AllOff`, `InfocusTimeMeasure`, `PintShift`, `CisDrive` vers `0x53c172a4` ; commande « Infocus Time Measure »,
  `0x53416f9c`). Elle met l'octet `this + 0x16d78` de l'objet AF (`0x533f3b5c()`) à 1. Cinq endroits le lisent et, s'il
  vaut 1, impriment sur la console série (invisible pour nous) un compteur lu par `0x533ecaf4(this->0x4c)` (propriété
  `0x5205`, entier 16 bits, probablement un compteur de trames) :
  - `0x533f730c` : **`CAF_SEARCH_START[%d]`**, début de la recherche de l'AF par contraste. Met aussi `+0xc45c = 1`
    (recherche en cours), `+0xc462 = r1`, efface `+0xc45f`, `+0xc452`. Appelée depuis `0x533f74c8`, `0x533f7520`,
    `0x533f75d8`, `0x533f7640`, `0x534059dc`, `0x53405a14`, `0x53405b18`, `0x53405ba0`.
  - `0x534011b4` (dans la recherche) : `ZAF_SEARCH_START[%d]:%d(%d)`.
  - `0x5340685c` : ligne de détail `ZAF[%d] PEAK:%d ...` (pic de contraste trouvé, décalage appliqué).
  - `0x5340a5a0` : **`RESULT_FOCUS[%d]:%d:%d(%d):%d`**, fin de l'AF avec son résultat (met `+0xc460 = 1`,
    `this + 0xfec = 2`, efface `+0xc466`). Appelée depuis `0x5340a75c` (r1 = 0 ou 2 selon `+0xc474`, à confirmer : succès ou
    échec) et `0x5340ab14`.
  - `0x53416d54` : affichage de l'état des options de débogage.
- Ricoh mesure donc le temps d'AF **du début de la recherche au résultat**. C'est le temps sur lequel joue l'AF rapide en
  basse lumière (vitesse de balayage) ; le délai entre la mi-course et le début de la recherche n'est pas touché par les
  19 mots.
- Autres chaînes : `Liveview AF start` / `Liveview AF complete` (`0x53017fc0`, console), `[InFocusPulse]` (`0x534092c8`,
  vidage de l'état AF : position de l'objectif au point), `InFocus.wav` et `A:\sound\AF_Beep.bin` (chargement des sons,
  `0x532b1cf8`, `0x5356550c`) : le moment du bip côté application n'est pas encore relié.
- Proposition (T-AFT2) : deux crochets, horodatage (ms, `GR3X_GET_OTM`) à l'entrée de `0x533f730c`, différence à l'entrée de
  `0x5340a5a0`, notée dans l'anneau en centièmes de seconde avec le code r1. Inconnues à lever sur le boîtier : une seule paire
  début / résultat par mi-course en AF-S ? valeur de r1 en cas d'échec ?

### Recherche AF, suite : le bip « mise au point faite » (2026-12-17, statique, GR III 2.10)

Chaîne remontée depuis le son jusqu'à l'état de l'AF (certitude forte sur la chaîne, sens exact des octets à confirmer sur le
boîtier) :

- **SoundModel** (`Model/SoundModel.cpp`) charge `Shut.wav`, `ShutF.wav`, `ShutB.wav`, `InFocus.wav` dans quatre emplacements ;
  **`0x532b1ea8` joue `InFocus.wav`** (emplacement `+0xc` / `+0x1c`, rien si les sons sont coupés, test `0x53246528`).
  Appelée depuis `0x532a7b60` et `0x532a8894` (`Model/CaptureReadyModel.cpp`), `0x5328a910` (RemoteModel) et `0x53196074`
  (test des touches en usine).
- **CaptureReadyModel**, gestionnaire de messages (`0x532a8c4c`, table en `0x532a8c70`, numéro = indice + 2) : le message
  **`0x16d`** va à `0x532a7a60`, qui lit « net » (`0x53548f94`) et, s'il vaut 1 et que le mode le permet, joue le bip
  (`0x532a7b60`). Le message `0x16e` va à `0x532a7a2c`. (Le message `0x177` horodate `+0xd88` par `0x536afc5c` : à identifier.)
- **Qui envoie `0x16d`** : l'observateur `0x532ae9a0` (notifications `0x6e` à `0x70` de l'état de l'appareil). Il compare
  « net » à sa copie, l'octet **`0x55068253`**, la met à jour et envoie `0x16d` (et compte les passages à 1 dans `+4`) ; même
  chose pour l'octet voisin `+0x4f8` (copie `0x55068252`, message `0x16e`).
- **État de l'appareil** (objet `[this + 0x518]`, octets lus par `0x535511e8` / `0x535511f4`) :
  - `+0x4f9` = **net** (mise au point confirmée), écrit par **`0x53555874`** (r2 = nouvelle valeur, n'agit que s'il change,
    publie la notification `0x70`) ; appelé par `0x5355599c`, gestionnaire `0x535408b4` d'une table de commandes en
    `0x540933b0` ;
  - `+0x4f8` = probablement **AF en cours**, écrit par **`0x5355571c`** (même schéma) ; gestionnaire `0x53540878`
    (table `0x540933a8`).
- Conclusion : le moment du bip est le passage de `+0x4f9` à 1 dans `0x53555874` (ou de `0x55068253` à 1). Il est mesurable
  sans toucher au son. Candidats pour le départ : passage de `+0x4f8` à 1 (`0x5355571c`), ou `CAF_SEARCH_START`
  (`0x533f730c`).

### T-AFT2 : chronomètre « AF en cours » → « net » (2026-12-17)

- `fw/gr3x/af-time.ts` réécrit (option de test `afTime`, toujours avec `grainTag: 'keys'`, sans veille ni sonde de film) ; le
  crochet T-AFT1 du répartiteur est retiré. Quatre crochets aux entrées : `0x5355571c` (+0x4f8 monte : heure gardée en demi-mot
  `0x55804388` ; descend : note 4), `0x53555874` (+0x4f9 monte : note 1), `0x533f730c` (CAF_SEARCH_START : heure en `0x5580438a`),
  `0x5340a5a0` (RESULT_FOCUS : note 2 si r1 = 0, sinon 3). Une note = deux octets de l'anneau : étiquette × 10 + secondes, puis
  100 + centièmes (plafond 9,99 s). Mêmes mots aux quatre adresses sur le GR IIIx 1.60.
- Sonde `tools/gr3x/af_time_probe.py` réécrite : 20 contrôles (rien sans départ, valeurs inchangées sans effet, les quatre
  étiquettes, plafond, horloge qui repasse à 0, départ jamais nul, anneau qui tourne, registres gardés, première instruction
  rejouée) et 254 durées de 0 à 65 535 ms ; elle échoue sur le build T-AFT1b. Sondes format, hold, wb, garde, verrouillage,
  dernière photo, Rewind, étiquette de grain passées.
- Build de test (script du Mac, mode `aft`) : SHA-256 `ea5f9c35228c9ba1f13d2f910d8acda44f82d6adc94bc882bcfeb92316a8442f`.
  Protocole : `docs/protocole-T-AFT2.md` (3 photos en lumière normale, 3 en lumière faible).

### T-AFT2 sur le boîtier (2026-12-17)

6 photos (R0017695 à R0017697 lumière normale, R0017698 à R0017700 lumière faible), lues sur la carte. Seule l'étiquette **3**
apparaît (`30 xx`) : RESULT_FOCUS est appelée avec r1 non nul **à chaque mise au point réussie** (le code 2 n'est donc pas un
échec), souvent deux fois de suite avec la même durée (deux appels à moins de 10 ms d'écart).

| Photo | Lumière | Recherche de Ricoh (début → résultat) |
| --- | --- | --- |
| R0017695 | normale | 0,25 s |
| R0017696 | normale | 0,17 s (deux fois) |
| R0017697 | normale | 0,16 s (deux fois) |
| R0017698 | faible | 0,61 s |
| R0017699 | faible | 0,23 s puis 0,33 s |
| R0017700 | faible | 0,36 s (deux fois) |

- Les étiquettes 1 et 4 n'apparaissent jamais : les setters `0x5355571c` (+0x4f8) et `0x53555874` (+0x4f9) ne voient aucun
  changement pendant un AF. L'état « net » lu par le CaptureReadyModel est donc écrit ailleurs (écritures directes de
  `+0x4f8` / `+0x4f9` relevées dans le code AF, `0x5343fa40`, `0x53447a74`, `0x5344a104`...) ou par une autre instance.
- La recherche de Ricoh se mesure bien : 0,16 à 0,25 s en lumière normale, 0,23 à 0,61 s en lumière faible. Elle ne comprend
  pas ce qui précède la recherche.
- Suite proposée (T-AFT3) : garder CAF_SEARCH_START comme départ et noter, une fois par recherche, le résultat et l'appel du
  bip lui même (`0x532b1ea8`, joué même sons coupés ? à vérifier), plus le changement de la copie « net » de l'observateur
  (`0x532ae9ec`).

### Décision du 2026-12-17 : mesure de l'AF = la recherche de Ricoh

L'utilisateur garde la mesure **CAF_SEARCH_START → RESULT_FOCUS** (T-AFT2, étiquette 3), qui marche et qui couvre la partie
accélérée par l'AF rapide en basse lumière. Pas de crochet sur le bip (T-AFT3 « bip » abandonné). Suite : chronomètre réduit à
cette mesure (une note par recherche), puis la ligne de menu « Dim-light AF : On / Off » pour l'A/B avec un seul firmware.

### Continuité avec la recherche de nflaschel (2026-12-17, relecture de https://gr.nflaschel.de/ et de github.com/nils-fl/RicohGR)

- Son dépôt public (licence MIT, dernier commit 2026-12-14) contient son **banc d'essai** : scripts sur la carte SD (réglage « SD
  scripts » par une commande ModeSet, réversible), commande des appuis par le Wi-Fi depuis un ordinateur, correctifs écrits **en
  RAM** (rien n'est flashé, tout disparaît à l'extinction), traceur de l'état de l'AF toutes les 4 ms, A/B mélangé au hasard,
  recherche de paramètres (Optuna). Outils `tools/af/*` ; documents `docs/af-debug-log.html`, `af-subsystem.html`,
  `caf-search-state-machine.html`. Tout est écrit pour le **GR IIIx 1.60** seulement (contrôle d'identité, nom du fichier ModeSet).
- Notre T-AFT2 mesure la même chose que sa phase « balayage » (CAF_SEARCH_START → résultat) : ses 210 à 335 ms en lumière
  faible sont cohérents avec nos 0,23 à 0,61 s. Ses mesures, elles, vont de la mi-course à la mise au point, au traceur.
- Pistes qu'il laisse ouvertes : (1) ses 19 mots ont été réglés sur le 40 mm du GR IIIx, **jamais essayés sur le 28 mm du
  GR III** ; (2) repasser de 49 à 29 images/s sous un seuil de luminosité, au lieu de 49 toujours ; (3) AF-C rapide (un mot,
  `0x533f7118`, re-recherches environ 3,8 fois plus courtes, prototype, à confirmer) ; (4) un décalage fixe de la position de
  mise au point qui pourrait gagner de la netteté (cible plate à tester) ; (5) le risque de mauvais objet avec la marge plus
  basse (3 sur 85, non significatif).
- Conséquence proposée : porter son banc au GR III 2.10 (même code d'AF, identité et fichier ModeSet différents) au lieu de
  continuer par firmwares d'essai et chiffres imprimés.
