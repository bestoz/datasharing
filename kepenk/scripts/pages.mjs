// GitHub Pages için: derlenmiş oyunu depo kökündeki docs/ klasörüne kopyalar (kepenk.life buradan yayınlanır)
import { rmSync, cpSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const docs = fileURLToPath(new URL('../../docs/', import.meta.url));

rmSync(docs, { recursive: true, force: true });
cpSync(dist, docs, { recursive: true });
writeFileSync(docs + 'CNAME', 'kepenk.life'); // GitHub'ın yazdığı biçim: sonda satır sonu yok
writeFileSync(docs + '.nojekyll', '');
console.log('docs/ hazır:', docs);
