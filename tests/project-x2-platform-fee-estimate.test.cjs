const fs=require('fs');const html=fs.readFileSync('index.html','utf8');
const helper=html.match(/function frCalcPlatformCharge\(base\)\{([^}]+)\}/);
if(!helper)throw new Error('Missing shared 2.5% platform charge calculator');
const fn=new Function('base',helper[1]);
for(const [base,expected] of [[100,2.5],[200,5],[500,12.5],[800,20],[1000,25],[2000,25],[5000,25],[1,0.03],[0,0],[499.99,12.5]]){const got=fn(base);if(got!==expected)throw new Error('Fee mismatch for '+base+': expected '+expected+', got '+got);}
if(!html.includes('frPlatformFeeEstimate'))throw new Error('Missing cart fee breakdown UI');
if(!html.includes('frUpdatePlatformFeeEstimate()'))throw new Error('Cart render does not refresh fee estimate');
if(!html.includes('Platform charge (2.5%)'))throw new Error('Fee estimate label missing');
if(!html.includes('Platform Charge: 2.5% (maximum ₹25 per transaction)'))throw new Error('Service charges notice must show the ₹25 per-transaction cap');
console.log('Project X2 platform fee calculator/UI contract PASS');
const rideEstimate=html.match(/function frUpdateRidePlatformEstimate\(\)\{([\s\S]*?)\}\s*(?:function|const|let|\/\/)/);
if(!rideEstimate)throw new Error('Missing ride fee estimate updater');
const rideFn=new Function('
for(const [base,fee,total] of [[100,2.5,102.5],[500,12.5,512.5],[1000,25,1025],[2500,25,2525]]){
 const input={value:String(base)},output={textContent:''},button={disabled:false};
 rideFn(id=>id==='frRideFeeBase'?input:id==='frRideFeeResult'?output:id==='frRideFeePayBtn'?button:null,fn);
 if(!output.textContent.includes('platform fee (2.5%, max ₹25): ₹'+fee.toFixed(2)))throw new Error('Ride fee label/value mismatch for '+base);
 if(!output.textContent.includes('Customer total: ₹'+total.toFixed(2)))throw new Error('Ride total mismatch for '+base);
 if(!output.textContent.includes('Partner/driver receives full base: ₹'+base.toFixed(2)))throw new Error('Partner/driver base amount mismatch for '+base);
 if(button.disabled)throw new Error('Positive ride base should enable platform fee action');
}
console.log('Project X2 ride fee estimate contract PASS');
,'frCalcPlatformCharge',rideEstimate[1]);
for(const [base,fee,total] of [[100,2.5,102.5],[500,12.5,512.5],[1000,25,1025],[2500,25,2525]]){
 const input={value:String(base)},output={textContent:''},button={disabled:false};
 rideFn(id=>id==='frRideFeeBase'?input:id==='frRideFeeResult'?output:id==='frRideFeePayBtn'?button:null);
 if(!output.textContent.includes('platform fee (2.5%, max ₹25): ₹'+fee.toFixed(2)))throw new Error('Ride fee label/value mismatch for '+base);
 if(!output.textContent.includes('Customer total: ₹'+total.toFixed(2)))throw new Error('Ride total mismatch for '+base);
 if(!output.textContent.includes('Partner/driver receives full base: ₹'+base.toFixed(2)))throw new Error('Partner/driver base amount mismatch for '+base);
 if(button.disabled)throw new Error('Positive ride base should enable platform fee action');
}
console.log('Project X2 ride fee estimate contract PASS');
