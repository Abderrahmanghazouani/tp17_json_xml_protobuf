# TP 17 : Comparer JSON, XML et Protobuf avec Node.js

**Auteur :** Abderrahman Ghazouani. Cours 7 « Architecture Microservices ».

## 1. Objectif

On sérialise (encode) puis on désérialise (décode) **la même liste d'employés** dans 3 formats :

| Format | Type | Bibliothèque Node.js |
|---|---|---|
| JSON | texte, sans schéma | natif (`JSON.stringify` / `JSON.parse`) |
| XML | texte balisé, verbeux | `xml-js` |
| Protocol Buffers | **binaire**, avec **schéma** `.proto` | `protobufjs` |

On compare ensuite **la taille des fichiers produits** et **le temps d'encodage et de décodage**.

## 2. Structure du projet

```
tp17_json_xml_protobuf/
├── employee.proto      # schéma Protobuf (messages Employee et Employees)
├── index.js            # code du lab : encodage, décodage, fichiers, tailles, console.time
├── benchmark.js        # extension : moyennes sur N itérations pour 3, 1 000 et 100 000 employés
├── package.json        # dépendances xml-js et protobufjs
├── run.bat             # double-clic sous Windows : npm install, puis index.js et benchmark.js
└── screenshots/
```

Les fichiers `data.json`, `data.xml`, `data.proto` et `benchmark-results.json` sont générés à l'exécution.

## 3. Le schéma `employee.proto`

```proto
syntax = "proto3";

message Employee {
  int32 id = 1;
  string name = 2;
  int32 salary = 3;
}

message Employees {
  repeated Employee employee = 1;
}
```

- `= 1`, `= 2`, `= 3` sont les **numéros de champ (tags)**. C'est eux qui sont écrits dans le binaire, pas les noms. C'est pour ça que Protobuf est compact.
- `repeated` veut dire « liste ».
- L'objet JS doit avoir la même forme : `{ employee: [ {id, name, salary}, ... ] }`.

## 4. Exécution

**Sous Windows :** double-clic sur `run.bat`.

**En ligne de commande :**

```bash
npm install
node index.js       # le lab
node benchmark.js   # l'extension (mesures fiables)
```

### Résultat de `node index.js`

![node index.js](screenshots/01-node-index-tailles-temps.png)

| Format | Taille | Encodage | Décodage |
|---|---|---|---|
| JSON | 127 octets | 0,018 ms | 0,01 ms |
| XML | 224 octets | 0,508 ms | 2,351 ms |
| Protobuf | **41 octets** | 0,45 ms | 0,302 ms |

Le décodage Protobuf redonne exactement l'objet d'origine (`true`).

### Contenu des 3 fichiers

![contenu des fichiers](screenshots/03-contenu-fichiers.png)

Lecture de `data.proto` en hexadécimal :

- `0a 0a` : champ 1 (`employee`), type « longueur délimitée », sur 10 octets.
- `08 01` : champ 1 (`id`) = 1.
- `12 03 41 6c 69` : champ 2 (`name`), 3 octets « Ali ».
- `18 a8 46` : champ 3 (`salary`) = 9000, encodé en **varint** sur 2 octets.

Aucun nom de champ et aucune accolade ou balise : seulement des tags et des valeurs.

## 5. Extension : mesure fiable (`benchmark.js`)

Avec seulement 3 employés et **une seule** mesure `console.time`, les temps sont dominés par le « bruit » :

- le premier appel d'une fonction est lent (compilation JIT de V8) ;
- Protobuf crée et met en cache ses fonctions d'encodage au premier usage ;
- la résolution de `console.time` est d'environ 0,01 ms.

`benchmark.js` fait donc un échauffement, puis répète chaque opération N fois et calcule la moyenne, pour 3, 1 000 et 100 000 employés.

![benchmark](screenshots/02-benchmark-3-1000-100000.png)

| Employés | Format | Taille | Encodage (ms) | Décodage (ms) | Taille / JSON |
|---|---|---|---|---|---|
| 3 | JSON | 125 o | 0,0008 | 0,0008 | 100 % |
| 3 | XML | 220 o | 0,029 | 0,048 | 176 % |
| 3 | Protobuf | 39 o | 0,0059 | 0,0047 | **31 %** |
| 1 000 | JSON | 40 261 o | 0,127 | 0,140 | 100 % |
| 1 000 | XML | 72 260 o | 4,779 | 12,1 | 179 % |
| 1 000 | Protobuf | 15 001 o | 0,281 | 0,159 | **37 %** |
| 100 000 | JSON | 4,23 Mo | 27,0 | 15,0 | 100 % |
| 100 000 | XML | 7,43 Mo | 585,1 | 1 129,5 | 176 % |
| 100 000 | Protobuf | 1,61 Mo | 72,4 | 21,7 | **38 %** |

Mesures prises avec Node.js v22. Les valeurs changent d'une machine à l'autre, mais l'ordre reste le même.

## 6. Analyse

1. **Taille.** Protobuf est le plus compact, à environ 1/3 du JSON. XML est le plus lourd, à environ 1,8 fois le JSON, à cause des balises ouvrantes et fermantes.
2. **Vitesse en Node.js.** `JSON.stringify` et `JSON.parse` sont écrits en C++ dans V8, donc JSON reste le plus rapide en CPU dans Node. Protobuf (`protobufjs` est écrit en JavaScript) est proche au décodage. XML est de loin le plus lent : 20 à 70 fois JSON.
3. **Ce qui compte vraiment en microservices.** C'est souvent le **réseau** qui coûte, plus que le CPU. Un message 3 fois plus petit veut dire moins de bande passante et moins de latence. C'est pour cette raison que gRPC (TP18) utilise Protobuf sur HTTP/2.
4. **Contrat.** Protobuf impose un schéma (`.proto`), et `verify()` rejette un objet mal formé. JSON et XML acceptent n'importe quoi, sauf si on ajoute JSON Schema ou XSD.
5. **Lisibilité.** JSON et XML sont lisibles par un humain. Protobuf est illisible sans le `.proto`.

| Critère | JSON | XML | Protobuf |
|---|---|---|---|
| Taille | moyenne | grande | **petite** |
| Vitesse (Node) | **très rapide** | lente | rapide |
| Lisible par un humain | oui | oui | non (binaire) |
| Schéma obligatoire | non | non (XSD optionnel) | **oui (.proto)** |
| Usage typique | API REST, web | SOAP, configs, documents | gRPC, communication interne entre microservices |

## 7. Corrections et remarques sur l'énoncé

| Énoncé | Problème | Correction |
|---|---|---|
| Affichage des tailles avec `${...}` | Copié depuis la page web, le code peut contenir des guillemets typographiques (`’`, `“`). Une interpolation `${...}` ne marche qu'entre **backticks**. | Guillemets droits pour les chaînes, backticks pour les template strings (`` `${...}` ``). |
| `convert.json2xml(jsonObject, options)` | Sans élément racine, le XML produit a **plusieurs racines** (3 `<employee>`), ce qui n'est pas un XML valide. | Encadrer avec `<root>...</root>`, comme le fait l'énoncé dans sa version finale. |
| Décodage XML | `xml2json` renvoie une **chaîne**, pas un objet. | Ajouter `JSON.parse(...)` pour obtenir un objet JS comparable. |
| Mesures avec `console.time` sur 3 éléments | Une seule mesure n'est pas significative (JIT, cache, résolution du timer). | Ajout de `benchmark.js` : échauffement, moyennes, 3 tailles de données. |
| `EmployeeList.create(...)` sans vérification | Un objet mal formé passe silencieusement. | Ajout de `EmployeeList.verify(jsonObject)` avant l'encodage. |

## 8. Résumé pour le QCM

- **JSON :** texte, clé-valeur, sans schéma. C'est le format standard des API REST. Très rapide en JS (natif).
- **XML :** texte à balises, le plus **verbeux** (le plus gros) et le plus **lent** à parser. Utilisé par SOAP, avec un schéma optionnel XSD.
- **Protocol Buffers (Protobuf) :** format **binaire** créé par Google. Il a besoin d'un **fichier `.proto`** (le schéma, ou contrat) et c'est le format utilisé par **gRPC**.
- Dans le `.proto` : `syntax = "proto3"`, `message`, types (`int32`, `string`, `bool`, `double`...), `repeated` pour une liste, `enum`. Les **numéros de champ** (`= 1`) identifient les champs dans le binaire et ne doivent **jamais être changés**.
- Taille : **Protobuf < JSON < XML**. Ici 41 < 127 < 224 octets.
- Protobuf encode les entiers en **varint** (les petits nombres prennent moins d'octets) et n'écrit **pas** les noms des champs.
- Bibliothèques Node : `protobufjs` (`load`/`loadSync`, `lookupType`, `verify`, `create`, `encode().finish()` qui renvoie un Buffer, `decode`, `toObject`) et `xml-js` (`json2xml`, `xml2json`).
- `console.time('label')` et `console.timeEnd('label')` mesurent une durée en ms.
- Avantages de Protobuf : compact, rapide, typé, compatible en avant et en arrière (on peut ajouter des champs). Inconvénients : illisible par un humain, et le `.proto` doit être partagé entre le client et le serveur.
