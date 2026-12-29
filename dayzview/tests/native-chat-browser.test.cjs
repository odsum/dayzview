const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let chromium;
try{({chromium}=require('playwright'));}catch{}
const executable=process.env.DAYZVIEW_TEST_CHROMIUM||'';
const available=!!chromium&&(fs.existsSync(executable)||fs.existsSync(chromium.executablePath()));
test('native room markup: confirmed self-echo repair, native de-duplication, PM safety and early identity', {skip:!available}, async()=>{
  const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(executable)?executable:undefined,args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    // No external site, credentials, or requests. The fixture uses the public
    // envelope, shared textarea, log structure and keypress behavior of room.js.
    await page.route('https://fixture.test/**',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><div id="chat-position"><button id="back"></button></div><div id="chat"><div id="chat-content"></div></div><div class="privateMessages"></div><textarea id="textarea"></textarea>`}));
    await page.goto('https://fixture.test/room/alpha');
    await page.evaluate(()=>{
      window.sent=[];window.requests=[];window.nativeKeys=[];
      window.WebSocket=class FakeSocket extends EventTarget{
        constructor(){super();this.readyState=1;}send(data){sent.push(JSON.parse(data));}
        emit(data){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}));}
      };
      window.originalSend=WebSocket.prototype.send;
      window.addEventListener('message',e=>{
        const d=e.data;if(d?.dayzview==='bot-settings-request')window.postMessage({dayzview:'bot-settings',value:{prefix:'!',playerMode:true}},location.origin);
        if(d?.dayzview==='req'){
          requests.push(d);
          const res=d.op==='enter'?{city:'Alpha',joined:true,cursor:0}:d.op==='command'?{reply:{ok:true,text:'Private game result'}}:{cursor:0,events:[]};
          window.postMessage({dayzview:'res',id:d.id,res},location.origin);
        }
      });
    });
    for(const name of ['command-prefix.js','native-chat.js','native-composer.js','lite.js'])await page.addScriptTag({path:require.resolve('../'+name)});
    await page.evaluate(()=>{
      // Closure-private native state: no global StumbleChat, and wss only
      // assigned after construction. Joined arrives at once.
      const s=new WebSocket();window.wss=s;
      s.addEventListener('message',e=>{
        const m=JSON.parse(e.data);
        if(m.stumble!=='msg'||!window.renderNatively)return;
        const row=document.createElement('div');row.className='message noavatar';
        const label=document.createElement('span');label.className='nickname';label.textContent='Alice';
        const box=document.createElement('div');box.className='content';
        const value=document.createElement('span');value.className='message common';value.textContent=m.text;box.append(value);row.append(label,box);document.getElementById('chat-content').append(row);
      });
      document.querySelector('#textarea').addEventListener('keypress',e=>{
        if(e.key!=='Enter'||e.shiftKey)return;
        const field=e.target;nativeKeys.push(field.value);
        if(document.querySelector('#back').classList.contains('show'))s.send(JSON.stringify({stumble:'pvtmsg',handle:'other',text:field.value}));
        field.value='';
      });
      s.emit({stumble:'joined',self:{handle:7,username:'Alice',nick:'Alice',guest:0},userlist:[]});
    });
    await page.waitForFunction(()=>window.DZV_LITE.snapshot().connected);
    assert.equal(await page.evaluate(()=>window.StumbleChat),undefined);
    assert.equal(await page.evaluate(()=>WebSocket.prototype.send===originalSend),true);
    const input=page.locator('#textarea');
    const type=async text=>{await input.fill(text);await input.press('Enter');};
    const echo=async(text,handle='7',stumble='msg')=>page.evaluate(([text,handle,stumble])=>wss.emit({stumble,handle,text}),[text,handle,stumble]);
    const allRows=()=>page.locator('#chat-content .content > .message.common').allTextContents();
    await type('hello <room>');
    assert.deepEqual(await page.evaluate(()=>sent),[{stumble:'msg',text:'hello &lt;room&gt;'}]);
    assert.deepEqual(await allRows(),[],'no fake optimistic display');
    await echo('hello &lt;room&gt;','other');assert.deepEqual(await allRows(),[]);
    await echo('hello &lt;room&gt;','7','pvtmsg');assert.deepEqual(await allRows(),[]);
    await echo('hello &lt;room&gt;');
    await page.waitForFunction(()=>DZV_LITE.snapshot().chatRenderedFallback===1);
    assert.deepEqual(await allRows(),['hello <room>']);
    assert.equal(await page.locator('#chat-content room').count(),0,'safe text, not HTML');
    await page.evaluate(()=>window.renderNatively=true);
    await type('same');await type('same');await echo('same');await echo('same');
    await page.waitForFunction(()=>DZV_LITE.snapshot().chatNativeRendered===2);
    assert.deepEqual(await allRows(),['hello <room>','same','same']);
    await page.evaluate(()=>{window.renderNatively=false;document.querySelector('#back').classList.add('show');});
    assert.equal(await page.evaluate(()=>DZVNativeComposer.isPublicComposer(document.querySelector('#textarea'))),false);
    await type('!bank');assert.deepEqual(await page.evaluate(()=>sent.at(-1)),{stumble:'pvtmsg',handle:'other',text:'!bank'});
    assert.equal(await page.evaluate(()=>requests.filter(x=>x.op==='command').length),0);
    await page.evaluate(()=>document.querySelector('#back').classList.remove('show'));
    await type('!help');await page.waitForFunction(()=>DZV_LITE.snapshot().repliesSeen===1);
    assert.equal(await page.evaluate(()=>requests.filter(x=>x.op==='command').at(-1).payload.text),'?help');
    await type('/clear');assert.equal(await page.evaluate(()=>nativeKeys.at(-1)),'/clear');
    await type('echo while in PM');
    await page.evaluate(()=>document.querySelector('#back').classList.add('show'));
    await echo('echo while in PM');
    await page.waitForFunction(()=>DZV_LITE.snapshot().chatRenderSkipped===1);
    assert.deepEqual(await allRows(),['hello <room>','same','same']);
    const stats=await page.evaluate(()=>DZV_LITE.snapshot());
    assert.equal(stats.chatEchoed,4);assert.equal(stats.chatSent,4);
    assert.equal(stats.chatPending,0);
  }finally{await browser.close();}
});

test('native operator captures early joined, repairs only confirmed own public rows and routes real PMs', {skip:!available}, async()=>{
  const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(executable)?executable:undefined,args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    await page.route('https://fixture.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><div id="chat-position"><button id="back"></button></div><div id="chat"><div id="chat-content"></div></div><div class="privateMessages"></div><textarea id="textarea"></textarea>'}));
    await page.goto('https://fixture.test/room/alpha');
    await page.evaluate(()=>{
      window.sent=[];window.requests=[];window.renderNatively=false;
      window.WebSocket=class FakeSocket extends EventTarget{
        constructor(){super();this.readyState=1;this.bufferedAmount=0;}
        send(data){sent.push(JSON.parse(data));return 'site send';}
        emit(data){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}));}
      };
      window.originalConstructor=WebSocket;window.originalSend=WebSocket.prototype.send;
      window.addEventListener('message',e=>{
        const d=e.data;
        if(d?.dayzview==='bot-settings-request')window.postMessage({dayzview:'bot-settings',value:{prefix:'!',hostMode:true,acceptCommands:true,announce:false,publicNews:false,privateReplies:true}},location.origin);
        if(d?.dayzview==='req'){
          requests.push(d);
          const res=d.op==='bot-command'?{reply:{private:false,text:'Private command reply <safe>'}}:{cursor:0,events:[]};
          window.postMessage({dayzview:'res',id:d.id,res},location.origin);
        }
      });
    });
    for(const name of ['command-prefix.js','observer-mode.js','private-wire.js','bot-policy.js','native-chat.js','native-host.js','bot.js'])await page.addScriptTag({path:require.resolve('../'+name)});
    await page.evaluate(()=>{
      const s=new WebSocket();window.wss=s;
      s.addEventListener('message',e=>{
        const m=JSON.parse(e.data);if(m.stumble!=='msg'||!renderNatively)return;
        const row=document.createElement('div');row.className='message noavatar';
        row.innerHTML='<span class="nickname">Host</span><div class="content"><span class="message common"></span></div>';
        row.querySelector('.content .message').textContent=m.text;document.querySelector('#chat-content').append(row);
      });
      document.querySelector('#textarea').addEventListener('keypress',e=>{
        if(e.key!=='Enter'||e.shiftKey)return;
        e.preventDefault();const field=e.target;
        const msg=field.value.replace(/</g,'&lt;').replace(/>/g,'&gt;');
        s.send(JSON.stringify(document.querySelector('#back').classList.contains('show')?{stumble:'pvtmsg',handle:'2',text:msg}:{stumble:'msg',text:msg}));
        field.value='';
      });
      // No global StumbleChat and no delay before joined: ordinary site lifecycle.
      s.emit({stumble:'joined',self:{handle:1,username:'host',nick:'Host'},userlist:[{handle:2,username:'alice',nick:'Alice'},{handle:3,username:'bob',nick:'Bob'}]});
    });
    await page.waitForFunction(()=>DZV_BOT.snapshot().privateReady);
    const type=async text=>{await page.locator('#textarea').fill(text);await page.locator('#textarea').press('Enter');};
    const rows=()=>page.locator('#chat-content .content > .message.common').allTextContents();
    await type('hello <world>');assert.deepEqual(await page.evaluate(()=>sent),[{stumble:'msg',text:'hello &lt;world&gt;'}]);
    assert.deepEqual(await rows(),[]);
    await page.evaluate(()=>wss.emit({stumble:'msg',handle:1,text:'hello &lt;world&gt;'}));
    await page.waitForFunction(()=>DZV_BOT.snapshot().chatRenderedFallback===1);
    assert.deepEqual(await rows(),['hello <world>']);
    await page.evaluate(()=>window.renderNatively=true);
    await type('same');await page.evaluate(()=>wss.emit({stumble:'msg',handle:1,text:'same'}));
    await page.waitForFunction(()=>DZV_BOT.snapshot().chatNativeRendered===1);
    assert.deepEqual(await rows(),['hello <world>','same']);
    await page.evaluate(()=>{renderNatively=false;document.querySelector('#back').classList.add('show');});
    await type('hi private');assert.deepEqual(await page.evaluate(()=>sent.at(-1)),{stumble:'pvtmsg',handle:'2',text:'hi private'});
    await page.evaluate(()=>{
      wss.emit({stumble:'pvtmsg',fromHandle:1,toHandle:2,text:'!bank'});
      wss.emit({stumble:'pvtmsg',handle:2,toHandle:3,text:'!bank'});
      wss.emit({stumble:'pvtmsg',handle:2,text:'normal private conversation'});
      wss.emit({stumble:'pvtmsg',handle:2,text:'!look',messageId:'one'});
    });
    await page.waitForFunction(()=>sent.some(m=>m.stumble==='pvtmsg'&&m.text.includes('Private command reply')),{},{timeout:10000});
    assert.deepEqual(await page.evaluate(()=>sent.at(-1)),{stumble:'pvtmsg',handle:'2',text:'🎮 Private command reply &lt;safe&gt;'});
    assert.equal(await page.evaluate(()=>requests.filter(r=>r.op==='bot-command').length),1);
    assert.deepEqual(await rows(),['hello <world>','same']);
    await page.evaluate(()=>DZV_BOT.destroy());
    assert.equal(await page.evaluate(()=>WebSocket===originalConstructor&&wss.send===originalSend),true);
  }finally{await browser.close();}
});
