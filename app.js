const $=s=>document.querySelector(s);
const CAT=[[/milk|egg|cheese|yogurt|butter/i,'Dairy & Eggs'],[/chicken|beef|salmon|meat/i,'Meat & Seafood'],[/apple|banana|spinach|vegetable|fruit/i,'Produce'],[/rice|pasta|bread|flour/i,'Pantry'],[/electric|water|gas bill|utility|internet|phone bill/i,'Utilities & Bills'],[/invoice|consulting|software|subscription/i,'Services'],[/tax/i,'Tax'],[/discount|coupon/i,'Discount'],[/return|refund/i,'Returns'],[/soap|detergent|shampoo/i,'Household']];
let data=JSON.parse(localStorage.getItem('ledgerlens')||'[]');
let previewItems=[];
function cat(n){for(const[r,c]of CAT)if(r.test(n))return c;return 'Groceries & Other'}
function money(n){const v=Math.round(n*100)/100;return (v<0?'-$':'$')+Math.abs(v).toFixed(2)}
function hash(r){return btoa(unescape(encodeURIComponent(r.store+'|'+r.date+'|'+r.total.toFixed(2)+'|'+r.items.map(i=>i.name).join(','))))}
function save(){localStorage.setItem('ledgerlens',JSON.stringify(data))}
function parseLines(text,sign){
 const items=[];let tax=0,discount=0;
 text.split('\n').forEach(line=>{const m=line.match(/(.+?)\s+(-?\$?\(?\d[\d,]*\.\d{2}\)?)\s*$/);if(!m)return;let amt=parseFloat(m[2].replace(/[$,()]/g,''));if(/\(/.test(m[2]))amt=-amt;amt*=sign;const name=m[1].trim();
  if(/sales tax|tax/i.test(name)&&!/taxi/i.test(name))tax+=amt;else if(/discount|coupon/i.test(name))discount+=amt;else items.push({name,amount:amt,category:cat(name)})});
 const R=n=>Math.round(n*100)/100;const total=R(items.reduce((a,i)=>a+i.amount,0)+tax+discount);return{items,tax:R(tax),discount:R(discount),total};
}
function addReceipt(r){
 if(data.some(x=>hash(x)===hash(r))){alert('Duplicate blocked: same store, date, signed total and items already saved.');return false}
 data.unshift(r);save();render();return true;
}
function parseForm(){
 const kind=$('#kind').value, sign=kind==='refund'?-1:1;
 const store=$('#store').value.trim()||'Unknown store', date=$('#date').value||new Date().toISOString().slice(0,10);
 const p=parseLines($('#receiptText').value,sign);
 if(!p.items.length&&p.total===0){alert('No line items found. Use one line per item, ending with an amount like 12.99');return}
 const r={id:Date.now(),kind,store,date,linked:$('#linked').value||'',...p};
 if(addReceipt(r))alert(kind==='refund'?'Refund saved as '+money(r.total)+' — it now offsets your '+store+' spend, category and tax totals.':'Receipt saved: '+money(r.total));
}
function totals(){let gross=0,refunds=0,tax=0,disc=0;data.forEach(r=>{if(r.total<0)refunds+=r.total;else gross+=r.total;tax+=r.tax;disc+=r.discount});return{gross,refunds,net:gross+refunds,tax,disc}}
function render(){
 const t=totals();
 $('#kpis').innerHTML=[['Net spend',money(t.net)],['Gross purchases',money(t.gross)],['Refunds (offset)',money(t.refunds)],['Net tax paid',money(t.tax)]].map(x=>`<div class="kpi"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('');
 const byCat={},byStore={};data.forEach(r=>{byStore[r.store]=(byStore[r.store]||0)+r.total;r.items.forEach(i=>byCat[i.category]=(byCat[i.category]||0)+i.amount)});
 const bars=(o,el)=>{$(el).innerHTML=Object.entries(o).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).map(([k,v])=>`<div class="bar"><span>${k}</span><b>${money(v)}</b></div>`).join('')||'<p class="note">No data yet</p>'};
 bars(byCat,'#catChart');bars(byStore,'#storeChart');
 $('#linked').innerHTML='<option value="">Auto-match by store</option>'+data.filter(r=>r.kind!=='refund').map(r=>`<option value="${r.id}">${r.store} · ${r.date} · ${money(r.total)}</option>`).join('');
 $('#receipts').innerHTML=data.map(r=>`<div class="receipt" onclick="toggle(${r.id})"><b>${r.kind==='refund'?'↩ Refund · ':''}${r.store}</b> · ${r.date} · <b>${money(r.total)}</b> <span style="opacity:.7">(tax ${money(r.tax)}, ${r.items.length} items${r.linked?', offsets receipt #'+r.linked:''})</span><div id="d${r.id}" style="display:none"><table><tr><th>Item</th><th>Category</th><th>Amount</th></tr>${r.items.map(i=>`<tr><td>${i.name}</td><td>${i.category}</td><td>${money(i.amount)}</td></tr>`).join('')}</table></div></div>`).join('')||'<p class="note">No receipts yet.</p>';
 $('#taxBox').innerHTML=`<p>Net sales tax tracked: <b>${money(t.tax)}</b> (refund tax already subtracted). Year-end export groups net tax + categories for deductions / Schedule C prep.</p>`;
 const ins=[];const milk=data.flatMap(r=>r.items).filter(i=>/milk/i.test(i.name));if(milk.length)ins.push(`Milk net total ${money(milk.reduce((a,i)=>a+i.amount,0))} across ${milk.length} lines (refunds included).`);
 if(t.refunds<0)ins.push(`Refunds recovered ${money(-t.refunds)} — your net spend, not gross, is what budgets use.`);
 if(t.disc<0)ins.push(`Discounts saved ${money(-t.disc)} across tracked receipts.`);
 $('#insights').innerHTML=(ins.length?ins:['Add receipts and refunds to unlock insights.']).map(x=>`<li>${x}</li>`).join('');
 renderPreview();
}
function toggle(id){const e=document.getElementById('d'+id);e.style.display=e.style.display==='none'?'block':'none'}
/* ---------- Import preview ---------- */
function fingerprint(o){return (o.store+'|'+o.date+'|'+Number(o.total).toFixed(2)).toLowerCase()}
function toPreview(list,source){
 list.forEach(o=>{o.source=source;o.dup=data.some(r=>fingerprint(r)===fingerprint(o))||previewItems.some(p=>fingerprint(p)===fingerprint(o));previewItems.push(o)});renderPreview();
}
function renderPreview(){
 const el=$('#preview');if(!el)return;
 el.innerHTML=previewItems.length?previewItems.map((o,i)=>`<label style="display:block"><input type="checkbox" data-pi="${i}" ${o.dup?'':'checked'} style="width:auto"> ${o.dup?'⚠ DUPLICATE · ':''}${o.store} · ${o.date} · <b>${money(o.total)}</b> <span style="opacity:.7">${o.source} · ${o.items?o.items.length+' items':''} ${o.note||''}</span></label>`).join(''):'<p class="note">Nothing staged yet — parse a PDF, an email, or connect Gmail.</p>';
}
$('#importBtn')&&($('#importBtn').onclick=()=>{let n=0;document.querySelectorAll('[data-pi]:checked').forEach(cb=>{const o=previewItems[Number(cb.dataset.pi)];const r={id:Date.now()+n,kind:o.total<0?'refund':'purchase',store:o.store,date:o.date,linked:'',items:o.items||[{name:o.note||o.source,amount:o.total-(o.tax||0),category:cat(o.note||o.store)}],tax:o.tax||0,discount:0,total:o.total};if(addReceipt(r))n++});previewItems=[];render();if(n)alert('Imported '+n+' transaction(s).')});
/* ---------- PDF import ---------- */
$('#pdfFile').addEventListener('change',async e=>{
 const f=e.target.files[0];if(!f)return;
 try{pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
 const buf=await f.arrayBuffer();const pdf=await pdfjsLib.getDocument({data:buf}).promise;let text='';
 for(let p=1;p<=pdf.numPages;p++){const page=await pdf.getPage(p);const tc=await page.getTextContent();let lastY=null;tc.items.forEach(it=>{if(lastY!==null&&Math.abs(it.transform[5]-lastY)>2)text+='\n';text+=it.str+' ';lastY=it.transform[5]});text+='\n'}
 const totalM=text.match(/(?:total|amount due|balance due)[^\d$-]*(-?\$?[\d,]+\.\d{2})/i);
 const store=(text.match(/^.*\S.*$/m)||['Bill / Invoice'])[0].slice(0,40);
 const p=parseLines(text,1);const total=totalM?parseFloat(totalM[1].replace(/[$,]/g,'')):p.total;
 toPreview([{store,date:new Date().toISOString().slice(0,10),items:p.items,tax:p.tax,total,note:f.name}],'PDF');alert('PDF parsed: '+p.items.length+' line items, total '+money(total)+'. Review in the preview, then Import.');
 }catch(err){alert('Could not extract text from that PDF (it may be a scanned image). Production uses OCR for scanned PDFs. Error: '+err.message)}
});
/* ---------- Email / alert parsing ---------- */
function parseEmailText(text,source){
 const out=[];const blocks=text.split(/\n\s*\n|(?=From:|Subject:)/).filter(b=>/\$?\d+\.\d{2}/.test(b));
 (blocks.length?blocks:[text]).forEach(b=>{
  const amtM=b.match(/(?:\$|USD\s?)(-?[\d,]+\.\d{2})/);if(!amtM)return;let amt=parseFloat(amtM[1].replace(/,/g,''));
  if(/refund|return|credit(?:ed)? back/i.test(b))amt=-Math.abs(amt);
  const dateM=b.match(/(20\d{2})[-/](\d{1,2})[-/](\d{1,2})|(\d{1,2})[-/](\d{1,2})[-/](20\d{2})/);
  const date=dateM?(dateM[1]?`${dateM[1]}-${dateM[2].padStart(2,'0')}-${dateM[3].padStart(2,'0')}`:`${dateM[6]}-${dateM[4].padStart(2,'0')}-${dateM[5].padStart(2,'0')}`):new Date().toISOString().slice(0,10);
  const merch=(b.match(/(?:at|from|merchant[:\s]|payee[:\s])\s*([A-Z][A-Za-z0-9 &.'-]{2,30})/i)||[])[1]||(b.match(/([A-Z][A-Za-z ]{2,25})(?:\s+alert| receipt| bill| invoice| payment)/i)||[])[1]||'Email import';
  const kind=/utility|electric|water|internet/i.test(b)?'Utility bill':/invoice/i.test(b)?'Invoice':/payment confirmation|payment received/i.test(b)?'Payment':'Card / email alert';
  out.push({store:merch.trim(),date,total:amt,tax:0,items:[{name:kind,amount:amt,category:cat(kind+' '+b)}],note:kind});
 });return out;
}
$('#mailParseBtn').onclick=()=>{const t=$('#mailText').value;if(!t.trim()){alert('Paste an email or alert first.');return}const list=parseEmailText(t,'Email');if(!list.length){alert('No amount found in that text.');return}toPreview(list,'Email')};
$('#mailFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;const t=await f.text();
 if(f.name.endsWith('.csv')){const rows=t.split('\n').slice(1).filter(Boolean).map(l=>{const c=l.split(',');return{store:c[1]||'CSV import',date:c[0]||new Date().toISOString().slice(0,10),total:parseFloat(c[2])||0,tax:0,items:[{name:c[3]||'CSV line',amount:parseFloat(c[2])||0,category:cat(c[3]||'')}],note:'CSV'}});toPreview(rows,'CSV')}
 else toPreview(parseEmailText(t,'Email file'),'Email file')});
/* ---------- Gmail client-side connect ---------- */
let gmailToken=null;
$('#gmailClientId').value=localStorage.getItem('ll_gmail_client')||'';
$('#gmailClientId').addEventListener('change',e=>localStorage.setItem('ll_gmail_client',e.target.value.trim()));
$('#gmailBtn').onclick=()=>{
 const cid=$('#gmailClientId').value.trim();if(!cid){alert('Paste your Google OAuth Client ID first — see the instructions in this panel. It is free and takes about 3 minutes in Google Cloud Console.');return}
 if(!window.google||!google.accounts){alert('Google sign-in library still loading — try again in a few seconds.');return}
 const client=google.accounts.oauth2.initTokenClient({client_id:cid,scope:'https://www.googleapis.com/auth/gmail.readonly',callback:async resp=>{
  if(resp.error){$('#gmailStatus').textContent='Gmail connect failed: '+resp.error;return}gmailToken=resp.access_token;$('#gmailStatus').textContent='Connected — searching Gmail…';
  try{const q=encodeURIComponent('(receipt OR invoice OR bill OR "payment confirmation" OR "transaction alert" OR "purchase alert" OR refund OR utility) newer_than:90d');
   const list=await (await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25&q=${q}`,{headers:{Authorization:'Bearer '+gmailToken}})).json();
   const msgs=list.messages||[];let parsed=[];
   for(const m of msgs.slice(0,25)){const d=await (await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=From`,{headers:{Authorization:'Bearer '+gmailToken}})).json();
    const hd=Object.fromEntries((d.payload?.headers||[]).map(h=>[h.name,h.value]));const text=(hd.From||'')+' '+(hd.Subject||'')+' '+(d.snippet||'');
    parsed=parsed.concat(parseEmailText(text,'Gmail').map(o=>({...o,store:o.store==='Email import'?(hd.From||'Gmail').replace(/<.*>/,'').trim().slice(0,30):o.store,note:(hd.Subject||'Gmail').slice(0,60)})))}
   $('#gmailStatus').textContent=`Gmail: found ${msgs.length} candidate messages, parsed ${parsed.length} transactions. Review below, duplicates are unchecked.`;
   toPreview(parsed,'Gmail');
  }catch(err){$('#gmailStatus').textContent='Gmail fetch failed: '+err.message}
 }});client.requestAccessToken();
};
/* ---------- misc ---------- */
$('#ask').addEventListener('input',e=>{const q=e.target.value.toLowerCase();if(!q){$('#askOut').textContent='Net totals — refunds already subtracted.';return}let sum=0,count=0;data.forEach(r=>{if(r.store.toLowerCase().includes(q)){sum+=r.total;count++}r.items.forEach(i=>{if(i.name.toLowerCase().includes(q)||i.category.toLowerCase().includes(q)){sum+=i.amount;count++}})});$('#askOut').textContent=count?`Net spent on “${e.target.value}”: ${money(sum)} across ${count} matches (refunds subtracted).`:'No matches yet.'});
$('#addBtn').onclick=parseForm;
$('#sampleBtn').onclick=()=>{data=[{id:1,kind:'purchase',store:'Costco',date:'2026-11-25',linked:'',tax:2.18,discount:-3,items:[{name:'Organic Milk 1gal',amount:6.49,category:'Dairy & Eggs'},{name:'Free Range Eggs 12ct',amount:5.99,category:'Dairy & Eggs'},{name:'Chicken Breast',amount:18.74,category:'Meat & Seafood'}],total:30.40},{id:2,kind:'refund',store:'Costco',date:'2026-11-28',linked:'1',tax:-0.54,discount:0,items:[{name:'Chicken Breast (returned)',amount:-18.74,category:'Meat & Seafood'}],total:-19.28}];save();render();alert('Samples loaded: a Costco purchase and its refund. Net Costco spend is now $11.12, not $30.40.')};
$('#date').value=new Date().toISOString().slice(0,10);render();
