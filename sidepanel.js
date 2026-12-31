'use strict';
const starterArt=window.DZV;
const emptyCatalog={DISTRICTS:[],ITEMS:[],BUSINESSES:[],JOBS:[],MISSIONS:[],NPCS:[],PROPERTIES:[]};
let { DISTRICTS, ITEMS, BUSINESSES, JOBS, MISSIONS, NPCS, PROPERTIES = [] } = starterArt;
let catalogAt=0,catalogReady=false,catalogStale=false,catalogSignature='',portfolioCap=6;
function useCatalog(c){
  ({DISTRICTS,ITEMS,BUSINESSES,JOBS,MISSIONS,NPCS,PROPERTIES}=c);
  window.DZV=c;
}
function resetCatalog(connected){
  catalogAt=0;catalogReady=false;catalogStale=false;catalogSignature='';portfolioCap=6;
  useCatalog(connected?emptyCatalog:starterArt);
}
const catalogArrays=Object.keys(emptyCatalog);
function catalogNotice(){return catalogReady?(catalogStale?'Catalogue last synced; refresh pending.':''):seat?'Live catalogue unavailable. Try server commands or reconnect.':'Offline artwork preview.';}
const A = window.DZVArt;
const $ = id => document.getElementById(id);
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(x => x != null)); return n; };
const ctx = window.__SUI_CTX;
let district = null, locationState = null, stock = null, missions = [], nearbyGigs = [], boardLoaded = false, present = null;
let tabId = null, seat = null, seatKey = '', looked = '', shown = 0, events = [], cursor = 0;
let activeTab = 'Streets', refreshing = false, rerun = false;
const inflight=new Set();
let playerSummary=null,lastReply=null,portfolio=null,commandDirectory=[],travelOpen=false,peopleFilter='all';
let activityHistory=[],replyTimer=null,serverInputValue=null;
const display=s=>window.DZVCommandText.display(s,configuredPrefix);
const dollar = n => '$' + Number(n).toLocaleString('en-US');
const item = key => ITEMS.find(x => x.key === key);
const districtCode=key=>DISTRICTS.find(x=>x.slug===key)?.shortcut??key;
const districtName = key => DISTRICTS.find(x => x.slug === key)?.name ?? key;
const icon = name => ctx.icon(name);
const act = (label, cmd) => { const b = el('button', '', label); b.type = 'button'; b.dataset.cmd = cmd; b.dataset.label=label; b.disabled = !seat; return b; };
const row = (...buttons) => el('div', 'acts', ...buttons);
const section = (title, ...cards) => [el('h2','',title), el('div','grid',...cards)];
const text = s => el('p','',s);
// Stable keys survive panel polling, tab changes and server inventory updates.
const accordionState=new Map();
const headingText=node=>node.textContent??node.text??'';
function accordion(key,title,kids,defaultOpen=false,header=null){
  const summary=el('summary','section-summary',header??el('span','',title));
  const details=el('details','section-accordion',summary,el('div','accordion-content',...kids));
  details.dataset.section=key;
  details.open=accordionState.get(key)??defaultOpen;
  details.ontoggle=()=>{if(details.isConnected!==false)accordionState.set(key,details.open);};
  return details;
}
function accordionize(nodes,scope){
  const sections=[];let current=null,count=0;
  const flush=()=>{if(current){sections.push(accordion(scope+':'+current.key,current.title,current.kids,count++===0,current.header));current=null;}};
  for(const node of nodes){
    if(!node)continue;
    const tag=String(node.tagName??node.tag??'').toLowerCase();
    const banner=node.className==='store-banner';
    if(tag==='h2'||banner){
      flush();
      const title=banner?node.dataset.storeTitle:headingText(node);
      const key=banner?'shop:'+node.dataset.storeKey:title.replace(/ · \d+$/,'');
      current={key,title,kids:[],header:banner?node:null};
    }else if(current)current.kids.push(node);
    else sections.push(node);
  }
  flush();return sections;
}
const image = (r, fallback) => A.image(r, 'game-art', fallback);
function card({ gem, level = 1, art, title, note, fallback = 'bag', actions = [] }) {
  const tier = level >= 10 ? 'legend' : level >= 6 ? 'epic' : level >= 3 ? 'rare' : 'common';
  const c = el('article', 'card ' + tier,
    gem != null ? el('span','gem',String(gem)) : null,
    el('div','seal',image(art,icon(fallback))),
    el('div','card-content',el('b','',title),el('small','',note),actions.length ? row(...actions) : null));
  c.dataset.kind = art?.kind ?? '';
  return c;
}
const local = (title, cards) => cards.length ? section(title,...cards) : [el('h2','',title), text('Nothing listed for this district.')];
const peopleHere = () => present??[];
let roomAvatars = {};
const avatarSources=new Map();
function playerAvatar(n){
  const username=String(n.username??(n.self?seat?.username:'')??'').trim().toLowerCase();
  const current=Object.hasOwn(roomAvatars,username)?roomAvatars[username]:null;
  const fallback=icon('user');
  if(!/^[a-z0-9_.-]{1,64}$/.test(username)||['guest','.','..'].includes(username))return fallback;
  if(current?.avatar===false||current?.avatar===0||current?.avatar==='0')return fallback;
  // Use the account's cached large avatar (used in native profiles), not an
  // enlarged room thumbnail. Keep the current cache-busting query if supplied.
  const base='https://stumblechat.com/profile/'+encodeURIComponent(username)+'/cached/';
  let small=base+'small_avatar.webp',large=base+'large_avatar.webp';
  if(typeof current?.avatar==='string'&&current.avatar!=='1'){
    try{const url=new URL(current.avatar,'https://stumblechat.com');
      if(url.origin==='https://stumblechat.com'&&!url.username&&!url.password&&[new URL(small).pathname,new URL(large).pathname].includes(url.pathname)){
        small+=url.search;large+=url.search;
      }
    }catch{}
  }
  const img=el('img','game-art player-avatar');img.alt=n.name||username;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';const cacheKey=username+'|'+large;
  const cached=avatarSources.get(cacheKey);
  if(cached?.until>Date.now()&&!cached.src)return fallback;
  img.src=cached?.until>Date.now()?cached.src:large;
  const avatarSeat=seatKey;
  const remember=value=>{if(avatarSeat!==seatKey)return;avatarSources.set(cacheKey,{src:value,until:Date.now()+(value?600000:60000)});while(avatarSources.size>32)avatarSources.delete(avatarSources.keys().next().value);};
  const fail=()=>{remember(null);img.replaceWith(fallback);};
  img.onerror=async()=>{
    img.onerror=null;const activeKey=seatKey;
    if(img.src.startsWith('data:')||img.src===small){fail();return;}
    try{
      const result=await chrome.runtime.sendMessage({op:'profile-avatar',payload:{tabId,username,size:'large'}});
      if(activeKey!==seatKey)return;
      if(typeof result?.data==='string'&&result.data.startsWith('data:image/')){
        remember(result.data);img.onerror=fail;img.src=result.data;return;
      }
    }catch{}
    if(activeKey===seatKey){img.onerror=fail;img.onload=()=>remember(small);img.src=small;}
  };return img;
}
function reputationLabel(value){
  if(value==null||!Number.isFinite(Number(value)))return '—';
  const n=Number(value);
  return n<0?'Disreputable':n<5?'Unknown':n<20?'Recognized':n<50?'Respected':n<100?'Influential':'Renowned';
}

const whereAreYou = () => [el('h2','','Find your district'),text('Your location updates once the game server confirms it.'),row(act('Look around','look'),act('Map','map'))];
const businessCard = b => card({ art:A.ref('business',b.key),title:b.name,note:districtName(b.district),fallback:'city',actions:b.key==='dealership'?[jump('Garage','Home'),act('Travel','go '+b.district)]:b.key==='gym'?[act('Train','gym'),act('Travel','go '+b.district)]:b.key==='street-market'?[jump('Browse','Market'),act('Travel','go downtown')]:b.key==='gilded'||b.key==='pawn'?[jump('Shop','Market'),act('Raid business','heist business '+b.key)]:b.key==='bank'?[act('Plan bank job','heist plan')]:[act('Raid business','heist business '+b.key)] });
function storeHeading(name, key, live) {
  const art = A.ref('business',key) ?? A.find('business',name);
  const banner=el('div','store-banner',image(art,icon('bag')),el('div','',el('h2','',name),el('small','',live?'Server inventory':'Catalogue preview')));
  banner.dataset.storeTitle=name;banner.dataset.storeKey=key??name;return banner;
}
function goodsCard(g, live) {
  const i = item(g.key), meta = i?.meta ?? {};
  const detail = ['#'+(i?.shortcut??g.key)+' · '+configuredPrefix+(meta.vehicle?'car buy ':'buy ')+(i?.shortcut??g.key),meta.attack ? 'Attack +' + meta.attack : meta.defence ? 'Defence +' + meta.defence : meta.energyDrink ? 'Temporary health boost' : meta.heal ? 'Heals ' + meta.heal : meta.heatDrop ? 'Heat −' + meta.heatDrop : meta.illegal ? 'Contraband' : meta.valuable ? 'Luxury valuable' : meta.vehicle?'Garage vehicle':meta.slot ? meta.slot : 'Goods', meta.rarity, meta.kit==='blockguard'?'Full kit: +2 defence':meta.kit==='shiftline'?'Full kit: +5% work pay':null, live ? g.stock + ' in stock' : 'Check server stock'].filter(Boolean).join(' · ');
  const actions = [act('Buy',(meta.vehicle?'car buy ':'buy ')+g.key)];
  if(meta.growSeed)actions.push(act('Plant seed','plant 1'));
  if (live && g.stock <= 0) { actions[0].dataset.stockEmpty = 'true'; actions[0].disabled=true; }
  if (meta.slot) actions.push(act('Equip','equip '+g.key)); else if (meta.substance || meta.heal || meta.energyDrink) actions.push(act('Use','use '+g.key));
  return card({ gem:dollar(g.price),level:meta.level ?? (g.price >= 150 ? 3 : 1),art:A.ref('item',g.key),title:g.name,note:detail,actions });
}
function market() {
  if (!district) return whereAreYou();
  let groups = new Map();
  if (stock?.district === district) {
    for (const g of stock.goods) {
      const k = g.shopKey || g.shop;
      if (!groups.has(k)) groups.set(k,{ name:g.shop,key:g.shopKey,goods:[] });
      groups.get(k).goods.push(g);
    }
  } else for (const b of BUSINESSES.filter(x=>x.district===district && x.sells.length)) {
    groups.set(b.key,{ name:b.name,key:b.key,goods:b.sells.map(item).filter(Boolean) });
  }
  const live = stock?.district === district;
  const board=playerSummary?.market,bag=playerSummary?.availability?.inventory??[];
  const listings=board?.listings??[];
  const grouped=new Map();
  for(const l of listings.filter(x=>!x.mine)){const g=grouped.get(l.key)??{...l,qty:0,sellers:0};g.sellers++;g.price=Math.min(g.price,l.price);g.qty+=l.quantity??1;grouped.set(l.key,g);}
  const quickCards=[...grouped.values()].filter(g=>g.qty>1).map(g=>card({gem:dollar(g.price),art:A.ref('item',g.key),title:g.name+' ×'+g.qty,note:'From '+dollar(g.price)+' · '+g.sellers+' seller'+(g.sellers===1?'':'s'),actions:[board.here?act('Quick buy','market take '+g.key+' '+g.price):act('Go Downtown','go downtown')]}));
  const marketCards=listings.map(i=>card({gem:dollar(i.price),art:A.ref('item',i.key),title:'#'+i.code+' '+i.name+' ×'+(i.quantity??1),note:(i.pawn?'PAWN STOCK · ': '')+i.seller+' · '+i.condition+'% condition'+(i.upgrade?' · '+i.upgrade:''),actions:[i.mine?act('Remove sale','market cancel '+i.code):board.here?act('Buy listing','market buy '+i.code):act('Go Downtown','go downtown')]}));
  return [storeHeading('Street Market','street-market',!!board),
    row(act('Browse listings','market'),...(!board?.here?[act('Go Downtown','go downtown')]:[])),
    text('Used goods · player sales pay the seller; pawn stock pays the shop.'),
    ...quickCards,...marketCards,...(!marketCards.length?[text('No active listings.')]:[]),
    el('h2','','Sell or pawn'),row(jump('Open inventory','You')),text('Sell at your price or pawn for instant cash. Pawned goods appear here as used stock.'),
    el('h2','','Local shops'),row(act('Refresh stock','shop')),text(live?'Last server inventory snapshot.':'Catalogue base values; refresh for actual shop prices and stock.'),
    ...(groups.size ? [...groups.values()].flatMap(g=>[storeHeading(g.name,g.key,live),el('div','grid',...g.goods.map(i=>goodsCard(i,live)))]) : [text('No goods listed here. Choose another district above.')])];
}
function careerLadder(){
 const c=playerSummary?.career,p=playerSummary?.profile;
 const steps=['Newcomer','Rising star','Established','Power player','City legend'],thresholds=[1,2,5,10,20];
 return el('div','career-ladder',el('b','',p?.cityName??'City career'),el('div','career-steps',...steps.map((s,i)=>el('span',(p?.level??0)>=thresholds[i]?'achieved':'','LV '+thresholds[i]+' · '+s))),...(c?.skills??[]).slice(0,3).map(s=>el('div','career-skill',s.name+' · LV '+s.level+' · '+s.xp+' XP')));
}
function jobs() {
  const missionCards=missions.map(m=>{
    const travel=m.accepted?(m.dropSlug&&m.dropSlug!==district?m.dropSlug:null):m.travel;
    return card({gem:'#'+m.code,art:A.find('mission',m.title)??A.find('npc',m.boss),title:m.title,note:display(m.line.replace(/^#\d+\s+.+?\):\s*/u,'')),
      actions:[travel?act('Travel · '+districtName(travel),'go '+travel):m.accepted?act('Deliver','deliver '+m.code):act(m.quick?'Do gig':'Accept',(m.quick?'gig ':'accept ')+m.code)]});
  });
  return [el('h2','','Your career'),el('div','career-current',el('div','',el('small','','CURRENT CAREER'),el('b','',playerSummary?.profile?.job??'Free agent')),act('Work shift','work')),row(act('Career progress','career'),act('Skills','skills'),act('Academy','academy'),act('Gym','gym'),act('Quit job','quit')),careerLadder(),el('h2','','Gig board'),el('div','board-head',el('div','',el('small','','CONTACTS NEAR YOU'),el('b','',district?districtName(district):'Find your district')),act('Refresh','hustle')),
    ...(boardLoaded?(missionCards.length?[el('div','grid mission-grid',...missionCards)]:[el('p','empty-board','No eligible gigs here. Travel to another contact or check back after the board refreshes.')]):[el('p','empty-board','Fetch the live board for this district.'),row(act('Find gigs','hustle'))]),
    ...(nearbyGigs.length?[el('h2','','Other districts'),el('div','travel-list',...nearbyGigs.map(g=>{
      const b=act(g.name+' · '+g.count+' gig'+(g.count===1?'':'s'),'go '+g.slug);b.prepend?.(icon('city'));return b;
    }))]:[]),
    el('h2','','Career opportunities'),row(act('Check jobs','jobs')),
    el('div','grid',...JOBS.map(j=>card({gem:'L'+j.level,level:j.level,art:A.ref('job',j.key),title:j.title,note:j.pay?dollar(j.pay)+' / shift':'Paid per deal',actions:[act('Apply','apply '+j.key)]}))),
    el('h2','','Street trade'),row(act('Grow plots','grow'),act('Start plot','grow start 1'),act('Sell Kush','deal greenleaf')), ];
}

function jump(label,tab){const b=el('button','',label);b.type='button';b.dataset.tab=tab;return b;}
function heldItemActions(i,{home=false,vault=false}={}){
  const m=item(i.key)?.meta??{},code=i.code??i.key;
  if(i.saleCode)return [act('Remove sale','market cancel '+i.saleCode)];
  if(i.equipped)return [act('Unequip','unequip '+code)];
  const out=[];
  if(m.slot||i.slot)out.push(act('Equip','equip '+code));
  if(m.heal||m.substance||m.energyDrink)out.push(act('Use','use '+code));
  if((m.valuable||i.valuable||['weapon','armour'].includes(i.slot??m.slot))&&home&&!vault)out.push(act('Store','vault store '+code));
  if(vault)out.push(act('Carry','vault take '+code));
  if(!m.illegal&&!m.substance&&!m.growSeed){
    const value=Math.floor((item(i.key)?.price??0)*.4*(i.condition??100)/100);
    out.push(act(value>0?'Pawn '+dollar(value):'Pawn','pawn '+code));
    const disclosure=el('details','sell-disclosure',el('summary','','Sell'));
    const price=el('input','market-price');price.type='number';price.min='1';price.step='1';price.max='1000000000';price.value=String(Math.max(1,Math.floor((item(i.key)?.price??100)*.7*(i.condition??100)/100)));price.setAttribute('aria-label','Asking price for '+i.name);
    const qty=el('input','market-price');qty.type='number';qty.min='1';qty.max=String(i.quantity??1);qty.step='1';qty.value='1';qty.setAttribute('aria-label','Quantity for '+i.name);
    const submit=act('List','sell '+code+' '+price.value);
    const update=()=>{const n=Math.floor(+price.value),q=Number(qty.value);submit.dataset.cmd='sell '+code+' '+n+(i.quantity>1?' '+q:'');submit.dataset.invalid=String(!Number.isFinite(n)||n<1||n>1e9||!Number.isInteger(q)||q<1||q>i.quantity);lock();};price.oninput=update;qty.oninput=update;
    disclosure.append(row(price,...(i.quantity>1?[qty]:[]),submit));out.push(disclosure);
  }
  if(!vault&&m.slot&&!m.valuable){out.push(act('Repair','repair '+code));if(!i.upgrade)out.push(act('Upgrade','upgrade '+(m.slot==='weapon'?'grip':m.slot==='armour'?'lining':'reinforced')+' '+code));}
  return out;
}
function inventoryRows(list,{vault=false,home=false}={}){
  return el('div','compact-inventory',...list.map(i=>el('article','inventory-entry'+(i.equipped?' equipped':''),image(A.ref('item',i.key),icon('bag')),
    el('div','inventory-info',el('b','',i.name),el('small','', '#'+(i.code??i.key)+' · '+(i.quantity??1)+'×'+(i.condition==null?'':' · '+i.condition+'%')+(i.equipped?' · EQUIPPED':i.saleCode?' · ON SALE #'+i.saleCode:vault?' · VAULT':(playerSummary?.home?.carrier?.combatCapacity===2&&['weapon','armour'].includes(i.slot)&&i.condition>0&&list.some(x=>x.slot===i.slot&&x.equipped))?' · RESERVE':'')),
      row(...heldItemActions(i,{home,vault}))))));
}
function carriedInventory(){
  const items=playerSummary?.availability?.inventory??playerSummary?.home?.bag??[];
  return el('section','carried-inventory',el('div','bag-capacity',el('b','','Carried inventory'),el('small','',items.filter(i=>i.slot==='weapon').reduce((n,i)=>n+(i.quantity??1),0)+'/'+(playerSummary?.home?.carrier?.combatCapacity??2)+' weapons · '+items.filter(i=>i.slot==='armour').reduce((n,i)=>n+(i.quantity??1),0)+'/'+(playerSummary?.home?.carrier?.combatCapacity??2)+' defence'),el('small','',playerSummary?.home?.home?'Spare luxury: '+(playerSummary.home.carrier?.used??0)+'/'+(playerSummary.home.carrier?.capacity??0)+' · wear a carrier for extra space':'Luxury: '+(playerSummary?.home?.carrier?.luxuryUsed??items.filter(i=>i.valuable).length)+'/1')),items.length?inventoryRows(items,{home:!!playerSummary?.home?.home}):text('Your inventory is empty.'),row(jump('Street Market','Market'),jump('Home vault'+(playerSummary?.home?.home?' · '+(playerSummary.home.vaults?.reduce((n,v)=>n+v.used,0)??playerSummary.home.home.valuables?.length??0):''),'Home')));
}
const personalAlertTitles={'home.raid.alert':'Home incident','crime.mugged':'Street robbery','crime.attacked':'Street attack','npc.protection.retaliation':'Crew retaliation','npc.protection.warning':'Protection warning','police.searched':'Police search','police.arrest.details':'Arrest','police.released':'Released','court.verdict':'Court verdict','hospital.admitted':'Hospital admission','hospital.recovered':'Recovered','trade.received':'Transfer received','organization.invited':'Crew invitation'};
function propertyIncident(i){
  return el('article','incident',el('b','',i.outcome==='arrested'?'Suspect arrested':i.outcome==='success'?(i.vaultOpened===false?'Vault stayed locked':'Vault breached'):'Attempt stopped'),el('small','',i.property+' · '+i.attacker+(i.sleeping?' · Sleeping':'')+(i.alarm?' · Alarm triggered':'')+(i.patrol?' · Police detail':'')+' · Loss '+dollar(i.loss)+(i.lostItem?' + '+i.lostItem:'')));
}
function personalAlerts(details){
  const incidents=details?.incidents??[],hasAlerts=Array.isArray(details?.alerts);
  // Old engines supply property incidents only. Never infer a victim from
  // public news or show another player's personal information.
  const alerts=hasAlerts?details.alerts.filter(a=>Object.hasOwn(personalAlertTitles,a.type)&&typeof a.text==='string'):[];
  const hasRaid=alerts.some(a=>a.type==='home.raid.alert');
  return {incidents,alerts,hasRaid,includeIncidents:!hasAlerts||!hasRaid};
}
function alertCount(details){
  const {incidents,alerts,includeIncidents}=personalAlerts(details);
  return alerts.length+(includeIncidents?incidents.length:0);
}
function homeAlerts(details){
  const {incidents,alerts,hasRaid,includeIncidents}=personalAlerts(details);
  const cards=alerts.map(a=>{
    const date=new Date(a.at),when=Number.isFinite(+date)?date.toLocaleString():'';
    return el('article','incident personal-incident',el('div','incident-heading',icon('bell'),el('b','',personalAlertTitles[a.type]),when?el('time','',when):null),el('p','',display(a.text)));
  });
  if(includeIncidents)cards.push(...incidents.map(propertyIncident));
  return el('section','home-alerts',
    cards.length?el('div','home-incidents',...cards):text(details?'No personal incidents recorded.':'Waiting for your personal history.'),
    hasRaid&&incidents.length?el('details','property-security-history',el('summary','','Property security details'),el('div','home-incidents',...incidents.map(propertyIncident))):null);
}
function pinnedHomeAlerts(details){
  return accordion('Home:Personal alerts','Pinned personal alerts · '+alertCount(details),[homeAlerts(details),row(jump('Open Alerts','Alerts'))],false);
}
function homeDashboard(){
  const details=playerSummary?.home,home=details?.home;
  if(!details)return el('section','home-dashboard',el('h2','','Home base'),text('Connect to the updated engine to load your home.'),row(act('Home status','home status')));
  if(!home)return el('section','home-dashboard',pinnedHomeAlerts(details),el('h2','','Home base'),text('You do not have a home base yet. Buy a property below and choose Set home to unlock your vault and security. Your bag can hold one luxury item until you own a home.'),row(jump('Open inventory','You')));
  const stash=el('div','home-vault',el('small','','HOUSE VAULT'),el('b','',dollar(home.vault)),el('small','',home.here?'Access available':'Travel home to access vault'));
  const vaults=details.vaults??[{code:home.id,name:home.name,district:home.district,home:true,here:home.here,capacity:home.capacity,used:home.valuables?.length??0,items:home.valuables??[]}];
  const stored=vaults.reduce((n,v)=>n+(v.used??v.items?.length??0),0),capacity=vaults.reduce((n,v)=>n+(v.capacity??0),0);
  const vaultSections=vaults.map(v=>accordion('Home:Vault:'+v.code,(v.home?'Home · ':'')+v.name+' · '+v.used+(v.capacity?'/'+v.capacity:''),[
    el('small','',districtName(v.district)+(v.here?' · In district':' · Travel to retrieve items')),
    ...(!v.here?[row(act('Travel','go '+v.district))]:[]),
    v.items?.length?inventoryRows(v.items,{vault:true}):text('No items stored.')],v.home));
  const security=home.security;
  const patrol=security?.patrolUntil&&Date.parse(security.patrolUntil)>Date.now();
  const securityCards=security?el('div','home-security',
    el('article','security-option',icon('shield'),el('div','',el('b','','Basic alarm'),el('small','',security.alarm?'Installed · Permanent':'Reduces successful raids and alerts police')),act(security.alarm?'Installed':'Install · '+dollar(security.alarmCost),'home alarm')),
    el('article','security-option',icon('shield-check'),el('div','',el('b','','Police detail'),el('small','',patrol?'Active · '+Math.ceil((Date.parse(security.patrolUntil)-Date.now())/60000)+' min left':'NPC patrol · '+Math.ceil(security.patrolSeconds/60)+' min')),act(patrol?'On duty':'Hire · '+dollar(security.patrolCost),'home police'))):null;
  return el('section','home-dashboard',
    pinnedHomeAlerts(details),el('div','home-banner',image(A.ref('district',home.district),icon('home')),el('div','',el('small','','YOUR BASE'),el('h2','',home.name),el('small','',home.districtName)),act(home.here?'Home district':'Go home','home go')),
    ...accordionize([
      el('h2','','House vault'),stash,text('Vault cash and stored valuables are exposed to home raids. Equipped combat gear is exposed first in street robbery; repeat theft can expose carried reserves and luxury.'),
      row(...[50,100,500].flatMap(n=>[act('Store '+dollar(n),'vault deposit '+n),act('Take '+dollar(n),'vault withdraw '+n)])),
      ...(securityCards?[el('h2','','Home security'),securityCards]:[]),
      el('h2','','Property storage · '+stored+(capacity?'/'+capacity:'')),text('Loot fills your carried slots first. Excess items go to your next available property vault.'),...vaultSections,
      row(jump('Full inventory','You'))],'Home:base'));
}
function garagePanel(){
 const g=playerSummary?.home?.garage;if(!g)return text('Connect to the updated engine to see your garage.');
 return accordion('Home:Garage','Garage · '+g.owned.length,[
   text(g.owned.length?'Vehicle owned · travel cooldown removed':'Own a home to purchase a car.'),
   ...g.owned.map(v=>card({art:A.ref('item',v.key),title:'#'+v.code+' '+v.name,note:v.property,actions:[act('Park at home','car park '+v.code),act('Sell','car sell '+v.code)]})),
   card({art:A.ref('business','dealership'),title:'Motor Row',note:g.shop?.name??'Closed',actions:g.shop?[act('Visit','go '+g.shop.district)]:[]}),
   ...g.catalog.map(v=>card({art:A.ref('item',v.key),title:v.name,gem:dollar(v.price),level:v.level,note:'Security '+v.security+' · '+(v.stock??'—')+' in stock',actions:[act('Buy','car buy '+v.key)]}))
 ],true);
}
function estate(){
  return [homeDashboard(),garagePanel(),el('h2','','Property portfolio'),row(act('Refresh','properties'),act('Collect rent','property collect')),
    text(portfolio?'Rent ready: '+dollar([...portfolio.values()].reduce((a,p)=>a+p.pending,0))+' · Up to '+portfolioCap+' hours stored. Rent pays outstanding mortgages first.':'Fetch your live portfolio to buy or sell. Purchases use your bank.'),
    el('div','grid',...PROPERTIES.filter(p=>p.active!==false||portfolio?.get(p.id)?.owned).map(p=>{
      const live=portfolio?.get(p.id),owned=live?.owned;
      const note=[districtName(p.district),dollar(live?.rent??p.rent)+'/h','Lv '+p.level,
        live?.marketValue!=null?'Market '+dollar(live.marketValue)+(live.marketChange?(' ('+(live.marketChange>0?'+':'')+live.marketChange+'%)'):''):null,
        owned?dollar(live.pending)+' rent ready':null,live?.vaultCapacity!=null?'Vault '+(owned?live.valuables+'/':'')+live.vaultCapacity+' slots':p.vaultSlots!=null?'Vault '+p.vaultSlots+' slots':null,owned&&live.mortgage!=null?'Debt '+dollar(live.mortgage)+' · Equity '+dollar(live.equity):null,
        owned&&live.resale!=null?'Resale '+dollar(live.resale):null,!owned&&live?.down!=null?'Down '+dollar(live.down)+' · Loan '+dollar(live.financedDebt):null].filter(Boolean).join(' · ');
      const actions=!live?[]:owned?[act(live.home?'Current base':'Set home','home '+p.id),act('Sell','property sell '+p.id),...(live.mortgage>0?[act('Pay '+dollar(Math.min(50,live.mortgage)),'property pay '+p.id+' '+Math.min(50,live.mortgage)),act('Pay off','property pay '+p.id+' '+live.mortgage)]:[])]:p.active!==false?[act('Buy cash','property buy '+p.id),...(live.down!=null?[act('Mortgage','property mortgage '+p.id)]:[])]:[];
      return card({gem:owned?(live.home?'HOME':'OWNED'):dollar(live?.price??p.price),level:p.level,art:A.ref('district',p.district),fallback:'home',title:'#'+p.id+' '+p.name,note,actions});
    }))];
}
function parsePortfolio(rows){
  const data=new Map();
  const cap=rows.map(line=>/Rent stores (\d+) hours maximum/.exec(line)).find(Boolean);if(cap)portfolioCap=Number(cap[1]);
  for(const line of rows){
    const id=Number(/^#(\d+) /.exec(line)?.[1]);
    if(!PROPERTIES.some(p=>p.id===id))continue;
    const owned=/ · Owned · (\d+)\/h · (\d+) rent ready/.exec(line);
    const available=/ · (\d+) bank · Lv (\d+) · (\d+)\/h/.exec(line);
    if(owned)data.set(id,{owned:true,rent:Number(owned[1]),pending:Number(owned[2])});
    else if(available)data.set(id,{owned:false,price:Number(available[1]),rent:Number(available[3]),pending:0});
  }
  return data;
}
function characterDashboard(){
  const p=seat&&playerSummary?.profile;
  const gear=playerSummary?.home?.gear??{},wearing=(gear.items??[]).filter(i=>i.equipped);
  const metric=(label,value)=>el('div','character-metric',el('small','',label),el('b','',String(value??'—')));
  const slot=(key,label,ic)=>{
    const i=wearing.find(x=>x.slot===key);
    return el('div','loadout-slot'+(i?' filled':''),el('small','',label),i?image(A.ref('item',i.key),icon(ic)):icon(ic),el('b','',i?.name??'Empty'),i?act('Unequip','unequip '+key):null);
  };
  const meter=(label,value,max,kind)=>{
    const track=el('div','character-meter '+kind+(kind==='health'&&value>max?' boosted':'')),fill=el('span');fill.style.width=Math.min(100,Math.max(0,Number(value)/Math.max(1,Number(max))*100||0))+'%';track.append(fill);
    return el('div','character-meter-wrap',el('div','meter-label',el('small','',label),el('small','',p?(kind==='health'&&value>max?value+' / '+max+'  ⚡ +'+(value-max):value+' / '+max):'—')),track);
  };
  return el('div','character-dashboard',
    el('div','character-hero',el('div','',el('h2','',p?.name??seat?.username??'Your character'),el('p','',district?districtName(district):'Choose your turf')),el('span','character-level',p?'LV '+p.level:'LV —')),
    el('div','loadout',el('div','loadout-side',slot('weapon','Attack','target'),slot('accessory','Accessory','star')),
      el('div','character-portrait',playerAvatar({username:seat?.username,name:p?.name??'Your character',self:true}),el('span','',p?.job??'Free agent'),el('div','combat-stats',el('b','','ATK '+(gear.attack??'—')),el('b','','DEF '+(gear.defence??'—')))),
      el('div','loadout-side',slot('armour','Defence','shield'),slot('utility','Utility','bag'))),
    meter('Health',p?.health??0,p?.maxHealth??100,'health'),meter('XP',p?.experience??0,p?.nextLevelAt??100,'xp'),
    el('div','character-grid',metric('Wallet',p?.wallet==null?'—':dollar(p.wallet)),metric('Bank',p?dollar(p.bank):'—'),metric('Reputation',reputationLabel(p?.reputation)),metric('Wanted',p?.wanted==null?'—':p.wanted?'⭐'.repeat(p.wanted):'Clean')),
    el('div','character-career',metric('Career',p?.job??'No job'),metric('Crew',p?.crew??'No crew')));
}
function playerPanel(){
  const advanced=el('details','player-options',el('summary','','More actions & commands'),row(act('Profile','me'),act('Crew','crew'),act('Court & bail','court'),act('Hospital','hospital'),act('Academy','academy'),act('Help','help'),act('Licence','licence'),act('Cases','cases'),act('Leave crew','crew leave'),act('Prices','prices'),act('Stash','stash'),act('Skills','skills'),act('Grow plots','grow')),commandPanel());
  return [accordion('You:Profile','Profile',[characterDashboard()],true),accordion('You:Inventory','Inventory · '+(playerSummary?.availability?.inventory??playerSummary?.home?.bag??[]).length,[carriedInventory()],true),accordion('You:Bank','Bank',[row(act('Balance','bank'),...[50,100,500].flatMap(n=>[act('Deposit '+dollar(n),'deposit '+n),act('Take '+dollar(n),'withdraw '+n)]))]),accordion('You:Commands','More actions & commands',[...Array.from(advanced.children).slice(1)])];
}
function peoplePanel(){
  const people=peopleHere().filter(n=>peopleFilter==='all'||(peopleFilter==='players'?!n.npc:peopleFilter==='npcs'?n.npc:n.relationship===peopleFilter));
  const count=peopleHere().length;
  const filter=el('select','people-filter');filter.setAttribute('aria-label','Filter people');
  for(const [v,label] of [['all','Everyone'],['players','Players'],['npcs','NPCs'],['friend','Friends'],['enemy','Enemies']]){const o=el('option','',label);o.value=v;filter.append(o);}
  filter.value=peopleFilter;filter.onchange=()=>{peopleFilter=filter.value;show('People');};
  const entries=people.map(n=>{
    const name=!n.npc&&n.username?'@'+n.username:n.name.replaceAll('"',''),status=n.npc?(n.relationship??'neutral'):'player';
    const self=n.self===true||(!n.npc&&n.username?.toLowerCase()===seat?.username?.toLowerCase());
    const buttons=n.npc?[act('Talk','talk '+name)]:[];
    if(!self){if(playerSummary?.availability?.officer)buttons.push(act('Search','search '+name),act('Arrest','arrest '+name));else buttons.push(act('Fight','fight '+name),act('Mug','mug '+name),...(!n.npc||n.hasHome?[act('Raid home','heist house '+name)]:[]));}
    const art=n.npc?(A.ref('npc',n.artKey)??A.find('npc',n.name)):null;
    const entry=el('article','person-row'+(n.role==='kingpin'?' kingpin':''),el('div','person-avatar',n.npc?image(art,icon('user')):playerAvatar(n)),el('div','person-info',el('b','',n.name+(self?' · You':'')),el('small','',(n.level?'LV '+n.level+' · ':'')+(n.job??n.role??(n.npc?'NPC':'Player'))),n.npc?el('span','relationship '+status,status):null,n.npc&&n.ambition?el('small','npc-ambition','Goal · '+n.ambition):null),buttons.length?row(...buttons):null);
    return entry;
  });
  return [el('div','people-heading',el('div','',el('h2','','People in '+districtName(district)),el('small','',count+' nearby')),filter,act('Refresh','look')),el('div','people-list',...entries),...(!entries.length?[text('No matching people in this district.')]:[])];
}
function commandPanel(){
  if(!commandDirectory.length)return row(act('Full command list','help full'));
  const select=el('select','command-select');select.setAttribute('aria-label','Game command');
  const fields=el('div','command-fields'),go=el('button','','Run');go.type='button';
  const form=el('div','command-console',select,fields,go);
  for(const c of commandDirectory){const opt=el('option','',c.aliases[0]+' — '+c.description);opt.value=c.name;select.append(opt);}
  select.value=(commandDirectory.find(c=>c.name==='help.get')??commandDirectory[0]).name;
  function render(){
    const c=commandDirectory.find(x=>x.name===select.value);if(!c)return;
    const inputs=Object.entries(c.parameters).map(([key,rule])=>{
      const input=el('input');input.type=rule.type==='integer'?'number':'text';input.min='1';input.max='1000000000';input.maxLength=60;input.placeholder=key+(rule.optional?' (optional)':'');input.setAttribute('aria-label',key);
      return {input,key,rule};
    });
    const update=()=>{
      const parts=[];let invalid=false;
      for(const {input,rule} of inputs){const v=String(input.value??'').trim();if(!v){if(!rule.optional)invalid=true;continue;}if(rule.type==='integer'&&!/^[1-9]\d*$/.test(v))invalid=true;if(v.includes('"'))invalid=true;if(c.name==='player.join'&&!/^[A-Za-z][A-Za-z0-9 _-]{1,19}$/.test(v))invalid=true;parts.push(rule.type==='integer'||c.name==='player.join'?v:'"'+v+'"');}
      go.dataset.cmd=c.aliases[0]+(parts.length?' '+parts.join(' '):'');go.dataset.invalid=String(invalid);lock();
    };
    fields.replaceChildren(...inputs.map(({input,key})=>el('label','',el('small','',key),input)));
    for(const {input} of inputs)input.oninput=update;update();
  }
  select.onchange=render;render();return form;
}
const TABS = {
  Streets:['city',()=>[el('h2','','On the block'),row(act('Look around','look'),act('City map','map'),act('City news','news'),act('Find gigs','hustle')),
    ...(district?local('Places',BUSINESSES.filter(b=>b.district===district).map(businessCard)):whereAreYou()),
    el('h2','','Bank job'),row(act('Plan','heist plan'),act('Join','heist join'),act('Go','heist go'))]],
  Jobs:['briefcase',jobs],
  Power:['star',()=>[el('h2','','City power'),text('Earn XP in any career. The top player is City Boss; each skill has its own champion.'),row(act('City rankings','ranks'),act('My career','career'),act('Skills','skills')),el('h2','','City opportunities'),text('A rotating community activity every 30 minutes. Completing one earns fixed XP and career skill progress.'),row(act('View event','event'),act('Participate','challenge')),el('h2','','Civic leadership'),text('Work as a City Councillor from level 2 to build Civic Leadership.'),row(act('Apply for council','apply politician'),act('Work shift','work')),el('h2','','Elections'),text('Run for mayor as a councillor. Level 2 players can cast one ballot per weekly round.'),row(act('Election board','election'),act('Run for mayor','campaign'))]],
  Market:['bag',market],
  Home:['home',estate],
  People:['users',()=>!district?whereAreYou():peoplePanel()],
  You:['user',playerPanel],
  Alerts:['bell',()=>[
    accordion('Alerts:Personal','Personal alerts · '+alertCount(playerSummary?.home),[homeAlerts(playerSummary?.home)],true),
    accordion('Alerts:Activity','Your activity · '+activityHistory.length,activityHistory.length?activityHistory.map(x=>activityCard(x,true)):[text('Your recent game responses will appear here.')],true)
  ]],
  News:['newspaper',()=>[el('div','paper',el('h2','','City news'),Object.assign(el('div'),{id:'summary'}),el('h2','','Latest stories'),Object.assign(el('div'),{id:'news'}),el('div','law',el('h2','','Police brief'),Object.assign(el('ul'),{id:'police'})))]]
};
function show(name,clear=false) {
  if (!TABS[name]) return;
  activeTab=name;
  if(document.body?.dataset)document.body.dataset.tab=name;
  for(const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current',String(b.dataset.tab===name));
  document.querySelector('main').replaceChildren(...(catalogNotice()?[text(catalogNotice())]:[]),...accordionize(TABS[name][1](),name));
  if(clear){lastReply=null;clearTimeout(replyTimer);$('reply').replaceChildren();}
  if(name==='News') renderWire();
  lock();
}
for (const [name,[ic]] of Object.entries(TABS)) {
  const b=el('button','',icon(ic));b.type='button';b.dataset.tab=name;b.title=name==='Jobs'?'Work':name;b.setAttribute('aria-label',b.title);document.querySelector('nav').append(b);
}
function hud(){
  $('where').textContent=locationState?.name ?? 'Unknown turf';
  $('city').textContent=playerSummary?.profile?.cityName ?? seat?.city ?? 'City game';
  A.scene($('hud'),locationState);
  const d=DISTRICTS.find(x=>x.slug===district);
  $('security').hidden=!d;
  if(d){$('security').querySelector('b').textContent=d.security>=70?'High':d.security>=40?'Moderate':'Low';$('security').title='District security: '+d.security+'/100';}
  $('map').replaceChildren(...DISTRICTS.map(x=>{
    const b=act(x.name,'go '+x.slug),art=A.image(A.ref('district',x.slug),'travel-art');
    b.replaceChildren(...(art?[art]:[]),el('span','travel-name',(x.shortcut?'#'+x.shortcut+' ':'')+x.name),el('span','travel-indicator',x.slug===district?'● Here':'Travel'));
    b.classList.toggle('here',x.slug===district);b.dataset.here=String(x.slug===district);
    b.setAttribute('aria-pressed',String(x.slug===district));b.setAttribute('aria-label',x.slug===district?x.name+' (current district)':'Travel to '+x.name);return b;
  }));
}
function renderPlayerSummary(){
  const panel=$('player-summary'),status=$('status'),profile=seat&&playerSummary?.profile;
  panel.hidden=!profile;
  $('hud').classList.toggle('has-player',!!profile);
  status.hidden=!!profile;
  if(!profile){panel.replaceChildren();travelOpen=false;const atlas=$('travel-atlas');if(atlas)atlas.hidden=true;return;}
  const metric=(label,value,cls='')=>el('div','player-metric '+cls,el('small','',label),el('b','',value));
  const xp=el('div','xp-meter');xp.setAttribute('role','progressbar');xp.setAttribute('aria-label','Experience');
  xp.setAttribute('aria-valuemin','0');xp.setAttribute('aria-valuemax',String(profile.nextLevelAt));xp.setAttribute('aria-valuenow',String(Math.min(profile.experience,profile.nextLevelAt)));
  const fill=el('span');fill.style.width=Math.min(100,Math.max(0,profile.experience/profile.nextLevelAt*100))+'%';xp.append(fill);
  const experience=metric('Experience',profile.experience.toLocaleString('en-US')+'/'+profile.nextLevelAt.toLocaleString('en-US'),'xp');
  experience.append(xp);
  const travel=el('button','travel-toggle',icon('map-pin'));travel.type='button';travel.title='Travel map';travel.setAttribute('aria-label','Toggle travel map');travel.setAttribute('aria-expanded',String(travelOpen));travel.onclick=()=>{travelOpen=!travelOpen;const atlas=$('travel-atlas');if(atlas)atlas.hidden=!travelOpen;travel.setAttribute('aria-expanded',String(travelOpen));};
  panel.replaceChildren(metric('Level',String(profile.level)),experience,metric('Bank',dollar(profile.bank),'bank'),travel);
  const elapsed=playerSummary.stale?0:Math.max(0,Math.floor((Date.now()-playerSummary.updatedAt)/1000));
  if(profile.hospital){const left=Math.max(0,profile.hospital.remainingSeconds-elapsed);panel.append(el('div','jail-hud',el('span','','🏥 '+(left?left+'s recovery':'Discharge pending')),act('Treatment','hospital')));}
  if(profile.court){const left=Math.max(0,profile.court.remainingSeconds-elapsed);panel.append(el('div','jail-hud',el('span','','⚖ Court · '+(left?left+'s':'Verdict pending')),act('Case','court')));}
  if(profile.jail){const elapsed=playerSummary.stale?0:Math.max(0,Math.floor((Date.now()-playerSummary.updatedAt)/1000));const left=Math.max(0,profile.jail.remainingSeconds-elapsed);panel.append(el('div','jail-hud',el('span','','🔒 '+(left?Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+' left':'Release pending')+(profile.jail.repeat?' · Repeat offence':'')),act('Bail $'+profile.jail.bailCost,'bail')));}
  if(playerSummary.stale)panel.append(el('small','player-stale','Last known stats · reconnecting'));
}
function focus(art) {
  const e=A.entry(art); const img=image(art,null);
  $('focus').hidden=!e || !img;
  $('focus-art').replaceChildren(...(img?[img]:[]));
  $('focus-name').textContent=e?.name??e?.title??'';
}
function setDistrict(next){
  if (next?.slug===district && next?.name===locationState?.name) return;
  district=next?.slug??null;locationState=next;stock=null;present=null;missions=[];nearbyGigs=[];boardLoaded=false;focus(null);hud();show(activeTab);
}
const actionReason=cmd=>window.DZVAvailability?.reason(cmd,{summary:playerSummary,district,districts:DISTRICTS,items:ITEMS,jobs:JOBS,properties:PROPERTIES,portfolio,stock,missions,commands:commandDirectory})??'';
ctx.canAct=actionReason;
const lock=()=>{for(const b of document.querySelectorAll('[data-cmd]')){
  const why=!seat?'Connect to the game':inflight.has('?'+b.dataset.cmd)?'Request in progress':b.dataset.stockEmpty==='true'?'Out of stock':b.dataset.here==='true'?'Already here':b.dataset.invalid==='true'?'Enter required arguments':actionReason(b.dataset.cmd);
  b.disabled=!!why;b.title=why||b.dataset.label||display('?'+b.dataset.cmd);b.setAttribute('aria-disabled',String(!!why));
}};
const verbOf=x=>String(x.text??'').slice(1).split(/\s/)[0].toLowerCase();
const rowsOf=x=>String(x.reply??'No reply').split('\n');
function parseGoods(x){
  if(Array.isArray(x.visual?.goods))return x.visual.goods.filter(g=>typeof g.key==='string' && typeof g.name==='string' && typeof g.shop==='string' && Number.isFinite(g.price) && Number.isFinite(g.stock));
  return rowsOf(x).slice(1).flatMap(r=>{const m=r.match(/^(.+?)\s+\(([a-z0-9_-]+)\)(?:\s+#\d+\s*·\s*\?buy\s+\d+)?\s*·\s*💵\s*(\d+)\s*·\s*(\d+) left\s*·\s*(.+)$/u);
    return m?[{name:item(m[2])?.name??m[1],key:m[2],price:Number(m[3]),stock:Number(m[4]),shop:m[5],shopKey:A.match(m[5],['business'])[0]?.key}]:[];});
}
function parseMissions(x){
  if(Array.isArray(x.visual?.missions))return x.visual.missions.filter(m=>Number.isSafeInteger(m.code)&&typeof m.title==='string'&&typeof m.boss==='string').map(m=>({...m,accepted:m.status!=='available',quick:m.here===true,travel:m.here?null:m.bossSlug??m.dropSlug,line:m.title+' · '+m.boss+' · $'+m.reward+' · '+m.xp+' XP'+(m.item?' · '+m.quantity+'× '+m.item:'')}));
  return rowsOf(x).slice(1).flatMap(line=>{const m=line.match(/^#(\d+)\s+(.+?)\s+\((.+?)\):/u);if(!m)return[];
    const template=A.match(m[2],['mission'])[0];return[{code:Number(m[1]),title:A.entry(template)?.title??m[2],boss:m[3],line,accepted:/⌛|⏳ yours/.test(line),quick:/\?gig \d+/.test(line),travel:/\?go ([a-z0-9_-]+)\b/.exec(line)?.[1]}];});
}
function activityCard(x,withTime=false,existingView=null){
  const command=verbOf(x), parsed={label:x.action?ctx.wire.labelOf(x.action):'Server',ok:x.ok,rows:rowsOf(x),visual:x.visual};
  const v=existingView??ctx.game.view({command,username:seat?.username??'',parsed});
  const date=new Date(x.at??0);
  const note=el('article','note-card',el('span','note-tile',image(v.art,icon(v.icon))),el('span','note-title',el('b','',v.label),el('small','',x.ok?'Server confirmed':'Game response'),withTime&&x.at&&Number.isFinite(+date)?el('time','',date.toLocaleString()):null),
    el('div','note-body',...v.nodes));
  note.dataset.tone=v.tone;
  return note;
}
function rememberActivity(x){
  if(x.silent)return;
  const record=x.at?x:{...x,at:Date.now()};
  if(activityHistory.some(a=>a.at===record.at&&a.text===record.text&&a.reply===record.reply))return;
  activityHistory=[record,...activityHistory].slice(0,20);
}
function say(x){
  lastReply=x;rememberActivity(x);
  // Command feedback remains immediately visible, but persistent history lives
  // in Alerts. No permanent response panel consuming game dashboard space.
  const v=ctx.game.view({command:verbOf(x),username:seat?.username??'',parsed:{label:x.action?ctx.wire.labelOf(x.action):'Server',ok:x.ok,rows:rowsOf(x),visual:x.visual}});
  const note=activityCard(x,false,v);
  const close=el('button','dismiss-feedback',icon('x'));close.type='button';close.title='Dismiss response';close.setAttribute('aria-label','Dismiss response');close.onclick=()=>{$('reply').replaceChildren();clearTimeout(replyTimer);};
  $('reply').replaceChildren(el('div','feedback-card',note,close));
  clearTimeout(replyTimer);replyTimer=setTimeout(()=>{$('reply').replaceChildren();},12000);replyTimer?.unref?.();
  if(x.ok && v.art?.kind!=='district')focus(v.art);
  if(activeTab==='Alerts')show(activeTab);
  lock();
}
function applyLog(x, display, latest){
  const command=verbOf(x), rows=rowsOf(x);
  if(x.ok) {
    const next=A.districtFrom({command,rows,ok:true,visual:x.visual}); if(next){const changed=next.slug!==district;setDistrict(next);if(latest&&changed&&['travel','go'].includes(command)){const query=({Jobs:'?hustle',Market:'?shop',People:'?look'})[activeTab];if(query)void run(query,false);}}
    if(command==='look' && (Array.isArray(x.visual?.people)||rows[2]?.includes('👥'))) {const matched=Array.isArray(x.visual?.people)?x.visual.people.filter(p=>typeof p.name==='string').map(p=>p.npc?{...(NPCS.find(n=>n.name===p.name)??{}),...p,role:p.role??'npc'}:p):A.match(rows[2],['npc']).map(A.entry).filter(Boolean).map(n=>({...n,npc:true}));present=matched; if(activeTab==='People')show(activeTab);}
    if(x.action==='estate.list'){if(!playerSummary?.estate)portfolio=parsePortfolio(rows);if(activeTab==='Home')show(activeTab);}
    if(['estate.buy','estate.sell','estate.collect','estate.finance','estate.pay','estate.select','estate.deposit','estate.withdraw','estate.store','estate.take','estate.alarm','estate.patrol'].includes(x.action)){if(!playerSummary?.estate){portfolio=null;if(activeTab==='Home'){show(activeTab);if(latest)void run('?properties',false);}}}
    if(x.action==='shop.list' || command==='shop'){stock={district,goods:parseGoods(x)};if(activeTab==='Market')show(activeTab);}
    if(x.action==='hustle.list' || (command==='hustle'&&!x.action)){missions=parseMissions(x);nearbyGigs=Array.isArray(x.visual?.nearbyGigs)?x.visual.nearbyGigs.filter(g=>DISTRICTS.some(d=>d.slug===g.slug)&&Number.isFinite(g.count)):rows.flatMap(line=>{const m=line.match(/^📍 (.+?) · (\d+) gigs? · \?go ([a-z0-9_-]+)$/u);return m?[{name:m[1],count:Number(m[2]),slug:m[3]}]:[];});boardLoaded=true;if(activeTab==='Jobs')show(activeTab);}
    if(['buy','sell','pawn'].includes(command)) {stock=null;if(activeTab==='Market'){show(activeTab);if(latest)void run('?shop',false);}}
    if(['hustle.accept','hustle.complete','hustle.quick'].includes(x.action)||['accept','deliver','gig'].includes(command)){missions=[];nearbyGigs=[];boardLoaded=false;if(activeTab==='Jobs'){show(activeTab);if(latest)void run('?hustle',false);}}
  }
  if(display)say(x);
}
function renderWire(){
  if(activeTab!=='News'||!$('summary'))return;
  const recent=[...events].reverse().filter(e=>!e.private&&Number.isFinite(+new Date(e.at))&&+new Date(e.at)<=Date.now()+60000&&Date.now()-new Date(e.at)<=172800000),law=e=>/^(police|crime|heist|court)/.test(e.type);
  const news=recent.filter(e=>!law(e)),major=news.filter(e=>/election|challenge|level|crew|luxury|economy/.test(e.type));
  const lead=major[0]??news[0];
  const story=e=>{
    const subject=NPCS.find(n=>e.text.includes(n.name));
    const art=subject?(A.ref('npc',subject.artKey)??A.find('npc',subject.name)):A.ref('district',district??'downtown');
    const heading=/election|campaign/.test(e.type)?'City hall':/luxury/.test(e.type)?'Street style':/level|challenge/.test(e.type)?'Rising stars':/crew/.test(e.type)?'Power moves':/economy|market/.test(e.type)?'Business':'City life';
    return el('article','news-story '+(subject?'news-portrait':'news-district'),el('div','news-art',image(art,icon(subject?'user':'city'))),el('div','news-copy',el('small','news-category',heading),el('b','',display(e.text)),e.at?el('small','news-time',new Date(e.at).toLocaleString()):null));
  };
  $('summary').replaceChildren(lead?story(lead):text('Quiet on the block. New stories appear as the city changes.'));
  $('news').replaceChildren(...news.filter(e=>e!==lead).slice(0,12).map(story));
  $('police').replaceChildren(...recent.filter(law).slice(0,4).map(e=>el('li','',display(e.text))));
  if(!$('news').children.length)$('news').append(text('No other stories yet.'));
  if(!$('police').children.length)$('police').append(el('li','','No recent police stories.'));
}
async function run(cmd,notify=true){
  if(!seat||inflight.has(cmd)||(notify&&actionReason(cmd.slice(1))))return;
  const user=seat.username,t=tabId,k=seatKey;inflight.add(cmd);lock();
  try{
    if((await chrome.storage.local.get('botEnabled')).botEnabled===true||seatKey!==k)return;
    const res=await chrome.runtime.sendMessage({op:'command',payload:{tabId:t,username:user,messageId:crypto.randomUUID(),text:cmd,notify}});
    if(tabId===t && seatKey===k && seat?.username===user && !res?.reply)say({text:cmd,reply:res?.error??'No answer',ok:false});
  }catch{if(seatKey===k)say({text:cmd,reply:'Connection unavailable',ok:false});}
  finally{inflight.delete(cmd);lock();}
  requestRefresh();
}
let configuredPrefix='?';
ctx.F=()=>({gamePrefix:configuredPrefix});
ctx.pick=cmd=>run('?'+cmd.slice(configuredPrefix.length));
async function refresh(){
  if(refreshing){rerun=true;return;}
  refreshing=true;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    const t=tab?.id;
    const {enabled,serverUrl,botEnabled,prefix}=await chrome.storage.local.get({enabled:true,serverUrl:'',botEnabled:false,prefix:'?'});
    const roomMatch=/^https:\/\/stumblechat\.com\/room\/([^/?#]+)/.exec(tab?.url??'');
    let room=null;try{if(roomMatch)room=decodeURIComponent(roomMatch[1]).toLowerCase();}catch{}
    if($('room-status'))$('room-status').hidden=!!room;
    if($('game-server')&&serverInputValue!==serverUrl){$('game-server').value=serverUrl;serverInputValue=serverUrl;}
    if(document.body?.dataset)document.body.dataset.room=String(!!room);
    const nextPrefix=window.DZVCommandText.valid(prefix)?prefix:'?';
    if(nextPrefix!==configuredPrefix){configuredPrefix=nextPrefix;show(activeTab);if(lastReply)say(lastReply);}
    if(botEnabled){accordionState.clear();avatarSources.clear();activityHistory=[];clearTimeout(replyTimer);seat=null;seatKey='';resetCatalog(false);lastReply=null;playerSummary=null;portfolio=null;show(activeTab);renderPlayerSummary();$('reply').replaceChildren();lock();return;}
    const s=await chrome.storage.session.get([`tab:${t}`,`log:${t}`]);
    const stored=s[`tab:${t}`];
    const next=enabled && serverUrl && room && stored?.room===room && stored.url?.startsWith(serverUrl.replace(/\/+$/,'')+'/v1/rooms/') ? stored : null;
    const k=next?`${t}:${next.username}:${next.room}:${next.enteredAt??''}`:'';
    tabId=t;seat=next;
    if($('connection-header'))$('connection-header').hidden=!!next;
    if($('game-setup'))$('game-setup').hidden=!!next||!room;
    if($('game-setup-state'))$('game-setup-state').textContent=!enabled?'Enable DAYZVIEW in the toolbar popup to connect.':serverUrl?'No active game connection. Open or refresh your room, or change the server below.':'Connect to a HU$TLE City engine to play inside your room.';
    if(document.body?.dataset)document.body.dataset.setup=String(!next);
    if(k!==seatKey){activityHistory=[];clearTimeout(replyTimer);accordionState.clear();avatarSources.clear();roomAvatars={};seatKey=k;commandDirectory=[];travelOpen=false;const atlas=$('travel-atlas');if(atlas)atlas.hidden=true;resetCatalog(!!next);lastReply=null;playerSummary=null;events=[];cursor=0;shown=0;looked='';missions=[];nearbyGigs=[];boardLoaded=false;stock=null;present=null;portfolio=null;setDistrict(null);$('reply').replaceChildren();focus(null);hud();show(activeTab);}
    $('status').textContent=!enabled?'DAYZVIEW is off.':seat?'@'+seat.username+' · connected':'Connect a server and open a StumbleChat room.';
    renderPlayerSummary();lock();
    if(!seat)return;
    if(Date.now()-catalogAt>=30000){
      catalogAt=Date.now();
      const response=await chrome.runtime.sendMessage({op:'catalog',payload:{tabId:t,username:seat.username}}).catch(()=>null);
      const cfg=await chrome.storage.local.get({enabled:true,botEnabled:false,serverUrl:''});
      const current=(await chrome.storage.session.get(`tab:${t}`))[`tab:${t}`];
      if(seatKey!==k||cfg.botEnabled||cfg.enabled===false||cfg.serverUrl!==serverUrl||current?.token!==seat.token||current?.enteredAt!==seat.enteredAt||current?.username!==seat.username||current?.room!==seat.room){rerun=true;return;}
      const fresh=response?.catalog;
      if(fresh&&catalogArrays.every(key=>Array.isArray(fresh[key]))){
        const signature=JSON.stringify(fresh),changed=signature!==catalogSignature||catalogStale;
        catalogReady=true;catalogStale=false;catalogSignature=signature;useCatalog(fresh);if(Array.isArray(response.commands))commandDirectory=response.commands;
        if(changed){portfolio=null;hud();show(activeTab);}
      }else{catalogStale=catalogReady;hud();show(activeTab);}
    }
    const summary=chrome.runtime.sendMessage({op:'player-summary',payload:{tabId:t}}).catch(()=>({error:'Player data unavailable'}));
    const logs=(s[`log:${t}`]??[]).filter(x=>!seat.enteredAt||x.at>=seat.enteredAt).slice().reverse();
    const fresh=logs.filter(x=>x.at>shown);
    const latestVisible=fresh.filter(x=>!x.silent).at(-1);
    for (const x of fresh){if(x!==latestVisible)rememberActivity(x);applyLog(x,x===latestVisible,x===fresh.at(-1));}
    if(fresh.length)shown=fresh.at(-1).at;
    if(seat.district && seat.district.slug!==district)setDistrict(seat.district);
    if(!district && looked!==seatKey){looked=seatKey;run('?look',false);}
    if(!district && fresh.some(x=>x.action==='player.join'&&x.ok))run('?look',false);
    const res=await chrome.runtime.sendMessage({op:'events',payload:{tabId:t,username:seat.username,after:cursor,cityNews:true}});
    if(res?.events && seatKey===k){cursor=res.cursor??cursor;events=[...new Map([...events,...res.events].filter(e=>e&&!e.private&&typeof e.text==="string"&&e.text.trim()).map(e=>[e.id??e.at+e.text,e])).values()].slice(-60);renderWire();}
    const stats=await summary;
    if(seatKey===k){
      const mine=(Array.isArray(res?.players)?res.players:[]).find(p=>p.username===seat.username);
      if(mine?.district?.slug&&mine.district.name)setDistrict(mine.district);
      if(stats?.profile){
        const avatarsChanged=JSON.stringify(roomAvatars)!==JSON.stringify(stats.roomAvatars??{});
        roomAvatars=stats.roomAvatars??{};
        const marketChanged=JSON.stringify(stats.market)!==JSON.stringify(playerSummary?.market)||JSON.stringify(stats.availability?.inventory)!==JSON.stringify(playerSummary?.availability?.inventory);
        const estateChanged=JSON.stringify(stats.estate)!==JSON.stringify(playerSummary?.estate)||JSON.stringify(stats.home)!==JSON.stringify(playerSummary?.home);
        const previousProfile=playerSummary?.profile;playerSummary=stats;
        if(activeTab==='You'){
          if(marketChanged||estateChanged)show(activeTab);
          else if(avatarsChanged||JSON.stringify(stats.profile)!==JSON.stringify(previousProfile)){
            const dashboard=document.querySelector('.character-dashboard');
            if(dashboard)dashboard.replaceWith(characterDashboard());else show(activeTab);
          }
        }
        if((marketChanged||estateChanged)&&activeTab==='Market')show(activeTab);
        if(activeTab==='Jobs'&&previousProfile?.job!==stats.profile.job)show(activeTab);
        if(!stats.stale&&Array.isArray(stats.estate?.properties)){
          portfolio=new Map(stats.estate.properties.map(p=>[p.id,p]));portfolioCap=stats.estate.cap;
        }
        if(estateChanged&&['Home','Alerts'].includes(activeTab))show(activeTab);
        if(!stats.stale&&stats.availability?.district===district&&Array.isArray(stats.people)){
          const next=stats.people.filter(p=>typeof p.name==='string');
          if(avatarsChanged||JSON.stringify(next)!==JSON.stringify(present)){present=next;if(activeTab==='People')show(activeTab);}
        }
      }
      else if(stats?.off){if(playerSummary?.profile&&!playerSummary.stale){playerSummary={...playerSummary,stale:true};rerun=true;}else playerSummary=null;}
      else if(playerSummary?.profile)playerSummary={...playerSummary,stale:true};
      if(!playerSummary?.profile&&stats?.error)$('status').textContent='@'+seat.username+' · player stats unavailable';
      renderPlayerSummary();lock();

    }
  } catch(error) { console.warn('[dayzview panel]',error); }
  finally{refreshing=false;if(rerun){rerun=false;requestRefresh();}}
}
let refreshTimer;
function requestRefresh(){if(refreshTimer)return;refreshTimer=setTimeout(()=>{refreshTimer=null;refresh();},70);}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.tab){show(b.dataset.tab,true);if(seat){const query=b.dataset.tab==='Jobs'&&!boardLoaded?'?hustle':b.dataset.tab==='People'&&!present?'?look':b.dataset.tab==='Home'?'?properties':null;if(query)void run(query,false);}return;}
  if(!b.dataset.cmd||!seat||b.disabled)return;
  b.disabled=true;await run('?'+b.dataset.cmd);if(activeTab==='Jobs'&&b.dataset.cmd.startsWith('go '))requestRefresh();lock();
});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='session'||area==='local'&&(changes.enabled||changes.serverUrl||changes.botEnabled||changes.prefix))requestRefresh();});
chrome.tabs.onActivated.addListener(requestRefresh);
chrome.tabs.onUpdated.addListener((id,change)=>{if(id===tabId&&change.url)requestRefresh();});
setInterval(requestRefresh,5000);
hud();show(activeTab);requestRefresh();

$('game-setup-form')?.addEventListener('submit',async e=>{
  e.preventDefault();const status=$('game-setup-status'),button=e.target.querySelector('button');
  let url;try{url=new URL($('game-server').value.trim());}catch{status.textContent='Enter a valid server URL.';return;}
  if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))){status.textContent='Use an HTTPS server URL (or local HTTP), without credentials or query parameters.';return;}
  button.disabled=true;
  try{
    if(!await chrome.permissions.request({origins:[url.protocol+'//'+url.hostname+'/*']})){status.textContent='Server access not granted.';return;}
    const base=url.href.replace(/\/+$/,'');status.textContent='Checking server…';
    const response=await fetch(base+'/v1/health',{signal:AbortSignal.timeout(10000)});
    if(!response.ok||!(await response.json()).ok)throw new Error('Server not reachable');
    await chrome.storage.local.set({serverUrl:base});status.textContent='Connected. Open or refresh your room.';requestRefresh();
  }catch{status.textContent='No game server answered. Check the address and try again.';}
  finally{button.disabled=false;}
});
