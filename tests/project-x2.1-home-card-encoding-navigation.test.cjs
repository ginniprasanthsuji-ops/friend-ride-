const fs=require('fs');const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('<section id="home" class="page active">');
const end=html.indexOf('<section id="explore"',start);
if(start<0||end<0)throw new Error('Home section boundaries missing');
const home=html.slice(start,end);
for(const label of ['Ride','Food','Friend Mart','Parcel','Goods','Home Services','Schedule','All Services','Laundry','Recharges & Bills','My Orders','Track','Saved Address','Favorites']){
 if(!home.includes('<b>'+label+'</b>'))throw new Error('Home card label missing: '+label);
}
for(const [label,target] of [['Ride',"showPage('ride')"],['Food',"showPage('food')"],['Friend Mart',"showPage('shops')"],['Parcel',"showPage('parcel')"],['Goods',"showPage('goods')"],['Home Services',"showPage('homeServices')"],['Schedule',"showPage('scheduled')"],['All Services',"showPage('explore')"],['Laundry',"showPage('laundryService')"],['Recharges & Bills',"showPage('billPayments')"],['My Orders',"showPage('orders')"],['Track',"showPage('tracking')"],['Saved Address',"showPage('profile')"],['Favorites',"showPage('shops')"]]){
 const pos=home.indexOf('<b>'+label+'</b>');
 const button=home.lastIndexOf('<button',pos);
 const close=home.indexOf('</button>',pos);
 if(button<0||close<0||!home.slice(button,close).includes(target))throw new Error('Home card navigation target mismatch: '+label);
}
if(/ð|à°|â|ï¸/.test(home))throw new Error('Home section contains mojibake sequences');
for(const icon of ['🍛','📦','🧰','🗓️','🏠','♡'])if(!home.includes(icon))throw new Error('Expected clean icon missing: '+icon);
console.log('Project X2.1 home-card encoding/navigation static regression PASS');
