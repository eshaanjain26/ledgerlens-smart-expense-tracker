const $=s=>document.querySelector(s);
const CAT=[[/milk|egg|cheese|yogurt|butter/i,'Dairy & Eggs'],[/chicken|beef|salmon|meat/i,'Meat & Seafood'],[/apple|banana|spinach|vegetable|fruit/i,'Produce'],[/rice|pasta|bread|flour/i,'Pantry'],[/electric|water|gas bill|utility|internet|phone bill/i,'Utilities & Bills'],[/macbook|iphone|ipad|airpods|apple watch|laptop|monitor|studio display/i,'Electronics'],[/shirt|shoes|dress|clothing|jacket/i,'Clothing'],[/burger|pizza|restaurant|meal|food delivery|doordash|uber eats/i,'Dining & Delivery'],[/ride|trip|uber(?! eats)/i,'Transport'],[/tax/i,'Tax'],[/discount|coupon/i,'Discount'],[/return|refund/i,'Returns'],[/soap|detergent|shampoo/i,'Household'],[/invoice|consulting|software|subscription/i,'Services']];
let data=JSON.parse(localStorage.getItem('ledgerlens')||'[]');
let previewItems=[];let range={from:null,to:null,label:'All time'};let drill=null;
const R=n=>Math.round(n*100)/100;
function cat(n){for(const[r,c]of CAT)if(r.test(n))return c;return 'General'}
function money(n){const v=R(n);return (v<0?'-$':'$')+Math.abs(v).toFixed(2)}
function hash(r){return btoa(unescape(encodeURIComponent(r.store+'|'+r.date+'|'+r.total.toFixed(2)+'|'+(r.items||[]).map(i=>i.name).join(','))))}
function save(){localStorage.setItem('ledgerlens',JSON.stringify(data))}
function inRange(r){return(!range.from||r.date>=range.from)&&(!range.to||r.date<=range.to)}
function filtered(){return data.filter(inRange)}
/* ---------- receipt parsing / itemization + tax engine ---------- */
const TAX_TYPES=[[/utility (service )?tax|public utility/i,'Utility tax'],[/franchise/i,'Franchise fee'],[/regulat|recovery (fee|charge)|compliance/i,'Regulatory fee'],[/sales tax|estimated tax/i,'Sales tax'],[/state tax/i,'State tax'],[/county tax/i,'County tax'],[/city tax|local tax/i,'City / local tax'],[/911|e911/i,'911 fee'],[/surcharge/i,'Surcharge'],[/^tax| vat/i,'Other tax']];
function taxType(name){for(const[r,t]of TAX_TYPES)if(r.test(name))return t;return null}
function settings(){try{return JSON.parse(localStorage.getItem('ll_settings')||'{}')}catch(e){return{}}}
function homeRate(){const s=settings();return typeof s.taxRate==='number'?s.taxRate:9.3} /* default: Lake Stevens, WA combined (WA 6.5% state + local) — editable in Tax Center */
function parseLines(text,sign){
 const items=[],taxLines=[];let discount=0,shipping=0;
 (text||'').split('\n').forEach(raw=>{const line=raw.replace(/\s+/g,' ').trim();const m=line.match(/(.+?)\s+(-?\$?\(?[\d,]+\.\d{2}\)?)\s*$/);if(!m)return;let amt=parseFloat(m[2].replace(/[$,()]/g,''));if(/\(/.test(m[2]))amt=-amt;
  const name=m[1].replace(/^[-*•\d.)\s]+/,'').trim();if(name.length<2||name.length>90)return;
  if(/subtotal|total before tax|^total|^grand total|amount due|^balance/i.test(name))return;
  amt*=sign;const tt=taxType(name);
  if(tt)taxLines.push({name,type:tt,amount:amt});
  else if(/discount|coupon|promo/i.test(name))discount+=amt;else if(/shipping|delivery fee/i.test(name))shipping+=amt;else items.push({name,amount:amt,category:cat(name)})});
 const tax=R(taxLines.reduce((a,t)=>a+t.amount,0));
 const total=R(items.reduce((a,i)=>a+i.amount,0)+tax+discount+shipping);
 return{items,taxLines,tax,discount:R(discount),shipping:R(shipping),total,taxSource:taxLines.length?'captured':'none'};
}
/* Reconcile against a known total: derive missing tax, and validate captured tax vs the location rate. */
function reconcileTax(parsed,knownTotal,ratePct){
 const p={...parsed};const itemsSum=R(p.items.reduce((a,i)=>a+i.amount,0));
 if(typeof knownTotal==='number'&&isFinite(knownTotal)){
  const diff=R(knownTotal-itemsSum-(p.shipping||0)-(p.discount||0)-(p.tax||0));
  if(p.tax===0&&diff>0&&diff<=Math.max(2,R(itemsSum*0.25))){p.taxLines=[...(p.taxLines||[]),{name:'Tax (derived: total − items − shipping)',type:'Derived tax',amount:diff}];p.tax=diff;p.taxSource='estimated'}
  p.total=knownTotal;
 }
 const expected=R(itemsSum*(ratePct||homeRate())/100);
 p.taxExpected=expected;
 p.taxVariance=(p.tax&&expected)?R(p.tax-expected):0;
 p.taxFlag=p.tax&&expected&&Math.abs(p.taxVariance)>Math.max(0.5,expected*0.15)?'variance':'ok';
 return p;
}
function findTotal(text,parsed){
 const pats=[/order total[^\d$-]{0,20}(-?\$?[\d,]+\.\d{2})/i,/total charged[^\d$-]{0,20}(-?\$?[\d,]+\.\d{2})/i,/amount charged[^\d$-]{0,20}(-?\$?[\d,]+\.\d{2})/i,/grand total[^\d$-]{0,20}(-?\$?[\d,]+\.\d{2})/i,/amount due[^\d$-]{0,20}(-?\$?[\d,]+\.\d{2})/i,/^total[:\s]+\$?([\d,]+\.\d{2})/im,/total:\s*\$?([\d,]+\.\d{2})/i];
 for(const p of pats){const m=text.match(p);if(m)return R(parseFloat(m[1].replace(/[$,]/g,'')))}return parsed.total;
}
function addReceipt(r){if(data.some(x=>hash(x)===hash(r))){return false}data.unshift(r);save();return true}
function parseForm(){
 const kind=$('#kind').value,sign=kind==='refund'?-1:1;
 const store=$('#store').value.trim()||'Unknown store',date=$('#date').value||new Date().toISOString().slice(0,10);
 let p=parseLines($('#receiptText').value,sign);p=reconcileTax({...p,items:p.items.map(i=>({...i,amount:Math.abs(i.amount)})),tax:Math.abs(p.tax),taxLines:(p.taxLines||[]).map(t=>({...t,amount:Math.abs(t.amount)}))},Math.abs(p.total));p.items=p.items.map(i=>({...i,amount:R(i.amount*sign)}));p.tax=R(p.tax*sign);p.taxLines=(p.taxLines||[]).map(t=>({...t,amount:R(t.amount*sign)}));p.total=R(p.total*sign);
 if(!p.items.length&&p.total===0){alert('No line items found. Use one line per item, ending with an amount like 12.99');return}
 const r={id:Date.now(),kind,store,date,linked:$('#linked').value||'',...p};
 if(!addReceipt(r)){alert('Duplicate blocked: same store, date, signed total and items already saved.');return}
 render();alert(kind==='refund'?'Refund saved as '+money(r.total)+' — it now offsets your '+store+' spend.':'Receipt saved: '+money(r.total)+' with '+p.items.length+' line items.');
}
/* ---------- rendering ---------- */
function totals(list){let gross=0,refunds=0,tax=0;list.forEach(r=>{if(r.total<0)refunds+=r.total;else gross+=r.total;tax+=r.tax||0});return{gross,refunds,net:R(gross+refunds),tax:R(tax)}}
function render(){
 const list=filtered(),t=totals(list);
 $('#rangeNote').textContent=`Showing ${list.length} of ${data.length} transactions · ${range.label}${range.from?' · '+range.from+' → '+(range.to||'today'):''}. Timeline drives dashboard, insights, drill-down and exports.`;
 $('#kpis').innerHTML=[['Net spend',money(t.net)],['Gross purchases',money(t.gross)],['Refunds (offset)',money(t.refunds)],['Net tax paid',money(t.tax)]].map(x=>`<div class="kpi"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('');
 const byCat={},byStore={};list.forEach(r=>{byStore[r.store]=(byStore[r.store]||0)+r.total;(r.items||[]).forEach(i=>byCat[i.category]=(byCat[i.category]||0)+i.amount)});
 const bars=(o,el,kind)=>{$(el).innerHTML=Object.entries(o).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).map(([k,v])=>`<div class="bar" style="cursor:pointer" onclick="setDrill('${kind}','${k.replace(/'/g,"\\'")}')"><span>${k}</span><b>${money(v)}</b></div>`).join('')||'<p class="note">No data in this timeline</p>'};
 bars(byCat,'#catChart','category');bars(byStore,'#storeChart','store');
 $('#linked').innerHTML='<option value="">Auto-match by store</option>'+data.filter(r=>r.kind!=='refund').map(r=>`<option value="${r.id}">${r.store} · ${r.date} · ${money(r.total)}</option>`).join('');
 $('#receipts').innerHTML=list.map(r=>`<div class="receipt" onclick="toggle(${r.id})"><b>${r.kind==='refund'?'↩ Refund · ':''}${r.store}</b> · ${r.date} · <b>${money(r.total)}</b> <span style="opacity:.7">(tax ${money(r.tax||0)}, ${(r.items||[]).length} items)</span><div id="d${r.id}" style="display:none"><table><tr><th>Item</th><th>Category</th><th>Amount</th></tr>${(r.items||[]).map(i=>`<tr><td>${i.name}</td><td>${i.category}</td><td>${money(i.amount)}</td></tr>`).join('')}</table></div></div>`).join('')||'<p class="note">Nothing in this timeline yet.</p>';
 const byType={},flags=[];let captured=0,estimated=0;
 list.forEach(r=>{(r.taxLines&&r.taxLines.length?r.taxLines:[{type:'Sales tax',amount:r.tax||0}]).forEach(tl=>{byType[tl.type]=(byType[tl.type]||0)+tl.amount});
  if(r.taxSource==='estimated')estimated+=r.tax||0;else captured+=r.tax||0;
  if(r.taxFlag==='variance')flags.push(`${r.store} ${r.date}: captured tax ${money(r.tax)} vs ~${money(r.taxExpected||0)} expected at ${homeRate()}% — check jurisdiction or non-taxable items.`)});
 $('#taxBox').innerHTML=`<p>Net tax in timeline: <b>${money(t.tax)}</b> — captured from documents: ${money(captured)} · AI-derived/estimated: ${money(estimated)} (refund tax subtracted).</p>
 <h4>Tax by type</h4>${Object.entries(byType).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).map(([k,v])=>`<div class="bar"><span>${k}</span><b>${money(v)}</b></div>`).join('')||'<p class="note">No tax captured yet</p>'}
 ${flags.length?'<h4>Needs review</h4>'+flags.slice(0,5).map(f=>`<p class="note">⚠ ${f}</p>`).join(''):''}
 <label>Your purchase location combined tax rate % (state + county/city) <input id="taxRate" type="number" step="0.1" value="${homeRate()}"></label>
 <button class="ghost" onclick="localStorage.setItem('ll_settings',JSON.stringify({taxRate:parseFloat(document.getElementById('taxRate').value)||9.3}));render()">Save rate</button>
 <p class="note">Default 9.3% = Lake Stevens, WA (WA state 6.5% + local). Change it per your state/county — expected tax on every new invoice is validated against it, utility taxes and fees are captured line by line, and missing tax is derived from the document total and marked Estimated.</p>`;
 renderInsights(list);renderDrill(list);renderPreview();
}
function renderInsights(list){
 const ins=[];const byMonth={},byCat={};list.forEach(r=>{byMonth[r.date.slice(0,7)]=(byMonth[r.date.slice(0,7)]||0)+r.total;(r.items||[]).forEach(i=>byCat[i.category]=(byCat[i.category]||0)+i.amount)});
 const months=Object.entries(byMonth).sort();if(months.length>=2){const[a,b]=[months[months.length-2],months[months.length-1]];const d=R(b[1]-a[1]);ins.push(`Month trend: ${b[0]} is ${money(b[1])} vs ${money(a[1])} in ${a[0]} — ${d>=0?'up':'down'} ${money(Math.abs(d))}. Click a month in Biggest transactions or a category to see what drove it.`)}
 const topCat=Object.entries(byCat).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))[0];if(topCat)ins.push(`Largest category: ${topCat[0]} at ${money(topCat[1])} — click it in the breakdown to drill into its items and receipts.`);
 const itemMap={};list.forEach(r=>(r.items||[]).forEach(i=>{const k=i.name.toLowerCase();itemMap[k]=itemMap[k]||{name:i.name,count:0,total:0};itemMap[k].count++;itemMap[k].total+=i.amount}));
 const repeats=Object.values(itemMap).filter(i=>i.count>=2).sort((a,b)=>b.count-a.count)[0];if(repeats)ins.push(`Most repeated buy: ${repeats.name} ×${repeats.count} = ${money(repeats.total)}. Repeat buys are your best price-watch and subscription candidates.`);
 const avg=list.length?R(totals(list).net/list.length):0;if(list.length)ins.push(`Average transaction (net): ${money(avg)} across ${list.length} transactions in this timeline.`);
 $('#insights').innerHTML=(ins.length?ins:['Add or import receipts to unlock insights.']).map(x=>`<p>• ${x}</p>`).join('');
 const topItems=Object.values(itemMap).sort((a,b)=>Math.abs(b.total)-Math.abs(a.total)).slice(0,10);
 $('#topItems').innerHTML=topItems.map(i=>`<div class="bar" style="cursor:pointer" onclick="setDrill('item','${i.name.replace(/'/g,"\\'")}')"><span>${i.name} ×${i.count}</span><b>${money(i.total)}</b></div>`).join('')||'<p class="note">No items yet</p>';
 const big=[...list].sort((a,b)=>Math.abs(b.total)-Math.abs(a.total)).slice(0,8);
 $('#bigTx').innerHTML=big.map(r=>`<div class="bar" style="cursor:pointer" onclick="setDrill('store','${r.store.replace(/'/g,"\\'")}')"><span>${r.store} · ${r.date}</span><b>${money(r.total)}</b></div>`).join('')||'<p class="note">No transactions yet</p>';
}
function setDrill(kind,value){drill={kind,value};render()}
function renderDrill(list){
 const el=$('#drillPanel');if(!drill){el.innerHTML='<p class="note">Drill panel: click any category, store, top item or big transaction and its receipts + item breakdown appear here.</p>';return}
 let rows=[];if(drill.kind==='category')rows=list.filter(r=>(r.items||[]).some(i=>i.category===drill.value));
 if(drill.kind==='store')rows=list.filter(r=>r.store===drill.value);
 if(drill.kind==='item')rows=list.filter(r=>(r.items||[]).some(i=>i.name===drill.value));
 const items={};rows.forEach(r=>(r.items||[]).forEach(i=>{items[i.name]=items[i.name]||{count:0,total:0};items[i.name].count++;items[i.name].total+=i.amount}));
 el.innerHTML=`<h3>Drill: ${drill.kind} = ${drill.value} <button class="ghost" onclick="drill=null;render()">Clear</button></h3>
 <p class="note">${rows.length} transactions · net ${money(rows.reduce((a,r)=>a+r.total,0))}</p>
 <table><tr><th>Item</th><th>Times</th><th>Net total</th><th>Avg</th></tr>${Object.entries(items).sort((a,b)=>Math.abs(b[1].total)-Math.abs(a[1].total)).map(([n,v])=>`<tr><td>${n}</td><td>${v.count}</td><td>${money(v.total)}</td><td>${money(v.total/v.count)}</td></tr>`).join('')}</table>
 <table><tr><th>Date</th><th>Store</th><th>Total</th></tr>${rows.map(r=>`<tr><td>${r.date}</td><td>${r.store}</td><td>${money(r.total)}</td></tr>`).join('')}</table>`;
}
function toggle(id){const e=document.getElementById('d'+id);e.style.display=e.style.display==='none'?'block':'none'}
/* ---------- timeline + export/import backup ---------- */
function applyRange(){
 const p=$('#rangePreset').value;const now=new Date();let from=null,to=null,label='All time';
 if(p==='custom'){from=$('#rangeFrom').value||null;to=$('#rangeTo').value||null;label='Custom'}
 else if(p==='ytd'){from=now.getFullYear()+'-01-01';label='Year to date'}
 else if(p!=='all'){const d=new Date(now);d.setDate(d.getDate()-Number(p));from=d.toISOString().slice(0,10);label='Last '+p+' days'}
 range={from,to,label};render();
}
$('#rangeApply').onclick=applyRange;$('#rangePreset').addEventListener('change',applyRange);
function dl(name,content,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click()}
function csvEsc(s){return '"'+String(s??'').replace(/"/g,'""')+'"'}
$('#expTx').onclick=()=>{const rows=[['date','store','type','total','tax','discount','items']];filtered().forEach(r=>rows.push([r.date,r.store,r.kind||'purchase',r.total,r.tax||0,r.discount||0,(r.items||[]).length]));dl('ledgerlens-transactions.csv',rows.map(r=>r.map(csvEsc).join(',')).join('\n'),'text/csv')};
$('#expItems').onclick=()=>{const rows=[['date','store','item','category','amount']];filtered().forEach(r=>(r.items||[]).forEach(i=>rows.push([r.date,r.store,i.name,i.category,i.amount])));dl('ledgerlens-line-items.csv',rows.map(r=>r.map(csvEsc).join(',')).join('\n'),'text/csv')};
$('#expJson').onclick=()=>dl('ledgerlens-backup.json',JSON.stringify(data,null,2),'application/json');
$('#impJson').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const arr=JSON.parse(await f.text());let n=0;arr.forEach(r=>{if(r.store&&r.date&&typeof r.total==='number'&&addReceipt(r))n++});render();alert('Backup import: '+n+' new transactions added (duplicates skipped).')}catch(err){alert('That file is not a LedgerLens JSON backup: '+err.message)}});
/* ---------- import preview ---------- */
function fingerprint(o){return(o.store+'|'+o.date+'|'+Number(o.total).toFixed(2)).toLowerCase()}
function toPreview(list,source){list.forEach(o=>{o.source=source;o.dup=data.some(r=>fingerprint(r)===fingerprint(o))||previewItems.some(p=>fingerprint(p)===fingerprint(o));previewItems.push(o)});renderPreview()}
function renderPreview(){const el=$('#preview');if(!el)return;el.innerHTML=previewItems.length?previewItems.map((o,i)=>`<label style="display:block"><input type="checkbox" data-pi="${i}" ${o.dup?'':'checked'} style="width:auto"> ${o.dup?'⚠ DUPLICATE · ':''}${o.store} · ${o.date} · <b>${money(o.total)}</b> <span style="opacity:.7">${o.source} · ${o.items?o.items.length+' items itemized':''} ${o.note||''}</span></label>`).join(''):'<p class="note">Nothing staged yet — parse a PDF, an email, or connect Gmail.</p>'}
$('#importBtn').onclick=()=>{let n=0;document.querySelectorAll('[data-pi]:checked').forEach(cb=>{const o=previewItems[Number(cb.dataset.pi)];const r={id:Date.now()+n+Math.random(),kind:o.total<0?'refund':'purchase',store:o.store,date:o.date,linked:'',items:o.items&&o.items.length?o.items:[{name:o.note||o.source,amount:R(o.total-(o.tax||0)),category:cat(o.note||o.store)}],tax:o.tax||0,taxLines:o.taxLines||[],taxSource:o.taxSource||'captured',taxExpected:o.taxExpected||0,taxFlag:o.taxFlag||'',discount:o.discount||0,total:o.total};if(addReceipt(r))n++});previewItems=[];render();alert('Imported '+n+' transaction(s) with their line items.')};
/* ---------- PDF import (itemized) ---------- */
$('#pdfFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;
 try{pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
 const buf=await f.arrayBuffer();const pdf=await pdfjsLib.getDocument({data:buf}).promise;let text='';
 for(let p=1;p<=pdf.numPages;p++){const page=await pdf.getPage(p);const tc=await page.getTextContent();let lastY=null;tc.items.forEach(it=>{if(lastY!==null&&Math.abs(it.transform[5]-lastY)>2)text+='\n';text+=it.str+' ';lastY=it.transform[5]});text+='\n'}
 const sign=/refund|credit note/i.test(text)?-1:1;let parsed=parseLines(text,sign);const ft=findTotal(text,parsed);const total=sign<0?-Math.abs(ft):ft;
 parsed=reconcileTax({ ...parsed,items:parsed.items.map(i=>({...i,amount:Math.abs(i.amount)})),tax:Math.abs(parsed.tax),taxLines:(parsed.taxLines||[]).map(t=>({...t,amount:Math.abs(t.amount)}))},Math.abs(total));
 const store=(text.match(/(apple|amazon|temu|macy'?s|kohl'?s|costco|target|walmart|uber|doordash)/i)||[])[0]||(text.trim().split('\n')[0]||'Bill / Invoice').slice(0,40);
 toPreview([{store,date:new Date().toISOString().slice(0,10),items:parsed.items.map(i=>({...i,amount:R(i.amount*sign)})),tax:R(parsed.tax*sign),taxLines:(parsed.taxLines||[]).map(t=>({...t,amount:R(t.amount*sign)})),taxSource:parsed.taxSource,taxExpected:parsed.taxExpected,taxFlag:parsed.taxFlag,total,note:f.name}],'PDF');alert('PDF itemized: '+parsed.items.length+' line items, total '+money(total)+', tax '+money(R(parsed.tax*sign))+' ('+parsed.taxSource+'). Review in the preview, then Import.');
 }catch(err){alert('Could not extract text from that PDF (scanned-image PDFs need OCR, a production step). '+err.message)}});
/* ---------- email parsing (itemized from body) ---------- */
function merchantFrom(text,from){
 const hay=(from+' '+text).toLowerCase();
 const map=[['apple','Apple'],['amazon','Amazon'],['temu','Temu'],['macys',"Macy's"],['macy',"Macy's"],['kohls',"Kohl's"],['kohl',"Kohl's"],['uber','Uber'],['doordash','DoorDash'],['costco','Costco'],['target','Target'],['walmart','Walmart'],['netflix','Netflix'],['shell','Shell']];
 for(const[k,v]of map)if(hay.includes(k))return v;return null;
}
function parseEmailFull(text,from,subject,dateHint){
 const store=merchantFrom(text,from)||'Email import';
 const sign=/refund|return processed|credit back/i.test(text+subject)?-1:1;
 let parsed=parseLines(text,1);let total=findTotal(text,parsed);
 if(!parsed.items.length){const amtM=text.match(/(?:\$|USD\s?)([\d,]+\.\d{2})/);if(!amtM)return null;total=parseFloat(amtM[1].replace(/,/g,''));parsed.items=[{name:(subject||'Email transaction').slice(0,60),amount:total,category:cat(subject+' '+store)}]}
 parsed=reconcileTax(parsed,Math.abs(total));
 total=Math.abs(parsed.total)*sign;const items=parsed.items.map(i=>({...i,amount:R(i.amount*sign)}));
 return{store,date:dateHint||new Date().toISOString().slice(0,10),items,tax:R((parsed.tax||0)*sign),taxLines:(parsed.taxLines||[]).map(t=>({...t,amount:R(t.amount*sign)})),taxSource:parsed.taxSource,taxExpected:R((parsed.taxExpected||0)*sign),taxFlag:parsed.taxFlag,discount:parsed.discount||0,total,note:(subject||'').slice(0,60)};
}
$('#mailParseBtn').onclick=()=>{const t=$('#mailText').value;if(!t.trim()){alert('Paste an email or alert first.');return}const o=parseEmailFull(t,'','',null);if(!o){alert('No amount found in that text.');return}toPreview([o],'Email')};
$('#mailFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;const t=await f.text();
 if(f.name.endsWith('.csv')){const rows=t.split('\n').slice(1).filter(Boolean).map(l=>{const c=l.split(',');const amt=parseFloat(c[2])||0;return{store:c[1]||'CSV import',date:c[0]||new Date().toISOString().slice(0,10),total:amt,tax:0,items:[{name:c[3]||'CSV line',amount:amt,category:cat(c[3]||'')}],note:'CSV'}}).filter(r=>r.total!==0);toPreview(rows,'CSV')}
 else{const o=parseEmailFull(t,'','',null);if(o)toPreview([o],'Email file')}});
/* ---------- Gmail client-side connect (historical, itemized) ---------- */
function b64d(s){try{return decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/'))))}catch(e){return atob(s.replace(/-/g,'+').replace(/_/g,'/'))}}
function bodyText(payload){
 if(!payload)return'';let out='';
 if(payload.body&&payload.body.data&&(payload.mimeType==='text/plain'))out+=b64d(payload.body.data)+'\n';
 if(payload.parts)payload.parts.forEach(p=>{out+=bodyText(p)});
 if(!out&&payload.body&&payload.body.data&&payload.mimeType==='text/html'){out+=b64d(payload.body.data).replace(/<br\s*\/?>/gi,'\n').replace(/<\/p>/gi,'\n').replace(/<[^>]+>/g,' ')}
 return out;
}
$('#gmailClientId').value=localStorage.getItem('ll_gmail_client')||'';
$('#gmailClientId').addEventListener('change',e=>localStorage.setItem('ll_gmail_client',e.target.value.trim()));
$('#gmailBtn').onclick=()=>{
 const cid=$('#gmailClientId').value.trim();if(!cid){alert('Paste your Google OAuth Client ID first — see the instructions in this panel.');return}
 if(!window.google||!google.accounts){alert('Google sign-in library still loading — try again in a few seconds.');return}
 const days=Number($('#gmailRange').value),max=Number($('#gmailMax').value);
 const after=new Date(Date.now()-days*864e5);const afterQ=after.toISOString().slice(0,10).replace(/-/g,'/');
 const client=google.accounts.oauth2.initTokenClient({client_id:cid,scope:'https://www.googleapis.com/auth/gmail.readonly',callback:async resp=>{
  if(resp.error){$('#gmailStatus').textContent='Gmail connect failed: '+resp.error;return}
  const H={Authorization:'Bearer '+resp.access_token};$('#gmailStatus').textContent='Connected — searching Gmail history…';
  try{
   const queries=[`after:${afterQ} (receipt OR invoice OR bill OR "payment confirmation" OR "transaction alert" OR "order confirmation" OR refund OR "your order")`,
    `after:${afterQ} from:(apple.com OR amazon.com OR temu.com OR macys.com OR kohls.com OR uber.com OR doordash.com OR costco.com OR target.com OR walmart.com)`,
    `after:${afterQ} (MacBook OR "Studio" OR iPhone) (invoice OR receipt OR order)`];
   const ids=new Set();
   for(const q of queries){let token='';let fetched=0;
    while(fetched<max){const url=`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=100&q=${encodeURIComponent(q)}${token?'&pageToken='+token:''}`;
     const j=await(await fetch(url,{headers:H})).json();(j.messages||[]).forEach(m=>ids.add(m.id));fetched+=(j.messages||[]).length;
     if(!j.nextPageToken)break;token=j.nextPageToken}
    $('#gmailStatus').textContent=`Searching… ${ids.size} candidate messages so far.`}
   const parsed=[];let done=0;
   for(const id of [...ids].slice(0,max)){const d=await(await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`,{headers:H})).json();
    const hd=Object.fromEntries((d.payload?.headers||[]).map(h=>[h.name.toLowerCase(),h.value]));
    const date=new Date(Number(d.internalDate)||Date.parse(hd.date||'')).toISOString().slice(0,10);
    const text=(hd.subject||'')+'\n'+bodyText(d.payload);
    const o=parseEmailFull(text,hd.from||'',hd.subject||'',date);if(o&&o.total!==0)parsed.push(o);
    done++;if(done%25===0)$('#gmailStatus').textContent=`Reading messages… ${done}/${Math.min(ids.size,max)} parsed into ${parsed.length} transactions.`}
   $('#gmailStatus').textContent=`Gmail: ${ids.size} messages searched, ${parsed.length} transactions itemized and staged below. Duplicates are flagged and unchecked — review, then Import.`;
   toPreview(parsed,'Gmail');
  }catch(err){$('#gmailStatus').textContent='Gmail fetch failed: '+err.message}
 }});client.requestAccessToken();
};
/* ---------- misc ---------- */
$('#ask').addEventListener('input',e=>{const q=e.target.value.toLowerCase();if(!q){$('#askOut').textContent='Net totals in the selected timeline — refunds already subtracted.';return}let sum=0,count=0;filtered().forEach(r=>{if(r.store.toLowerCase().includes(q)){sum+=r.total;count++}(r.items||[]).forEach(i=>{if(i.name.toLowerCase().includes(q)||i.category.toLowerCase().includes(q)){sum+=i.amount;count++}})});$('#askOut').textContent=count?`Net spent on “${e.target.value}”: ${money(sum)} across ${count} matches in this timeline.`:'No matches in this timeline.'});
$('#addBtn').onclick=parseForm;
$('#sampleBtn').onclick=()=>{data=[{id:1,kind:'purchase',store:'Costco',date:'2026-11-25',linked:'',tax:2.18,discount:-3,items:[{name:'Organic Milk 1gal',amount:6.49,category:'Dairy & Eggs'},{name:'Free Range Eggs 12ct',amount:5.99,category:'Dairy & Eggs'},{name:'Chicken Breast',amount:18.74,category:'Meat & Seafood'}],total:30.40},{id:2,kind:'refund',store:'Costco',date:'2026-11-28',linked:'1',tax:-0.54,discount:0,items:[{name:'Chicken Breast (returned)',amount:-18.74,category:'Meat & Seafood'}],total:-19.28}];save();render();alert('Samples loaded: Costco purchase + refund. Net Costco = $11.12.')};
$('#date').value=new Date().toISOString().slice(0,10);render();
