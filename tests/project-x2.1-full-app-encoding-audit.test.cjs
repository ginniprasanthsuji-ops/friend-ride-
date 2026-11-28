const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
const sections=[...html.matchAll(/<section\\b[^>]*id=["']([^"']+)["'][^>]*>/g)].map(m=>m[1]);
if(!sections.length)throw new Error('No app sections found');
// Detect common UTF-8/emoji mojibake across the complete source, not just Home.
const patterns=[/à°[\\s\\S]{0,5}/g,/ð[\\s\\S]{0,4}/g,/â[\\s\\S]{0,4}/g,/ï¸[\\s\\S]{0,3}/g,/�/g];
const hits=[];
for(const [name,re] of patterns.entries()){
 const matches=[...html.matchAll(re)];
 if(matches.length)hits.push({pattern:name,count:matches.length,samples:matches.slice(0,5).map(m=>m[0])});
}
console.log('App sections audited: '+sections.length+' ('+sections.join(', ')+')');
console.log('Encoding issues detected: '+hits.reduce((n,h)=>n+h.count,0));
if(hits.length){console.error(JSON.stringify(hits,null,2));process.exitCode=1;}
else console.log('Full-app UTF-8 encoding audit PASS');
