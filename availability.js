// Conservative client-side hints only; the server revalidates all actions.
// Unknown/old server metadata does not invent restrictions.
(() => {
  'use strict';
  function reason(cmd,{summary,district,items=[],jobs=[],properties=[],districts=[],portfolio,stock,missions=[],commands=[],now=Date.now()}={}){
    const p=summary?.profile,a=summary?.availability,r=a?.rules??{};
    const match=commands.flatMap(c=>c.aliases.map(alias=>({c,alias}))).sort((x,y)=>y.alias.length-x.alias.length).find(x=>cmd===x.alias||cmd.startsWith(x.alias+' '));
    const action=match?.c.name;
    const [verb]=cmd.split(' '),rest=cmd.slice(verb.length).trim().replaceAll('"','');
    const args=[...(match?cmd.slice(match.alias.length).trim():cmd.slice(verb.length).trim()).matchAll(/"([^"]*)"|(\S+)/g)];
    const tokens=args.map(m=>m[1]??m[2]);
    let quantity=1;
    if(match?.c.parameters?.quantity?.optional&&tokens.length>=Object.keys(match.c.parameters).length&&(action!=='market.sell'||/^\d+(?:\.\d+)?$/.test(tokens.at(-2)??''))&&args.at(-1)?.[1]===undefined&&/^\d+$/.test(tokens.at(-1)))quantity=Number(tokens.pop());
    const arg=tokens.join(' ').toLowerCase();
    const carried=a?.inventory??[],home=summary?.home;
    const vaults=home?.vaults??(home?.home?[{...home.home,items:home.home.valuables??[]}]:[]);
    const vault=vaults.flatMap(v=>v.items??[]),allItems=[...carried,...vault];
    const slotOf=i=>i.slot??items.find(x=>x.key===i.key)?.meta?.slot;
    const luxuryOf=i=>i.valuable??items.find(x=>x.key===i.key)?.meta?.valuable;
    const countSlot=slot=>carried.filter(i=>slotOf(i)===slot).reduce((n,i)=>n+(i.quantity??1),0);
    const combatCapacity=home?.carrier?.combatCapacity??2;
    const combatMessage=slot=>combatCapacity===1?'Equip a carrier to carry a reserve '+(slot==='weapon'?'weapon':'defence item'):'Bag holds two '+(slot==='weapon'?'weapons':'defence items');
    const vaultFull=Array.isArray(home?.vaults)&&vaults.length>0&&vaults.every(v=>v.used>=v.capacity);
    const held=key=>allItems.find(i=>i.key===key||i.name.toLowerCase()===key.toLowerCase())?.quantity??0;
    const capacity=(item,qty=1)=>{
      const m=item?.meta??{};if(!a||!summary?.home)return '';
      if(m.valuable&&!summary.home.home&&(home.carrier?.luxuryUsed??carried.filter(luxuryOf).length)+qty>1)return 'Bag holds one luxury item without a home';
      if(m.valuable&&summary.home.home&&vaultFull&&(home.carrier?.used??0)>=(home.carrier?.capacity??0))return 'All property vaults are full';
      if(['weapon','armour'].includes(m.slot)&&countSlot(m.slot)+qty>combatCapacity)return combatMessage(m.slot);
      return '';
    };
    if(!p||summary.stale)return '';
    if(action==='player.join'||verb==='join')return 'Character already exists';
    if(match?.c.allowedStates&&p.status&&!match.c.allowedStates.includes(p.status))return p.status==='jailed'?'In jail':p.status==='hospitalized'?'Recovering in hospital':'Unavailable in current state';
    if(a&&action){const seconds=a.cooldowns?.[action];if(!(action==='city.travel'&&a.hasVehicle)&&seconds>0&&seconds*1000>now-summary.updatedAt)return 'Cooldown active';}
    if(verb==='go'||verb==='travel')return arg===district||districts.some(d=>d.slug===district&&(String(d.shortcut)===arg||d.name.toLowerCase()===arg))?'Already here':'';
    if(verb==='deposit'||verb==='withdraw'||action==='bank.deposit'||action==='bank.withdraw'){const money=action==='bank.withdraw'||verb==='withdraw'?p.bank:p.wallet;return Number(arg)>money?'Insufficient funds':'';}
    if(cmd==='bail')return p.court?'Awaiting court':!p.jail?'Not jailed':p.jail.remainingSeconds>0&&p.jail.bailCost>Math.max(p.bank,p.wallet??0)?'Insufficient funds':'';
    const job=jobs.find(j=>j.key===arg||j.title?.toLowerCase()===arg);
    if(verb==='apply'&&job){if(p.level<job.level)return 'Requires level '+job.level;if(a?.jobKey===job.key)return 'Already employed here';if(job.type==='police'&&a?.contraband)return 'Holding contraband';}
    if(cmd==='work'||cmd==='quit'){if(a&&!a.jobKey)return 'No active job';if(cmd==='work'&&a?.career==='dealer')return 'Dealers earn through trade';}
    if(verb==='campaign'&&a?.jobKey!=='politician'&&a)return 'Councillors only';
    if((verb==='campaign'||verb==='vote')&&p.level<2)return 'Requires level 2';
    if(cmd==='licence'||cmd==='license'){if(p.level<4)return 'Requires level 4';if(p.wanted)return 'Wanted by police';if(district&&district!=='downtown')return 'Visit the station';if(a?.licence)return 'Already licensed';if(r.licenceCost>p.wallet)return 'Insufficient funds';}
    if(['fight','mug','steal','heist'].includes(verb)&&a?.officer)return 'Officers cannot do this';
    if(verb==='fight'&&p.health<20)return 'Health too low';
    if(['search','cases','investigate','patrol','arrest'].includes(verb)&&a&&!a.officer)return 'Police only';
    if(verb==='heist'&&a){if(['plan','join','go'].includes(rest)&&!a.atBank)return 'Visit the bank';if(!['plan','join','go'].includes(rest)&&p.level<(r.homeRaidMinLevel??2))return 'Requires level '+(r.homeRaidMinLevel??2);if(a.cooldowns?.heist*1000>now-summary.updatedAt)return 'Cooldown active';if(rest==='go'&&!a.heistLeader)return 'Only the planner can start';if(rest==='plan'&&a.heistLeader!==null)return 'Heist already planned';if(rest==='join'&&a.heistLeader===null)return 'No heist planned';if(rest==='join'&&a.heistJoined)return 'Already joined';}
    if(verb==='train'&&a){if(r.academyDistrict&&district!==r.academyDistrict)return 'Visit the academy';if(r.trainingCost>p.wallet)return 'Insufficient funds';}
    if((verb==='deal'||verb==='plant'||/^grow (?:start|plant|harvest)\b/.test(cmd)||/^harvest\b/.test(cmd)||/^stash put\b/.test(cmd))&&a){if(r.substancesEnabled===false&&verb!=='stash')return 'Production disabled';if(/^stash put/.test(cmd)&&a.career!=='dealer')return 'Dealers only';if(a.officer&&verb!=='stash')return 'Police cannot do this';}
    if((verb==='plant'||/^grow (?:start|plant)\b/.test(cmd))&&a&&!a.atGrow)return 'Visit the grow shop';
    if((verb==='plant'||/^grow plant\b/.test(cmd))&&a&&held('seeds')<(Number(arg)||1))return 'Not enough seeds';
    if(verb==='crew'&&a){if(rest.startsWith('create')&&p.crew&&p.crew!=='no crew')return 'Already in a crew';if(rest.startsWith('create')&&r.crewCreateCost>p.wallet)return 'Insufficient funds';if(/^(leave|kick|invite|donate|withdraw)\b/.test(rest)&&(!p.crew||p.crew==='no crew'))return 'Not in a crew';}
    if(verb==='property'&&/^(buy|sell) /.test(rest)){const [what,id]=rest.split(' '),d=properties.find(x=>x.id===Number(id)),live=portfolio?.get(Number(id));if(what==='buy'&&d){if(d.active===false)return 'Not for sale';if(live?.owned)return 'Already owned';if(p.level<d.level)return 'Requires level '+d.level;if((live?.price??d.price)>p.bank)return 'Insufficient bank funds';}if(what==='sell'&&live&&!live.owned)return 'Not owned';if(what==='sell'&&live?.valuables)return 'Sell or move vault valuables first';if(what==='sell'&&live?.home&&portfolio&&[...portfolio.values()].filter(x=>x.owned).length===1&&(home?.carrier?.luxuryUsed??carried.filter(luxuryOf).length)>1)return 'Sell spare luxury items before selling your last home';if(what==='sell'&&live?.owned&&live.mortgage>live.resale+(live.pending??0)+(live.vault??0)+p.bank)return 'Insufficient funds to settle loan';}
    if(verb==='property'&&/^(mortgage|pay) /.test(rest)){const [what,id,amount]=rest.split(' '),d=properties.find(x=>x.id===Number(id)),live=portfolio?.get(Number(id));if(what==='mortgage'&&d){if(d.active===false)return 'Not for sale';if(live?.owned)return 'Already owned';if(p.level<d.level)return 'Requires level '+d.level;if(live?.down>p.bank)return 'Insufficient bank funds';}if(what==='pay'&&live){if(!live.owned)return 'Not owned';if(!live.mortgage)return 'No mortgage';if(Math.min(live.mortgage,Number(amount))>p.bank)return 'Insufficient bank funds';}}
    if(verb==='home'&&/^\d+$/.test(rest)&&portfolio){const live=portfolio.get(Number(rest));if(!live?.owned)return 'Not owned';if(live.home)return 'Current base';}
    if(['home alarm','home police','home patrol'].includes(cmd)&&summary.home){
      const home=summary.home.home,security=home?.security;if(!home)return 'No home base';
      if(security){if(cmd==='home alarm'){if(security.alarm)return 'Alarm already installed';if(security.alarmCost>p.bank)return 'Insufficient bank funds';}
      else {if(security.patrolUntil&&Date.parse(security.patrolUntil)>now)return 'Police detail active';if(security.patrolCost>p.bank)return 'Insufficient bank funds';}}
      if(p.status&&p.status!=='active')return 'Unavailable in current state';
    }
    if(cmd==='gym'&&a){if(district!=='downtown')return 'Visit Downtown gym';if(p.wallet<(r.gymCost??15))return 'Insufficient funds';}
    if(/^car buy /.test(cmd)&&summary.home?.garage){const g=summary.home.garage,v=g.catalog.find(x=>x.key===arg||String(x.code)===arg);if(!g.home)return 'Own a home first';if(g.shop?.district!==district)return 'Visit Motor Row';if(v&&g.owned.some(x=>x.key===v.key))return 'Already owned';if(v&&v.stock===0)return 'Out of stock';if(v&&p.level<v.level)return 'Requires level '+v.level;if(v&&p.bank<v.price)return 'Insufficient bank funds';}
    if(/^property sell /.test(cmd)&&summary.home?.garage?.owned.some(v=>String(v.propertyCode)===rest.split(' ')[1]))return 'Move or sell parked cars first';
    if(cmd==='home go'&&summary.home){if(!summary.home.home)return 'No home base';if(summary.home.home.here)return 'Already home';}
    if(verb==='vault'&&/^(deposit|withdraw) /.test(rest)&&summary.home){const home=summary.home.home;if(!home)return 'No home base';if(!home.here)return 'Travel home';const [action,amount]=rest.split(' ');if(Number(amount)>(action==='deposit'?p.wallet:home.vault))return 'Insufficient funds';}
    if(/^vault (store|take) /.test(cmd)&&summary.home){
      if(!home.home)return 'No home base';
      const [op,...parts]=rest.split(' '),key=parts.join(' ').replace(/^#/,'').toLowerCase();
      const matches=i=>i.key===key||String(i.code)===key||i.name.toLowerCase()===key;
      const bagItem=carried.find(matches),stored=vault.find(matches),source=vaults.find(v=>v.items?.some(matches));
      if(op==='store'){
        if(!vaults.some(v=>v.here))return 'Travel home';
        if(!bagItem)return 'Not in your bag';
        if(!luxuryOf(bagItem)&&!['weapon','armour'].includes(slotOf(bagItem)))return 'Only luxury, weapons or defence';
        if(bagItem.equipped)return 'Unequip first';if(bagItem.saleCode)return 'Item is on sale';if(stored)return 'Already in vault';
        if(vaultFull)return 'All property vaults are full';
      }else{
        if(!stored)return 'Not in vault';
        if(!source?.here)return 'Travel home';
        if(bagItem)return 'Already carrying this item';if(stored.saleCode)return 'Item is on sale';
        if(['weapon','armour'].includes(slotOf(stored))){if(countSlot(slotOf(stored))>=combatCapacity)return combatMessage(slotOf(stored));}
        else if(home.carrier&&home.carrier.used>=home.carrier.capacity)return 'Equip a carrier with spare room';
      }
    }
    if(verb==='unequip'&&summary.home?.gear?.items){if(!summary.home.gear.items.some(i=>i.equipped&&[i.slot,i.key,String(i.code),i.name.toLowerCase()].includes(arg.replace(/^#/,''))))return 'Not equipped';}
    if(cmd==='property collect'&&portfolio&&![...portfolio.values()].some(x=>x.pending>0))return 'No rent ready';
    if(['hustle.quick','hustle.accept'].includes(action)||verb==='gig'||verb==='accept'){if(a&&a.activeMissions>=r.maxActiveMissions&&!missions.some(m=>m.code===Number(arg)&&m.accepted))return 'Finish your current gig first';}
    if(action==='market.sell'||verb==='sell'){if(district&&district!=='downtown')return 'Visit Street Market';const key=tokens.slice(0,-1).join(' ').replace(/^#/,'');const i=allItems.find(i=>i.key===key||String(i.code)===key||i.name.toLowerCase()===key.toLowerCase());if(a&&!i)return 'Not in your inventory or vault';if(i&&quantity>i.quantity)return 'Not enough in inventory';if(i?.saleCode)return 'Already on sale';if(i&&summary.home?.gear?.items?.some(g=>g.key===i.key&&g.equipped))return 'Unequip before listing';}
    if(action==='market.take'||/^market take /.test(cmd)){if(district&&district!=='downtown')return 'Visit Street Market';const cap=tokens.length>1&&/^\d+(?:\.\d+)?$/.test(tokens.at(-1))?Number(tokens.at(-1)):Infinity;const key=(cap===Infinity?tokens:tokens.slice(0,-1)).join(' ').replace(/^#/,'');const item=items.find(i=>i.key===key||String(i.shortcut)===key||i.name.toLowerCase()===key.toLowerCase());if(a&&item?.meta?.slot&&held(item.key))return 'Already own this item';if(capacity(item))return capacity(item);if(item?.meta?.level>p.level)return 'Requires level '+item.meta.level;const offers=summary.market?.listings?.filter(l=>!l.mine&&(l.key===key||l.key===item?.key)&&l.price<=cap);if(offers?.length&&Math.min(...offers.map(o=>o.price))>p.wallet)return 'Insufficient wallet funds';}
    if(action==='market.buy'||/^market buy /.test(cmd)){const listing=summary.market?.listings?.find(l=>l.code===Number(tokens.at(-1)));if(district&&district!=='downtown')return 'Visit Street Market';if(listing?.mine)return 'Your listing';const item=items.find(i=>i.key===listing?.key);if(a&&item?.meta?.slot&&held(item.key))return 'Already own this item';if(capacity(item))return capacity(item);if(item?.meta?.level>p.level)return 'Requires level '+item.meta.level;if(listing&&listing.price>p.wallet)return 'Insufficient wallet funds';}
    if(['buy','pawn','equip','repair','use','deal','treat'].includes(verb)||action==='hospital.treat'){
      const i=items.find(i=>i.key===arg||i.name.toLowerCase()===arg||String(i.shortcut)===arg);
      if(i){const m=i.meta??{},n=held(i.key),offers=(a?.district===district&&Array.isArray(a.goods)?a.goods:stock?.district===district?stock.goods:[])?.filter(g=>g.key===i.key)??[],available=offers.filter(g=>g.stock>=quantity);
        const knownStock=(a?.district===district&&Array.isArray(a.goods))||stock?.district===district;
        if(verb==='buy'){if(knownStock&&!offers.length)return 'Not sold here';if(knownStock&&!available.length)return 'Out of stock';if(p.level<(m.level??1))return 'Requires level '+m.level;if(a?.officer&&(m.illegal||m.licence))return 'Officers cannot purchase this';if(a?.officer&&m.growSeed)return 'Police cannot do this';if(m.vehicle)return 'Buy at Motor Row';if(r.substancesEnabled===false&&(m.substance||m.growSeed))return 'Disabled in this city';if(a&&m.slot&&n+quantity>1)return 'Already owned';if(capacity(i,quantity))return capacity(i,quantity);if(a&&m.substance&&a.carried+quantity>r.carryLimit)return 'Inventory full';if(available.length&&Math.min(...available.map(g=>g.price))*quantity>p.wallet)return 'Insufficient wallet funds';}
        else if(a&&n<quantity)return 'Not enough in inventory';
        const reservation=allItems.find(x=>x.key===i.key);if(verb!=='buy'&&reservation?.saleCode&&(['equip','repair'].includes(verb)||n-quantity<(reservation.saleQuantity??1)))return 'Item is on sale';
        if(verb==='pawn'&&district!=='downtown'&&district!=='docks'&&knownStock&&!offers.length)return 'Visit Diamond Pawn or Street Market';
        if(verb==='pawn'&&reservation?.equipped)return 'Unequip before pawning';
        if(verb==='pawn'&&(m.illegal||m.substance||m.growSeed))return 'Not pawnable';
        if(['equip','repair'].includes(verb)&&!m.slot)return 'Not equipment';
        if(verb==='use'&&!m.heal&&!m.substance&&!m.energyDrink)return 'Not usable';
        if(verb==='equip'&&reservation?.equipped)return 'Already equipped';
        if(verb==='equip'&&vault.some(x=>x.key===i.key)&&['weapon','armour'].includes(m.slot)&&countSlot(m.slot)>=combatCapacity&&!carried.some(x=>slotOf(x)===m.slot&&x.equipped))return 'Store a carried item first';
        if(verb==='repair'&&vault.some(x=>x.key===i.key)&&!carried.some(x=>x.key===i.key))return 'Retrieve or equip first';
        if(verb==='equip'&&reservation?.condition===0)return 'Repair broken gear first';
        if(verb==='use'&&m.heal&&!m.energyDrink&&!m.substance&&p.health>=(p.maxHealth??100))return 'Already at full health';
        if(verb==='equip'&&p.level<(m.level??1))return 'Requires level '+m.level;
        if(verb==='use'&&m.substance&&r.substancesEnabled===false)return 'Disabled in this city';
        if(verb==='use'&&m.substance&&a?.officer&&m.illegal)return 'Officers cannot use this';
        if(verb==='use'&&(m.substance||m.energyDrink)&&a?.effect?.blocked)return 'Effect still active';
        if(verb==='use'&&m.energyDrink&&p.health>=Math.floor((p.maxHealth??100)*1.2))return 'Energy reserve full';
        if(verb==='treat'||action==='hospital.treat'){if(!p.hospital)return 'Not hospitalized';if(!['clinic-wrap','medkit'].includes(i.key))return 'Not a medical item';if(p.hospital.treatment_used)return 'Treatment already used';}
      }
    }
    return '';
  }
  const api={reason};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.DZVAvailability=api;
})();
