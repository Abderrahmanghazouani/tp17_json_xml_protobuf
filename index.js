// TP17 - Comparer JSON, XML et Protobuf (taille des fichiers + temps d'encodage / decodage)
const fs = require('fs');
const convert = require('xml-js');
const protobuf = require('protobufjs');

// Charger la definition Protobuf (le "contrat" des donnees)
const root = protobuf.loadSync('employee.proto');
const EmployeeList = root.lookupType('Employees');

// Liste d'employes
const employees = [];
employees.push({ id: 1, name: 'Ali', salary: 9000 });
employees.push({ id: 2, name: 'Kamal', salary: 22000 });
employees.push({ id: 3, name: 'Amal', salary: 23000 });

// Objet racine compatible avec le message Employees
let jsonObject = { employee: employees };

// ---------- JSON ----------
console.time('JSON encode');
let jsonData = JSON.stringify(jsonObject);
console.timeEnd('JSON encode');

console.time('JSON decode');
let jsonDecoded = JSON.parse(jsonData);
console.timeEnd('JSON decode');

// ---------- XML ----------
const options = { compact: true, ignoreComment: true, spaces: 0 };

console.time('XML encode');
let xmlData = "<root>\n" + convert.json2xml(jsonObject, options) + "\n</root>";
console.timeEnd('XML encode');

console.time('XML decode');
let xmlJson = convert.xml2json(xmlData, { compact: true });   // XML -> JSON (texte)
let xmlDecoded = JSON.parse(xmlJson);                          // -> objet JS
console.timeEnd('XML decode');

// ---------- Protobuf ----------
let errMsg = EmployeeList.verify(jsonObject);                  // conformite au schema
if (errMsg) throw Error(errMsg);

console.time('Protobuf encode');
let message = EmployeeList.create(jsonObject);
let buffer = EmployeeList.encode(message).finish();
console.timeEnd('Protobuf encode');

console.time('Protobuf decode');
let decodedMessage = EmployeeList.decode(buffer);
let protoDecoded = EmployeeList.toObject(decodedMessage);
console.timeEnd('Protobuf decode');

// ---------- Ecriture des fichiers ----------
fs.writeFileSync('data.json', jsonData);
fs.writeFileSync('data.xml', xmlData);
fs.writeFileSync('data.proto', buffer);

// ---------- Tailles ----------
const jsonFileSize = fs.statSync('data.json').size;
const xmlFileSize = fs.statSync('data.xml').size;
const protoFileSize = fs.statSync('data.proto').size;

console.log(`Taille de 'data.json' : ${jsonFileSize} octets`);
console.log(`Taille de 'data.xml' : ${xmlFileSize} octets`);
console.log(`Taille de 'data.proto': ${protoFileSize} octets`);

// Verification de la symetrie encodage / decodage (extension du lab)
console.log('Protobuf decode identique a l\'original :',
  JSON.stringify(protoDecoded) === JSON.stringify(jsonObject));
console.log('Contenu de data.proto (hex) :', buffer.toString('hex'));
