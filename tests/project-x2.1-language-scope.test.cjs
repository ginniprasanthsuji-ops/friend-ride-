const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
if(!/<html\\s+lang=["']en["']>/i.test(html))throw new Error('App language must remain English; Telugu should be limited to the RRS/ERS poster copy');
if(!/<meta\\s+charset=["']utf-8["']\\s*>/i.test(html))throw new Error('UTF-8 charset metadata missing');
for(const label of ['Customer Registration','Full Name','Customer Profile Photo','Gender / Avatar','ERS – Engage Ride Station','RRS'])if(!html.includes(label))throw new Error('Expected English app/RRS/ERS label missing: '+label);
const brokenEmoji=/ð[\\u0080-\\u00bf]{3}|â[\\u0080-\\u00bf]{2}|ï[\\u0080-\\u00bf]{2}/g;
const emojiMatches=[...html.matchAll(brokenEmoji)];
if(emojiMatches.length)throw new Error('Corrupted emoji/symbol sequences remain: '+emojiMatches.length+' occurrences');
console.log('Project X2.1A language-scope metadata and English UI label checks PASS');
