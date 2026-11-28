const fs=require('fs');const html=fs.readFileSync('index.html','utf8');
const helper=html.match(/function frCalcPlatformCharge\(base\)\{([^}]+)\}/);
if(!helper)throw new Error('Missing shared 2.5% platform charge calculator');
const fn=new Function('base',helper[1]);
for(const [base,expected] of [[100,2.5],[200,5],[500,12.5],[800,20],[1000,25],[2000,25],[5000,25],[1,0.03],[0,0],[499.99,12.5]]){const got=fn(base);if(got!==expected)throw new Error('Fee mismatch for '+base+': expected '+expected+', got '+got);}
if(!html.includes('frPlatformFeeEstimate'))throw new Error('Missing cart fee breakdown UI');
if(!html.includes('frUpdatePlatformFeeEstimate()'))throw new Error('Cart render does not refresh fee estimate');
if(!html.includes('Platform charge (2.5%)'))throw new Error('Fee estimate label missing');
console.log('Project X2 platform fee calculator/UI contract PASS');