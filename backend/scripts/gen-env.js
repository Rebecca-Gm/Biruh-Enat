// Creates a local .env with random keys. Safe to run once; refuses to overwrite.
const fs = require('fs');
const crypto = require('crypto');
if (fs.existsSync('.env')) { console.log('.env already exists, not touching it.'); process.exit(0); }
const hex = () => crypto.randomBytes(32).toString('hex');
const env = fs.readFileSync('.env.example', 'utf8')
  .replace('REPLACE_WITH_LONG_RANDOM_STRING', crypto.randomBytes(48).toString('base64url'))
  .replace('DATA_KEY=REPLACE_WITH_64_HEX_CHARS', 'DATA_KEY=' + hex())
  .replace('EVIDENCE_KEY=REPLACE_WITH_64_HEX_CHARS', 'EVIDENCE_KEY=' + hex());
fs.writeFileSync('.env', env);
console.log('.env created with random keys. Do not commit it.');
