// Extension du lab : mesure fiable (moyenne sur N iterations) pour 3, 1 000 et 100 000 employes.
// Une seule mesure console.time sur 3 elements est dominee par le "bruit" (chargement, JIT) :
// on repete donc l'operation et on fait la moyenne apres un echauffement.
const convert = require('xml-js');
const protobuf = require('protobufjs');
const EmployeeList = protobuf.loadSync('employee.proto').lookupType('Employees');

const names = ['Ali', 'Kamal', 'Amal', 'Sara', 'Youssef', 'Imane', 'Omar', 'Nadia'];
const make = n => ({ employee: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: names[i % names.length], salary: 5000 + (i * 37) % 30000 })) });
const opt = { compact: true, ignoreComment: true, spaces: 0 };

function bench(fn, iterations) {
  for (let i = 0; i < Math.min(iterations, 20); i++) fn();              // echauffement (JIT)
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < iterations; i++) fn();
  return Number(process.hrtime.bigint() - t0) / 1e6 / iterations;        // ms par operation
}

const rows = [];
for (const [n, it] of [[3, 2000], [1000, 200], [100000, 3]]) {
  const obj = make(n);
  const json = JSON.stringify(obj);
  const xml = '<root>' + convert.json2xml(obj, opt) + '</root>';
  const buf = EmployeeList.encode(EmployeeList.create(obj)).finish();
  rows.push({
    n,
    size: { JSON: Buffer.byteLength(json), XML: Buffer.byteLength(xml), Protobuf: buf.length },
    enc: {
      JSON: bench(() => JSON.stringify(obj), it),
      XML: bench(() => convert.json2xml(obj, opt), it),
      Protobuf: bench(() => EmployeeList.encode(EmployeeList.create(obj)).finish(), it),
    },
    dec: {
      JSON: bench(() => JSON.parse(json), it),
      XML: bench(() => JSON.parse(convert.xml2json(xml, { compact: true })), it),
      Protobuf: bench(() => EmployeeList.toObject(EmployeeList.decode(buf)), it),
    },
  });
}

const f = v => v < 0.01 ? v.toFixed(4) : v < 10 ? v.toFixed(3) : v.toFixed(1);
console.log(`Node.js ${process.version}\n`);
for (const r of rows) {
  console.log(`=== ${r.n} employe(s) ===`);
  console.log('Format    | Taille (octets) | Encodage (ms) | Decodage (ms) | Taille vs JSON');
  for (const k of ['JSON', 'XML', 'Protobuf']) {
    console.log(`${k.padEnd(9)} | ${String(r.size[k]).padStart(15)} | ${f(r.enc[k]).padStart(13)} | ${f(r.dec[k]).padStart(13)} | ${(100 * r.size[k] / r.size.JSON).toFixed(0).padStart(4)} %`);
  }
  console.log();
}
require('fs').writeFileSync('benchmark-results.json', JSON.stringify(rows, null, 2));
