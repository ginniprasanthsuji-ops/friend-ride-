const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

const sections = [...html.matchAll(/<section\b[^>]*\bid=["']([^"']+)["'][^>]*>/g)].map(m => m[1]);
if (!sections.length) throw new Error('No app sections found');

// Validate document encoding metadata before checking source text.
if (!/<meta\s+charset=["']utf-8["']\s*>/i.test(html)) {
  throw new Error('index.html is missing UTF-8 charset metadata');
}

// Detect common mojibake sequences and Unicode replacement characters.
const mojibake = /à°|ð[\u0080-\u00bf]|â[\u0080-\u00bf]|Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]|ï¸|�/g;
const matches = [...html.matchAll(mojibake)];
const samples = matches.slice(0, 10).map(m => ({
  index: m.index,
  sample: html.slice(Math.max(0, m.index - 30), Math.min(html.length, m.index + 90))
}));

const duplicates = sections.filter((id, i) => sections.indexOf(id) !== i);
console.log('App sections audited: ' + sections.length);
console.log('Section IDs: ' + sections.join(', '));
console.log('Duplicate section IDs: ' + duplicates.length);
if (duplicates.length) {
  console.error('Duplicate IDs: ' + [...new Set(duplicates)].join(', '));
  process.exitCode = 1;
}
console.log('Encoding/mojibake markers: ' + matches.length);
if (matches.length) {
  console.error(JSON.stringify(samples, null, 2));
  process.exitCode = 1;
} else if (!duplicates.length) {
  console.log('Full-app encoding/section audit PASS');
}
