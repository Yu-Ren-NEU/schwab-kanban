const ui = (english, chinese) => typeof translate === 'function' ? translate(english, chinese) : english;
const sum = (xs, f) => xs.reduce((a,x)=>a+f(x),0);
const days = (a,b) => (Date.parse(a)-Date.parse(b))/86400000;
function analyze(raw) {
  if (!Array.isArray(raw.transactions)||!Array.isArray(raw.holdings)||!Number.isFinite(Date.parse(raw.asOf))) throw Error(ui('JSON requires transactions, holdings, and asOf.','JSON 缺少 transactions、holdings 或 asOf'));
  const transactions=[...raw.transactions].sort((a,b)=>a.date.localeCompare(b.date));
  const holdings=raw.holdings, lots=new Map(), stats=new Map(), sales=[];
  function get(ticker){if(!stats.has(ticker)){stats.set(ticker,{buys:0,sells:0,spent:0,proceeds:0,realized:0,closedCost:0,income:0,adjustments:0,unmatched:0});lots.set(ticker,[])}return stats.get(ticker)}
  for(const t of [...transactions].sort((a,b)=>(a.tradeDate||a.date).localeCompare(b.tradeDate||b.date)||a.date.localeCompare(b.date)||(a.type==='buy'?0:1)-(b.type==='buy'?0:1))){
    const s=get(t.ticker),q=Math.abs(t.quantity),a=t.amount,k=t.type,date=t.tradeDate||t.date,L=lots.get(t.ticker);
    if(k==='buy'&&q){s.buys++;s.spent+=a;L.push([q,a/q,date]);}
    else if(k==='sell'&&q){s.sells++;s.proceeds-=a;let left=q,cost=0,held=0,matched=0;
      while(left>1e-8&&L.length){const l=L[0],n=Math.min(left,l[0]);cost+=n*l[1];matched+=n;held+=n*days(date,l[2]);left-=n;l[0]-=n;if(l[0]<1e-8)L.shift()}
      const pnl=-a*matched/q-cost;s.realized+=pnl;s.closedCost+=cost;s.unmatched+=left;sales.push({ticker:t.ticker,date,quantity:q,price:t.price,proceeds:-a,cost,pnl,roi:cost?pnl/cost:null,days:matched?held/matched:null,unmatched:left});
    }else if(k==='cash')s.income-=a;else if(k==='fee')s.adjustments+=a;
  }
  const hold=new Map(holdings.map(h=>[h.ticker,h]));for(const h of holdings)get(h.ticker);
  const cards=[...stats].filter(([k])=>k!=='CUR:USD').map(([k,s])=>{
    const h=hold.get(k)||{},L=lots.get(k),qty=sum(L,x=>x[0]),basis=sum(L,x=>x[0]*x[1]),current=h.value??0,brokerage=h.cost??null,unreal=brokerage!==null?current-brokerage:qty?null:0;
    const impliedRealized=Math.abs(qty-(h.quantity??0))<1e-8&&(!qty||brokerage!==null)?s.proceeds-s.spent+(brokerage||0):null;
    return {ticker:k,...s,impliedRealized,quantity:h.quantity??0,fifoQty:qty,fifoBasis:basis,brokerageBasis:brokerage,value:current,unrealized:unreal,net:(impliedRealized??s.realized)+s.income-s.adjustments+(unreal??0)};
  });
  const summary={deposits:-sum(transactions.filter(t=>t.type==='transfer'),t=>t.amount),value:sum(holdings,h=>h.value),cashRebuilt:-sum(transactions,t=>t.amount),cashReported:hold.get('CUR:USD')?.value??0,realized:sum(cards,c=>c.impliedRealized??c.realized),fifoRealized:sum([...stats.values()],s=>s.realized),income:sum([...stats.values()],s=>s.income),adjustments:sum([...stats.values()],s=>s.adjustments),unrealized:sum(cards,c=>c.unrealized??0)};
  return {...raw,transactions,holdings,cards,sales,summary};
}
const realizedNet = c => (c.impliedRealized ?? c.realized) + c.income - c.adjustments;
function dietz(D,active=false){
  const flows=D.transactions.filter(t=>active?!['SGOV','CUR:USD'].includes(t.ticker):t.type==='transfer').map(t=>[t.date,active?t.amount:-t.amount]);
  const period=days(D.asOf,D.transactions[0]?.date);
  const value=active?sum(D.holdings.filter(h=>!['SGOV','CUR:USD'].includes(h.ticker)),h=>h.value):D.summary.value;
  const weighted=period>0?sum(flows,([date,a])=>a*days(D.asOf,date)/period):null;
  const gain=value-sum(flows,x=>x[1]);
  const realized=active?sum(D.cards.filter(c=>c.ticker!=='SGOV'),realizedNet):D.summary.realized+D.summary.income-D.summary.adjustments;
  const r=weighted>0?realized/weighted:null;
  return {weighted,gain,realized,annual:r!==null&&r>-1&&period>0?(1+r)**(365/period)-1:null};
}
function renderOverview(D,{money,pct,cls,val,esc},valuation){
  const S=D.summary,$=id=>document.getElementById(id),a=dietz(D),b=dietz(D,true),net=S.value-S.deposits;
  const signed=n=>n==null?'—':(n>0?'+':'')+money(n);
  const metric=(name,num,sub='',color='',wide=false)=>'<div class="metric'+(wide?' metric-wide':'')+'"><small>'+name+'</small><strong class="'+color+'">'+num+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
  $('coverage').textContent=(D.transactions[0]?.date??'—')+' – '+D.asOf+ui(' · ',' · 共 ')+D.transactions.length+ui(' transactions',' 条历史记录');
  $('sourceNote').textContent=ui('Source: local Schwab JSON, ','来源：Schwab 离线 JSON，')+D.transactions.length+ui(' transactions (',' 条记录（')+D.transactions.filter(t=>['buy','sell'].includes(t.type)).length+ui(' trades, ',' 条买卖、')+D.transactions.filter(t=>t.type==='transfer').length+ui(' transfers). Snapshot date: ',' 条转账），持仓快照截至 ')+D.asOf+ui('.','。');
  $('metrics').innerHTML=[
    metric(ui('Account value','账户总市值'),money(S.value)),metric(ui('Net deposits','累计净入金'),money(S.deposits)),
    metric(ui('Net gain','累计净收益'),signed(net),ui('Simple return on net deposits: ','简单净入金收益率 ')+pct(S.deposits?net/S.deposits:null),cls(net),true),
    metric(ui('Realized annualized return · incl. reserves','已变现收益年化 · 含闲置'),pct(a.annual),ui('Realized net gain ','已变现净收益 ')+money(a.realized),a.annual==null?'':cls(a.annual)),
    metric(ui('Realized annualized return · excl. reserves','已变现收益年化 · 剔除闲置'),pct(b.annual),ui('Realized net gain ','已变现净收益 ')+money(b.realized)+ui(' · Excluding SGOV and cash',' · 不含 SGOV / 现金'),b.annual==null?'':cls(b.annual))
  ].join('');
  const rows=[[ui('Net contributed capital','累计入金本金'),S.deposits,'#969eae'],[ui('Weighted capital · incl. reserves','含闲置 · 时间加权本金'),a.weighted,'#628fc5'],[ui('Weighted capital · excl. reserves','剔除闲置 · 时间加权本金'),b.weighted,'#16a34a']];
  const max=Math.max(1,...rows.map(r=>r[1]??0));
  $('capital').innerHTML=ui('<section class="capital-panel" aria-label="Weighted capital comparison">','<section class="capital-panel" aria-label="加权本金对比">')+rows.map(([name,v,c])=>'<div class="capital-row"><div class="capital-label"><span>'+name+'</span><strong>'+money(v)+'</strong></div><div class="capital-track"><div class="capital-fill" style="width:'+Math.max(0,(v??0)/max*100)+'%;background:'+c+'"></div></div></div>').join('')+ui('</section><p class="capital-note">Modified Dietz weights cash flows by the days remaining in the period.</p>','</section><p class="capital-note">统一采用修正迪茨法（Modified Dietz），按入金及投资现金流在统计期内剩余天数加权。</p>');
  // Cash distributions are included in net P&L, never added a second time.
  const dividendByTicker=new Map();
  let dividends=0,interest=0,otherIncome=0;
  for(const t of D.transactions.filter(t=>t.type==='cash')){
    const amount=-t.amount;
    if(t.subtype==='dividend'){dividends+=amount;dividendByTicker.set(t.ticker,(dividendByTicker.get(t.ticker)||0)+amount);}
    else if(t.subtype==='interest')interest+=amount;
    else otherIncome+=amount;
  }
  const mismatch=D.cards.filter(c=>Math.abs(c.fifoQty-c.quantity)>1e-8);
  const components=[[ui('Estimated realized trading gain','已实现交易收益（推算）'),S.realized],[ui('Unrealized gain','未实现持仓收益'),S.unrealized],[ui('Total distributions','累计派息'),dividends],[ui('Cash interest','现金利息'),interest]];
  if(Math.abs(otherIncome)>0.005)components.push([ui('Other cash income','其他现金收入'),otherIncome]);
  components.push([ui('Withholding and other adjustments','扣税及其他调整'),-S.adjustments]);
  const residual=net-sum(components,r=>r[1]);
  if(Math.abs(residual)>0.005)components.push([ui('Unreconciled difference','未对账差额'),residual]);
  components.push([ui('Net gain','累计净收益'),net]);
  $('composition').innerHTML='<div class="panel">'+components.map(([name,v],i)=>'<div class="composition-row'+(i===components.length-1?' total':'')+'"><span>'+name+'</span><strong class="'+cls(v)+'">'+signed(v)+'</strong></div>').join('')+'</div>';
  if(mismatch.length||Math.abs(S.cashRebuilt-S.cashReported)>.01) {
    $('composition').insertAdjacentHTML('beforeend',ui('<p class="notice">Transaction and position snapshots differ','<p class="notice">流水与持仓快照存在对账差异')+(mismatch.length?'（'+esc(mismatch.map(c=>c.ticker).join(ui(', ','、')))+'）':'')+ui('. Cash difference: ','，现金差额 ')+money(S.cashRebuilt-S.cashReported)+ui('. Realized gains and annualized returns are provisional.</p>','。已实现收益及其年化为暂估。</p>'));
  }
  const dividendRows=[...dividendByTicker].sort((a,b)=>b[1]-a[1]);
  const dividendMax=Math.max(1,...dividendRows.map(r=>Math.abs(r[1])));
  const dividendLimit=Math.max(10,Math.ceil(dividendMax/10)*10);
  $('dividendSummary').innerHTML=ui('<div class="dividend-summary"><span>Total distributions (including SGOV, before adjustments)</span><strong>','<div class="dividend-summary"><span>累计派息（含 SGOV，调整前）</span><strong>')+money(dividends)+'</strong></div>';
  $('dividendRank').innerHTML=dividendRows.length?dividendRows.map(([ticker,v])=>'<div class="rank"><b>'+esc(ticker)+'</b><div class="dividend-track"><div class="dividend-fill" style="width:'+Math.abs(v)/dividendLimit*100+'%;'+(v<0?'background:#d35a5a':'')+'"></div></div>'+val(v)+'</div>').join(''):ui('<div class="muted">No distributions on record</div>','<div class="muted">暂无派息记录</div>');
  $('dividendAxis').innerHTML=dividendRows.length?[0,dividendLimit/2,dividendLimit].map(v=>'<span style="position:absolute;left:'+v/dividendLimit*100+'%;transform:translateX(-50%)">'+money(v)+'</span>').join(''):'';
  const realizedRank=D.cards.map(c=>({ticker:c.ticker,net:realizedNet(c)})).filter(c=>Math.abs(c.net)>.005).sort((a,b)=>b.net-a.net),neg=Math.min(0,...realizedRank.map(c=>c.net)),pos=Math.max(0,...realizedRank.map(c=>c.net)),step=Math.max(100,Math.ceil(Math.max(-neg,pos)/3/100)*100),lo=-Math.max(1,Math.ceil(-neg/step))*step,hi=Math.max(1,Math.ceil(pos/step))*step,span=hi-lo;
  $('rank').innerHTML=realizedRank.map(c=>'<div class="rank"><b>'+esc(c.ticker)+'</b><div class="bipolar" style="background:none;border-left:0"><span style="position:absolute;left:'+(-lo/span*100)+'%;height:100%;border-left:1px solid #444"></span><i style="left:'+((Math.min(0,c.net)-lo)/span*100)+'%;width:'+Math.abs(c.net)/span*100+'%"></i></div>'+val(c.net)+'</div>').join('');
  $('axis').style.position='relative';$('axis').style.height='20px';$('axis').innerHTML=[lo,0,hi].map(x=>'<span style="position:absolute;left:'+((x-lo)/span*100)+'%;transform:translateX(-50%)">'+money(x)+'</span>').join('');
  const positions=D.cards.filter(c=>c.quantity>0).sort((a,b)=>(b.unrealized??-Infinity)-(a.unrealized??-Infinity));
  $('openReturns').innerHTML=positions.map(c=>'<tr><td>'+esc(c.ticker)+'</td><td>'+c.quantity+'</td><td>'+money(c.value)+'</td><td>'+money(c.brokerageBasis)+'</td><td>'+(c.unrealized==null?'—':val(c.unrealized))+'</td><td>'+pct(c.brokerageBasis>0?c.unrealized/c.brokerageBasis:null)+'</td></tr>').join('');
  renderPortfolio(D,{money,pct,esc,metric});
  renderValuation(D,valuation,{money,pct,esc});
  const ranked=[...D.cards].sort((a,b)=>b.net-a.net);
  const active=D.sales.filter(s=>s.ticker!=='SGOV'),wins=active.filter(s=>s.pnl>0),top=ranked.slice(0,3),sg=D.cards.find(c=>c.ticker==='SGOV'),worst=ranked.at(-1);
  const notes=[[ui('Top contributors','主要盈利来源'),top.length?top.map(c=>c.ticker).join(ui(', ','、'))+ui(' Contribution ',' 累计贡献 ')+money(sum(top,c=>c.net))+ui('.','。'):ui('No transactions.','暂无交易数据。')],[ui('Largest drag','风险暴露'),worst?worst.ticker+ui(' Contribution ',' 累计贡献 ')+money(worst.net)+ui('，Unrealized gain/loss ','，当前浮盈亏 ')+money(worst.unrealized)+ui('.','。'):ui('No data.','暂无数据。')],[ui('Liquidity reserves','资金储备'),sg?ui('SGOV weight: ','SGOV 当前占 ')+pct(S.value?sg.value/S.value:null)+ui('，Contribution ','，累计贡献 ')+money(sg.net)+ui('.','。'):ui('No SGOV position.','未持有 SGOV。')],[ui('Win rate and holding period','胜率与纪律'),active.length?ui('Win rate excluding SGOV: ','非 SGOV 卖单胜率 ')+pct(wins.length/active.length)+ui(', average hold: ','，平均持有 ')+(sum(active,s=>s.days??0)/active.length).toFixed(0)+ui(' days (FIFO estimate).',' 天（FIFO 估算）。'):ui('No sales excluding SGOV.','暂无非 SGOV 卖单。')],[ui('Cost basis comparison','成本口径差异'),ui('Estimated realized gain using broker basis: ','券商成本推算已实现 ')+money(S.realized)+ui(', FIFO ','，FIFO ')+money(S.fifoRealized)+ui('.','。')]];
  $('insights').innerHTML=notes.map(([name,detail])=>'<div class="panel"><b>'+esc(name)+'</b><p>'+esc(detail)+'</p></div>').join('');
}
if(typeof module!=='undefined')module.exports={analyze,dietz};

const roles = {
  reserve: {get name(){return ui('Liquidity reserves','流动性储备')}, color:'#8d9baa'},
  core: {get name(){return ui('Core index','核心指数')}, color:'#709de5'},
  defensive: {get name(){return ui('Defensive equities','防御权益')}, color:'#47b99c'},
  growth: {get name(){return ui('Growth equities','成长权益')}, color:'#ba91f1'},
  satellite: {get name(){return ui('Satellite risk','高风险卫星仓')}, color:'#eaa85e'},
  unknown: {get name(){return ui('Unclassified','待分类')}, color:'#71717a'}
};
const roleTickers = {
  reserve:['CUR:USD','SGOV'],
  core:['VOO','SPY','IVV','VTI','VT'],
  defensive:['KO','PG','PEP','JNJ'],
  growth:['QQQM','QQQ','VUG','IWF'],
  satellite:['TQQQ','UPRO','SOXL']
};
const roleOf = ticker => Object.keys(roleTickers).find(k=>roleTickers[k].includes(ticker)) ?? 'unknown';
const isDiversifiedFund = ticker => roleOf(ticker)==='core'||['QQQM','QQQ','TQQQ'].includes(ticker);
const clamp = n => Math.max(0,Math.min(1,n));
function portfolioAllocation(holdings) {
  const positionMap=new Map();
  for(const h of holdings.filter(h=>h.value>0))positionMap.set(h.ticker,(positionMap.get(h.ticker)??0)+h.value);
  const positions=[...positionMap].map(([ticker,value])=>({ticker,value,role:roleOf(ticker)})).sort((a,b)=>b.value-a.value);
  const total=sum(positions,p=>p.value);
  const weights=Object.fromEntries(Object.keys(roles).map(k=>[k,total?sum(positions.filter(p=>p.role===k),p=>p.value)/total:0]));
  const issuers=new Map();
  for(const p of positions.filter(p=>p.role!=='reserve'&&!isDiversifiedFund(p.ticker))){
    const issuer=p.ticker==='GOOGL'?'GOOG':p.ticker;
    issuers.set(issuer,(issuers.get(issuer)??0)+p.value);
  }
  const largest=total?Math.max(0,...issuers.values())/total:0;
  const foundation=weights.reserve+weights.core;
  const parts=[40*(1-clamp((largest-.20)/.20)),30*clamp(foundation/.40),30*(1-clamp((weights.satellite-.05)/.15))];
  return {positions,total,weights,largest,foundation,parts,score:total?sum(parts,x=>x):null};
}
function renderPortfolio(D,{money,pct,esc,metric}){
  const $=id=>document.getElementById(id),p=portfolioAllocation(D.holdings);
  const palette=['#709de5','#47b99c','#ba91f1','#eaa85e','#e3768c','#6fcbd4','#9297ed','#c3b670','#a67852','#e491c5','#a2c067','#8299a0','#f78966','#aab5d0'];
  function pie(id,rows){
    if(!rows.length){$(id).textContent=ui('No positions','暂无持仓');return;}
    let offset=0;
    const stops=rows.map(({value,color},i)=>{const start=offset;offset=i===rows.length-1?100:offset+value/p.total*100;return color+' '+start+'% '+offset+'%'});
    $(id).innerHTML='<div class="allocation-pie" aria-hidden="true" style="background:conic-gradient('+stops.join(',')+')"></div><ul class="allocation-legend">'+rows.map(({label,value,color})=>'<li><i aria-hidden="true" style="background:'+color+'"></i><span>'+esc(label)+'</span><span>'+pct(value/p.total)+' <small>· '+money(value)+'</small></span></li>').join('')+'</ul>';
  }
  const roleRows=Object.entries(roles).filter(([key])=>p.weights[key]>0).map(([key,r])=>({label:r.name,value:p.weights[key]*p.total,color:r.color}));
  pie('rolePie',roleRows);
  pie('tickerPie',p.positions.map((x,i)=>({label:x.ticker==='CUR:USD'?ui('USD cash','现金 USD'):x.ticker,value:x.value,color:palette[i%palette.length]})));
  $('allocationRules').innerHTML=ui('Allocation score: ','配置评分 ')+(p.score==null?'—':Math.round(p.score))+ui(' / 100. Largest issuer: ',' / 100。单一发行人占比 ')+pct(p.largest)+' · '+p.parts[0].toFixed(1)+ui('/40 (full at 20% or less, zero at 40%). Core index and reserves: ','/40（20%以内满分，40%降到零）；核心指数＋储备 ')+pct(p.foundation)+' · '+p.parts[1].toFixed(1)+ui('/30 (full at 40%). Satellite risk: ','/30（40%满分）；高风险卫星仓 ')+pct(p.weights.satellite)+' · '+p.parts[2].toFixed(1)+ui('/30 (full at 5% or less, zero at 20%). Thresholds are dashboard defaults.','/30（5%满分，20%降到零）。除单一发行人 20% 使用示例仓位上限，其余阈值是看板默认值。');
  $('portfolioScores').innerHTML=metric(ui('Portfolio allocation score','持仓合理性 · 配置分'),p.score==null||p.weights.unknown>0?'—':Math.round(p.score)+' / 100',p.weights.unknown?ui('Some positions are unclassified','存在待分类持仓'):ui('Direct concentration, core and reserves, and satellite risk','直接集中度、核心与储备、卫星仓'));
}
if(typeof module!=='undefined')module.exports.portfolioAllocation=portfolioAllocation;

async function loadValuation() {
  try {
    const response=await fetch('./valuation-data.json',{cache:'no-store'});
    if(response.status===404)return {data:null};
    if(!response.ok)return {error:ui('Valuation file unavailable (HTTP ','估值文件读取失败（HTTP ')+response.status+'）。'};
    const data=await response.json();
    if(!data||!data.tickers||typeof data.tickers!=='object'||Array.isArray(data.tickers)){
      return {error:ui('The valuation file requires a tickers object.','估值文件需要包含 tickers 对象。')};
    }
    return {data};
  } catch {
    return {error:ui('Could not read valuation-data.json. Check its format.','无法读取 valuation-data.json，请检查文件格式。')};
  }
}

const valuationScenarios=()=>[ui('Current multiple','当前估值延续'),ui('Historical median','历史中位'),ui('Historical P90','历史偏高 P90'),ui('Historical peak','历史峰值')];
const positiveNumber = n => typeof n==='number' && Number.isFinite(n) && n>0;
const dateOnly = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s));

function valuationCases(holding, input, snapshotDate) {
  if(!input||!positiveNumber(holding.price)||!positiveNumber(input.forwardEps)||
     !dateOnly(input.asOf)||!dateOnly(snapshotDate)||input.asOf>snapshotDate)return null;
  const history=new Map();
  for(const item of Array.isArray(input.history)?input.history:[]){
    if(item&&dateOnly(item.date)&&item.date<=input.asOf&&positiveNumber(item.forwardPe)){
      history.set(item.date,item.forwardPe);
    }
  }
  const rows=[...history].sort((a,b)=>a[1]-b[1]);
  function percentile(q){
    if(rows.length<12)return null;
    const index=(rows.length-1)*q,low=Math.floor(index),high=Math.ceil(index);
    return rows[low][1]+(rows[high][1]-rows[low][1])*(index-low);
  }
  const peak=rows.length>=12?rows.at(-1):null;
  const currentPe=holding.price/input.forwardEps;
  const horizonEps=positiveNumber(input.horizonForwardEps)?input.horizonForwardEps:null;
  const eps=horizonEps??input.forwardEps;
  const unitCost=positiveNumber(holding.cost)&&positiveNumber(holding.quantity)?holding.cost/holding.quantity:null;
  return {
    asOf:input.asOf,source:input.source,peakDate:peak?.[0],sampleCount:rows.length,
    horizon: horizonEps===null?ui('Spot revaluation','即期重估'):ui('12-month scenario','12 个月情景'),
    cases:[currentPe,percentile(.5),percentile(.9),peak?.[1]??null].map(pe=>{
      if(pe===null)return null;
      const target=eps*pe;
      return {pe,target,upside:target/holding.price-1,fromCost:unitCost===null?null:target/unitCost-1};
    })
  };
}

function renderValuation(D, valuation, {money,pct,esc}) {
  const target=document.getElementById('valuation');
  const positions=D.holdings.filter(h=>h.quantity>0&&h.value>0);
  const total=sum(positions,h=>h.value);
  const equities=positions.filter(h=>roleOf(h.ticker)!=='reserve');
  const rows=equities.map(h=>({holding:h,model:valuationCases(h,valuation?.data?.tickers[h.ticker],h.asOf??D.asOf)}));
  const summaries=[ui('Spot revaluation','即期重估'),ui('12-month scenario','12 个月情景')].map(horizon=>{
    const covered=rows.filter(r=>r.model?.horizon===horizon&&r.model.cases[1]);
    const coveredValue=sum(covered,r=>r.holding.value);
    if(!coveredValue)return '';
    const weightedUpside=sum(covered,r=>r.holding.value*r.model.cases[1].upside)/coveredValue;
    return '<p><strong>'+horizon+ui(' · Historical median: ',' · 历史中位：')+pct(weightedUpside)+ui('</strong> · Account value covered: ','</strong> · 覆盖账户市值 ')+pct(total?coveredValue/total:null)+'</p>';
  }).join('');
  const available=rows.some(r=>r.model?.cases[1]);
  const notice=valuation?.error??(!valuation?.data?ui('No valuation-data.json loaded. Use comparable historical forward P/E and EPS snapshots.','尚未载入 valuation-data.json。请使用同口径的历史远期 P/E 和 EPS 快照。'):!available?ui('No tickers meet the historical sample requirements.','没有满足历史样本要求的标的。'):'');
  const table=rows.map(({holding:h,model:m})=>{
    const cost=positiveNumber(h.cost)?h.cost/h.quantity:null;
    const details=m?'<small>'+esc(m.horizon)+' · '+esc(m.asOf)+' · '+m.sampleCount+ui(' observations',' 点')+(m.source?' · '+esc(m.source):'')+'</small>':'';
    const cells=valuationScenarios().map((_,i)=>{
      const c=m?.cases[i];
      if(!c)return '<td>—</td>';
      return '<td>'+money(c.target)+' <small>· '+c.pe.toFixed(1)+ui('×</small><br><small>Vs. price ','×</small><br><small>距现价 ')+pct(c.upside)+ui(' · Vs. cost ',' · 距成本 ')+pct(c.fromCost)+(i===3&&m.peakDate?' · '+esc(m.peakDate):'')+'</small></td>';
    }).join('');
    return '<tr><td>'+esc(h.ticker)+'<br>'+(details||ui('<small>Uncovered</small>','<small>未覆盖</small>'))+'</td><td>'+money(h.price)+'</td><td>'+money(cost)+'</td>'+cells+'</tr>';
  }).join('');
  target.innerHTML=(notice?'<p role="status" class="notice">'+esc(notice)+'</p>':'')+summaries+
    ui('<div class="tablewrap"><table><thead><tr><th>Ticker</th><th>Price</th><th>Cost per share</th>','<div class="tablewrap"><table><thead><tr><th>标的</th><th>现价</th><th>每股成本</th>')+valuationScenarios().map(label=>'<th>'+label+'</th>').join('')+'</tr></thead><tbody>'+table+'</tbody></table></div>'+
    ui('<p class="notice">Scenario price equals forward P/E times the corresponding EPS. Historical cases require positive observations on at least 12 dates. Each horizon uses market-value weights among covered positions. Coverage is a share of the full account. Price scenarios exclude distributions, fees, and taxes.</p>','<p class="notice">目标价 = 情景远期 P/E × 对应 EPS。历史档需至少 12 个不同日期的正远期 P/E 观测。两种期限各自按覆盖标的市值加权，覆盖率分母为全账户市值。价格情景未计派息、费用和税款。</p>');
}
if(typeof module!=='undefined')module.exports.valuationCases=valuationCases;
