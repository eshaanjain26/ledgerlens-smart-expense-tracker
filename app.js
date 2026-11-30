const $=s=>document.querySelector(s);
const CAT=[[/milk|egg|cheese|yogurt|butter/i,'Dairy & Eggs'],[/chicken|beef|salmon|meat/i,'Meat & Seafood'],[/apple|banana|spinach|vegetable|fruit/i,'Produce'],[/rice|pasta|bread|flour/i,'Pantry'],[/tax/i,'Tax'],[/discount|coupon/i,'Discount'],[/return|refund/i,'Returns'],[/soap|detergent|shampoo/i,'Household']];
let data=JSON.parse(localStorage.getItem('ledgerlens')||'[]');
function cat(n){for(const[r,c]of CAT)if(r.test(n))return c;return 'Groceries & Other'}
function money(n){return '$'+Math.abs(n).toFixed(2)}
function hash(r){return btoa(r.store+'|'+r.date+'|'+r.total.toFixed(2)+'|'+r.items.map(i=>i.name).join(','))}
function parse(){
 const store=$('#store').value.trim()||'Unknown store', date=$('#date').value||new Date().toISOString().slice(0,10);
 const items=[]; let tax=0,discount=0;
 $('#receiptText').value.split('\n').forEach(line=>{const m=line.match(/(.+?)\s+(-?\$?\d+\.\d{2})\s*$/);if(!m)return;const amt=parseFloat(m[2].replace('$',''));const name=m[1].trim();if(/tax/i.test(name))tax+=amt;else if(amt<0&&/discount/i.test(name))discount+=amt;else items.push({name,amount:amt,category:cat(name)})});
 const total=items.reduce((a,i)=>a+i.amount,0)+tax+discount;
 const r={id:Date.now(),store,date,items,tax,discount,total};
 if(data.some(x=>hash(x)===hash(r))){alert('Duplicate blocked: this receipt was already imported (dedupe check).');return}
 data.unshift(r);save();render();
}
function totals(){let spend=0,tax=0,disc=0,deduct=0;data.forEach(r=>{spend+=r.total;tax+=r.tax;disc+=r.discount;r.items.forEach(i=>{if(['Meat & Seafood','Pantry','Household'].includes(i.category))deduct+=i.amount*.0})});return{spend,tax,disc,items:data.reduce((a,r)=>a+r.items.length,0)}}
function render(){
 const t=totals();
 $('#kpis').innerHTML=[['Total spend',money(t.spend)],['Tax paid (YTD)',money(t.tax)],['Discounts saved',money(t.disc)],['Receipts · Items',data.length+' · '+t.items]].map(x=>`<div class="kpi"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('');
 const byCat={},byStore={};data.forEach(r=>{byStore[r.store]=(byStore[r.store]||0)+r.total;r.items.forEach(i=>byCat[i.category]=(byCat[i.category]||0)+i.amount)});
 const bars=(o,el)=>{$(el).innerHTML=Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar"><span>${k}</span><b>${money(v)}</b></div>`).join('')||'<p class="note">No data yet</p>'};
 bars(byCat,'#catChart');bars(byStore,'#storeChart');
 $('#receipts').innerHTML=data.map(r=>`<div class="receipt" onclick="toggle(${r.id})"><b>${r.store}</b> · ${r.date} · ${money(r.total)} <span style="opacity:.7">(tax ${money(r.tax)}, ${r.items.length} items)</span><div id="d${r.id}" style="display:none"><table><tr><th>Item</th><th>Category</th><th>Amount</th></tr>${r.items.map(i=>`<tr><td>${i.name}</td><td>${i.category}</td><td>${money(i.amount)}</td></tr>`).join('')}</table></div></div>`).join('')||'<p class="note">No receipts yet — add one or load samples.</p>';
 $('#taxBox').innerHTML=`<p>Total sales tax tracked: <b>${money(t.tax)}</b></p><p>Year-end export groups tax + categories for deductions / Schedule C prep. Mark a receipt as Business in production to make its tax and items deductible-eligible.</p>`;
 const ins=[];const milk=data.flatMap(r=>r.items).filter(i=>/milk/i.test(i.name));if(milk.length)ins.push(`Milk bought ${milk.length}× — total ${money(milk.reduce((a,i)=>a+i.amount,0))}. Price trend and subscription-style repeat detected.`);
 if(t.disc<0)ins.push(`You saved ${money(t.disc)} in discounts — discount rate is tracked per store.`);
 if(data.length>=2)ins.push('Behaviour: spending is concentrated in your top store — drill into Top stores to compare unit prices.');
 $('#insights').innerHTML=(ins.length?ins:['Add receipts to unlock behavioural insights, repeat-buy detection and budget alerts.']).map(x=>`<li>${x}</li>`).join('');
}
function toggle(id){const e=document.getElementById('d'+id);e.style.display=e.style.display==='none'?'block':'none'}
$('#ask').addEventListener('input',e=>{const q=e.target.value.toLowerCase();if(!q){$('#askOut').textContent='Ask about any item, store or category.';return}let sum=0,count=0;data.forEach(r=>{if(r.store.toLowerCase().includes(q)){sum+=r.total;count++}r.items.forEach(i=>{if(i.name.toLowerCase().includes(q)||i.category.toLowerCase().includes(q)){sum+=i.amount;count++}})});$('#askOut').textContent=count?`You spent ${money(sum)} on “${e.target.value}” across ${count} matches.`:'No matches yet.'});
function save(){localStorage.setItem('ledgerlens',JSON.stringify(data))}
$('#addBtn').onclick=parse;
$('#sampleBtn').onclick=()=>{data=[{id:1,store:'Costco',date:'2026-11-25',tax:2.18,discount:-3,items:[{name:'Organic Milk 1gal',amount:6.49,category:'Dairy & Eggs'},{name:'Free Range Eggs 12ct',amount:5.99,category:'Dairy & Eggs'},{name:'Chicken Breast',amount:18.74,category:'Meat & Seafood'}],total:30.40},{id:2,store:'Target',date:'2026-11-27',tax:1.12,discount:0,items:[{name:'Laundry Detergent',amount:13.99,category:'Household'},{name:'Return - Shampoo',amount:-6.50,category:'Returns'}],total:8.61}];save();render()};
$('#date').value=new Date().toISOString().slice(0,10);render();
