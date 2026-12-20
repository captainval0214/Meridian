const icons={
  overview:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="14" y="3" width="7" height="8" rx="2"/><rect x="3" y="14" width="8" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  box:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 5v9l9 5 9-5V8m-9 5v9"/>',
  trend:'<path d="m3 17 6-6 4 3 8-10m-6 0h6v6"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1"/>',
  book:'<path d="M4 4h13a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h13"/>',
  dollar:'<circle cx="12" cy="12" r="9"/><path d="M15 8h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v12"/>',
  receipt:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 5h6m-6 4h6"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>'
};
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const num=n=>new Intl.NumberFormat('en-US').format(n);
const date=s=>new Date(s+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
const nav=[['/','Overview','overview'],['/regions','Regions','globe'],['/categories','Categories','box'],
  ['/forecast','Forecast','trend'],['/orders','Orders','list'],['/methodology','Methodology','book']];
const route=nav.some(x=>x[0]===location.pathname)?location.pathname:'/';
const filters={days:90,region:'All',category:'All'};
let options, data, orderPage=1, orderData, requestId=0;
const query=()=>new URLSearchParams(filters).toString();
async function fetchJSON(url){const r=await fetch(url);if(!r.ok)throw Error('Unable to load analytics.');return r.json()}
function notice(message){const el=document.querySelector('#notice');el.textContent=message;el.classList.add('show');clearTimeout(notice.timer);notice.timer=setTimeout(()=>el.classList.remove('show'),3000)}
function shell(){
  const links=nav.map(([path,label,symbol])=>'<a class="nav-item '+(path===route?'active':'')+'" href="'+path+'" '+(path===route?'aria-current="page"':'')+'>'+icon(symbol)+label+'</a>').join('');
  document.querySelector('#app').innerHTML='<div class="layout"><aside><a class="brand" href="/"><span class="mark">M</span><span><b>Meridian</b><small>Analytics studio</small></span></a>'+
    '<div class="side-label">Workspace</div><nav>'+links+'</nav><div class="side-foot"><span class="pulse"></span> Synthetic dataset</div></aside>'+
    '<main><header><div class="breadcrumb">Workspace <span>/</span> <b>'+nav.find(x=>x[0]===route)[1]+'</b></div>'+
    '<a class="export" id="export" href="/api/export">'+icon('download')+' Export CSV</a></header>'+
    '<nav class="mobile-nav">'+links+'</nav><div class="content" id="content"></div></main></div>';
}
function filtersUI(){
  const select=(key,label,values)=>'<label>'+label+'<select data-filter="'+key+'">'+values.map(v=>'<option value="'+esc(v)+'" '+(String(filters[key])===String(v)?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
  return '<div class="filters">'+select('days','Period',[30,90,180])+select('region','Region',['All',...options.regions])+
    select('category','Category',['All',...options.categories])+'<button id="clear">Reset filters</button></div>';
}
function heading(kicker,title,desc){return '<div class="heading"><p class="eyebrow"><i></i>'+kicker+'</p><h1>'+title+'</h1><p>'+desc+'</p></div>'}
function stat(label,value,note,symbol,tone){return '<article class="stat '+tone+'"><span class="stat-icon">'+icon(symbol)+'</span><div><small>'+label+'</small><strong>'+value+'</strong><em>'+note+'</em></div></article>'}
function stats(){
  const t=data.totals, p=data.previous;
  const change=p&&p.revenue?((t.revenue-p.revenue)/p.revenue*100):null;
  return '<div class="stats">'+stat('Revenue',money(t.revenue),change===null?'Selected period':(change>=0?'+':'')+change.toFixed(1)+'% vs prior period','dollar','violet')+
    stat('Orders',num(t.orders),'Recorded transactions','receipt','blue')+
    stat('Units sold',num(t.units),'Across selected orders','layers','mint')+
    stat('Average order',money(t.average),'Revenue per order','trend','amber')+'</div>';
}
function chart(rows){
  if(!rows.length)return '<p class="empty">No observations for these filters.</p>';
  const W=720,H=245,L=60,R=15,T=15,B=35,h=H-T-B,w=W-L-R,max=Math.max(1,...rows.map(r=>r.revenue))*1.12;
  const pts=rows.map((r,i)=>[L+i*w/Math.max(1,rows.length-1),T+h-r.revenue/max*h]);
  const line=pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join(' ');
  const area=line+' L'+pts.at(-1)[0]+' '+(T+h)+' L'+L+' '+(T+h)+' Z';
  const grid=Array.from({length:5},(_,i)=>{const y=T+i*h/4;return '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" class="grid"/><text x="'+(L-8)+'" y="'+(y+4)+'" text-anchor="end">'+money(max*(1-i/4))+'</text>'}).join('');
  const tickIndices=new Set(Array.from({length:Math.min(6,rows.length)},(_,i)=>Math.round(i*(rows.length-1)/Math.max(1,Math.min(6,rows.length)-1))));
  const labels=rows.map((r,i)=>tickIndices.has(i)?'<text x="'+pts[i][0]+'" y="'+(H-7)+'" text-anchor="'+(i===0?'start':i===rows.length-1?'end':'middle')+'">'+date(r.day)+'</text>':'').join('');
  return '<div class="chart-wrap"><svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Daily revenue trend"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#39dfce" stop-opacity=".42"/><stop offset="1" stop-color="#39dfce" stop-opacity=".01"/></linearGradient></defs>'+
    grid+'<path d="'+area+'" fill="url(#area)"/><path class="trend-line" pathLength="1" d="'+line+'"/>'+labels+
    '<line class="guide" x1="0" x2="0" y1="'+T+'" y2="'+(T+h)+'"/><circle class="marker" r="4"/></svg><div class="chart-tip"></div></div>';
}
function panel(title,kicker,body,extra=''){return '<section class="panel"><div class="panel-head"><div><p class="eyebrow">'+kicker+'</p><h2>'+title+'</h2></div>'+extra+'</div>'+body+'</section>'}
function ranking(rows,kind){
  const max=Math.max(1,...rows.map(r=>r.revenue)),total=rows.reduce((a,r)=>a+r.revenue,0);
  return rows.length?'<div class="ranking">'+rows.map((r,i)=>'<div class="rank"><div><span class="rank-num">0'+(i+1)+'</span><b>'+esc(r.name)+'</b><strong>'+money(r.revenue)+'</strong></div>'+
    '<div class="track"><i style="width:'+r.revenue/max*100+'%;--tone:'+['#39dfce','#67c7ff','#70e5a7','#f1b775'][i%4]+'"></i></div>'+
    '<small>'+((r.revenue/total)*100).toFixed(1)+'% of revenue · '+num(r.orders)+' orders</small></div>').join('')+'</div>':'<p class="empty">No '+kind+' data.</p>';
}
function table(items){
  return '<div class="table-scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Region</th><th>Category</th><th>Units</th><th>Revenue</th></tr></thead><tbody>'+
    items.map(r=>'<tr><td>#'+r.id+'</td><td>'+date(r.day)+'</td><td>'+esc(r.region)+'</td><td><span class="tag">'+esc(r.category)+'</span></td><td>'+r.units+'</td><td>'+money(r.revenue)+'</td></tr>').join('')+'</tbody></table></div>';
}
function render(){
  const content=document.querySelector('#content');
  const titles={'/':['Sales intelligence','Revenue overview','Track sales performance across regions and product categories.'],
    '/regions':['Geographic analysis','Regional performance','Compare revenue contribution across markets.'],
    '/categories':['Product analysis','Category performance','Explore the product mix and order distribution.'],
    '/forecast':['Planning','Revenue forecast','A transparent moving-average baseline for the next 14 days.'],
    '/orders':['Source records','Order explorer','Inspect the orders behind the dashboard.'],
    '/methodology':['Documentation','Analysis methodology','Understand the dataset, calculations and limitations.']};
  let html=heading(...titles[route]);
  if(route==='/methodology'){
    html+=panel('Dataset and calculations','Method notes','<div class="prose"><p>The bundled dataset contains synthetic sales orders from '+esc(options.start)+' to '+esc(options.end)+'. Each row represents one order.</p><p>Revenue is summed in integer cents. Average order value is revenue divided by order count. Regional and category shares use the selected revenue total.</p><p>Period comparisons use the preceding equal-length window when the dataset covers it. Forecasts use a trailing 28-day average. The reported MAE is a rolling holdout error over the last 14 days where sufficient history exists.</p><p>Forecasts are illustrative and do not account for seasonality or external factors.</p></div>');
  }else{
    html+=filtersUI()+stats();
    if(route==='/'){
      html+='<div class="grid">'+panel('Revenue trend','Daily performance',chart(data.trend),'<span class="chip">USD</span>')+
        panel('Category mix','Revenue share',ranking(data.categories,'category'))+'</div>'+
        panel('Regional contribution','Markets',ranking(data.regions,'region'),'<a class="sub-link" href="/regions">Explore regions →</a>');
    }else if(route==='/regions'||route==='/categories'){
      const isRegion=route==='/regions';
      html+=panel(isRegion?'Revenue by region':'Revenue by category','Comparison',ranking(isRegion?data.regions:data.categories,'selection'));
      html+=panel('Daily revenue','Selected filters',chart(data.trend));
    }else if(route==='/forecast'){
      html+=panel('14-day baseline','Moving average',chart(data.forecast),'<span class="chip">Projection</span>')+
        panel('Model evaluation','Rolling holdout','<div class="prose"><p>Window: '+data.window+' days. Mean absolute error: '+(data.forecast_mae===null?'Insufficient history':money(data.forecast_mae))+'.</p><p>The baseline averages the most recent daily revenue, including days with zero sales. It assumes a flat future level.</p></div>');
    }else if(route==='/orders'){
      html+=panel('Order records','Transaction detail',table(orderData.items)+'<div class="pagination"><button id="prev" '+(orderPage===1?'disabled':'')+'>Previous</button><span>Page '+orderPage+' · '+num(orderData.count)+' orders</span><button id="next" '+(orderPage*25>=orderData.count?'disabled':'')+'>Next</button></div>');
    }
  }
  content.innerHTML=html;
  document.querySelector('#export').href='/api/export?'+query();
  document.querySelectorAll('[data-filter]').forEach(el=>el.onchange=()=>{filters[el.dataset.filter]=el.dataset.filter==='days'?Number(el.value):el.value;orderPage=1;load()});
  const clear=document.querySelector('#clear');if(clear)clear.onclick=()=>{Object.assign(filters,{days:90,region:'All',category:'All'});orderPage=1;load()};
  if(route==='/orders'){document.querySelector('#prev').onclick=()=>{orderPage--;load()};document.querySelector('#next').onclick=()=>{orderPage++;load()}}
  bindChart(route==='/forecast'?data.forecast:data.trend);
}
function bindChart(rows){
  const svg=document.querySelector('.chart');if(!svg||!rows.length)return;
  const tip=document.querySelector('.chart-tip'),guide=svg.querySelector('.guide'),dot=svg.querySelector('.marker');
  svg.onpointermove=e=>{
    const rect=svg.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width*720;
    const i=Math.max(0,Math.min(rows.length-1,Math.round((x-60)/645*(rows.length-1))));
    const px=60+i*645/Math.max(1,rows.length-1);
    guide.setAttribute('x1',px);guide.setAttribute('x2',px);dot.setAttribute('cx',px);
    const max=Math.max(1,...rows.map(r=>r.revenue))*1.12;dot.setAttribute('cy',15+195-rows[i].revenue/max*195);
    svg.classList.add('hovering');tip.textContent=date(rows[i].day)+' · '+money(rows[i].revenue);tip.style.left=Math.min(75,Math.max(3,px/720*100))+'%';tip.classList.add('visible');
  };
  svg.onpointerleave=()=>{svg.classList.remove('hovering');tip.classList.remove('visible')};
}
async function load(){
  const id=++requestId;
  try{
    const result=await fetchJSON('/api/analysis?'+query());
    const orders=route==='/orders'?await fetchJSON('/api/orders?'+query()+'&page='+orderPage):null;
    if(id!==requestId)return;
    data=result;orderData=orders;render();
  }catch(e){notice(e.message)}
}
shell();
try{options=await fetchJSON('/api/options');await load()}catch(e){notice(e.message)}
