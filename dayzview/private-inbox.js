// Custom-view inbox. The conversation, unread counts, and drafts are local
// to this room session. The UI never calls the game command dispatcher.
(() => {
  'use strict';
  const ctx=window.__SUI_CTX, {el,users,pm}=ctx;
  const countText=n=>n>99?'99+':String(n);
  const button=(icon,label,cls)=>ctx.iconButton(icon,label,cls);
  const badge=()=>{const b=el('span','pm-count');b.hidden=true;b.setAttribute('aria-hidden','true');return b;};
  function setBadge(b,n){b.hidden=!n;b.textContent=n?countText(n):'';}
  const time=at=>new Date(at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
  const person=h=>users.get(h);
  ctx.buildPrivateInbox=({reveal,isVisible,minimize=()=>{}})=>{
    const wrap=el('section','private-wrap sidebar-section');wrap.dataset.section='private';
    const inbox=button('inbox','Private messages','inbox-button');const totalBadge=badge();inbox.append(totalBadge);
    const rail=el('div','private-rail');rail.setAttribute('aria-label','Private conversation shortcuts');

    const listView=el('div','pm-list-view');
    const header=el('div','pm-header');
    const heading=el('b','','Inbox');
    const newButton=button('plus','New private message','pm-new');
    newButton.append(el('span','','New message'));
    newButton.setAttribute('aria-expanded','false');
    const collapseList=button('chevron-left','Collapse sidebar','ibtn sm');collapseList.onclick=minimize;
    const headerActions=el('div','pm-header-actions');headerActions.append(newButton,collapseList);
    header.append(heading,headerActions);
    const list=el('div','pm-list');list.setAttribute('aria-label','Conversations');
    const empty=el('div','pm-empty','No conversations yet.');
    const picker=el('div','pm-picker');picker.hidden=true;
    const search=el('input','field pm-search');search.type='search';search.placeholder='Find someone…';search.autocomplete='off';search.setAttribute('aria-label','Find a recipient');
    const candidates=el('div','pm-candidates');
    picker.append(search,candidates);
    listView.append(header,picker,list,empty);

    const conversation=el('div','pm-conversation');conversation.hidden=true;
    const conversationHead=el('div','pm-conversation-head');
    const back=button('arrow-left','Back to inbox','ibtn sm');
    const personAvatar=el('span','pm-person-avatar');
    const identity=el('div','pm-identity'), name=el('b',''), presence=el('small','');
    identity.append(name,presence);
    const collapseThread=button('chevron-left','Collapse sidebar','ibtn sm');collapseThread.onclick=minimize;
    conversationHead.append(back,personAvatar,identity,collapseThread);
    const messages=el('div','pm-messages');messages.setAttribute('role','log');messages.setAttribute('aria-label','Private conversation');messages.setAttribute('aria-live','off');
    const form=el('form','pm-compose');
    const input=el('textarea','pm-input');input.rows=2;input.maxLength=pm.limit();input.placeholder='Private message…';input.setAttribute('aria-label','Private message');
    const send=button('send','Send private message','pm-send');send.type='submit';
    const status=el('div','pm-status');status.setAttribute('role','status');
    form.append(input,send,status);conversation.append(conversationHead,messages,form);
    wrap.append(listView,conversation);

    let renderedHandle=null,renderedRevision=-1,renderedAvatar='',renderedOnline=null;
    let pickerOpen=false;
    const listEntries=new Map(), railEntries=new Map();
    const shortcutOverflow=el('button','pm-overflow');shortcutOverflow.type='button';
    const closePicker=()=>{pickerOpen=false;picker.hidden=true;newButton.setAttribute('aria-expanded','false');empty.hidden=pm.threads.size!==0;};
    const avatarKey=(t)=>[t.name,t.peer?.username,t.peer?.avatar].join('|');
    function openInbox(){closePicker();pm.select(null);reveal();refreshVisibility();}
    function openThread(handle,focus=true){
      if(!pm.select(handle))return;
      closePicker();reveal();refreshVisibility();messages.scrollTop=messages.scrollHeight;
      if(focus&&!input.disabled)input.focus({preventScroll:true});
    }
    inbox.onclick=openInbox;back.onclick=()=>{pm.select(null);closePicker();newButton.focus({preventScroll:true});};
    shortcutOverflow.onclick=openInbox;
    const pick=()=>{
      const q=search.value.trim().toLowerCase();
      const matches=[...users.entries()].filter(([h])=>String(h)!==String(ctx.selfHandle)&&pm.online(h)&&ctx.selfHandle!=null)
        .map(([h,u])=>({h,name:String(u.nick||u.username||h),u}))
        .filter(x=>!q||x.name.toLowerCase().includes(q)||String(x.u.username??'').toLowerCase().includes(q))
        .sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'}));
      candidates.replaceChildren();
      if(!matches.length){candidates.append(el('div','pm-empty',q?'No matching people.':'No available recipients.'));return;}
      for(const {h,name:n,u} of matches){
        const row=el('button','pm-candidate');row.type='button';
        row.append(ctx.createAvatar(n,u,'pm-avatar'),el('span','',n));
        row.onclick=()=>openThread(h);candidates.append(row);
      }
    };
    newButton.onclick=()=>{
      if(pickerOpen){closePicker();return;}
      pickerOpen=true;picker.hidden=false;newButton.setAttribute('aria-expanded','true');search.value='';empty.hidden=true;
      pick();search.focus({preventScroll:true});
    };
    search.addEventListener('input',pick);
    search.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closePicker();newButton.focus();}else if(e.key==='Enter'){e.preventDefault();candidates.querySelector('button')?.click();}});

    function makeEntry(t,short){
      const open=el('button',short?'pm-shortcut':'pm-thread');open.type='button';open.dataset.handle=t.handle;
      const item=short?open:el('div','pm-thread-row');
      const holder=el('span','pm-avatar-wrap'), unread=badge();holder.append(unread);open.append(holder);
      let nameNode,preview,close;
      if(!short){
        const info=el('span','pm-thread-info');nameNode=el('b','');preview=el('small','');info.append(nameNode,preview);open.append(info,el('small','pm-thread-time'));
        close=button('x','Remove conversation','pm-thread-close');close.type='button';
        close.onclick=()=>{pm.close(t.handle);(list.querySelector('.pm-thread')??newButton).focus({preventScroll:true});};
        item.append(open,close);
      }
      open.onclick=()=>openThread(t.handle);
      return {item,open,close,holder,unread,nameNode,preview,key:null};
    }
    function updateEntry(row,t,short){
      const key=avatarKey(t);
      if(key!==row.key){row.holder.replaceChildren(ctx.createAvatar(t.name,t.peer,'pm-avatar'),row.unread);row.key=key;}
      setBadge(row.unread,t.unread);
      row.open.classList.toggle('unread',!!t.unread);
      row.open.classList.toggle('selected',pm.active===t.handle);
      ctx.setLabel(row.open,'Open conversation with '+t.name+(t.unread?', '+t.unread+' unread':''));
      row.open.classList.toggle('offline',!pm.online(t.handle));
      if(!short){
        const last=t.messages.at(-1);
        ctx.setLabel(row.close,'Remove conversation with '+t.name);
        row.nameNode.textContent=t.name;
        row.preview.textContent=last?(last.out?'You: ':'')+last.text:pm.online(t.handle)?'New conversation':'Offline';
        row.open.querySelector('.pm-thread-time').textContent=last?time(last.at):'';
      }
    }
    function syncEntries(entries,container,threads,short){
      const keep=new Set(threads.map(t=>t.handle));
      for(const [h,row] of entries)if(!keep.has(h)){row.item.remove();entries.delete(h);}
      threads.forEach((t,i)=>{
        let row=entries.get(t.handle);if(!row){row=makeEntry(t,short);entries.set(t.handle,row);}
        updateEntry(row,t,short);
        if(container.children[i]!==row.item)container.insertBefore(row.item,container.children[i]??null);
      });
    }
    function renderConversation(t){
      const key=avatarKey(t), h=t.handle, changed=h!==renderedHandle;
      if(key!==renderedAvatar){personAvatar.replaceChildren(ctx.createAvatar(t.name,t.peer,'pm-avatar'));renderedAvatar=key;}
      name.textContent=t.name;
      const connected=ctx.roomSocket?.readyState===1;
      const canSend=connected&&pm.online(h)&&pm.enabled();
      presence.textContent=!connected?'Room disconnected':!pm.online(h)?'Offline':!pm.enabled()?'PMs disabled':'Online';
      presence.classList.toggle('online',canSend);
      if(changed){
        input.value=pm.drafts.get(h)??'';status.textContent='';renderedRevision=-1;renderedOnline=null;
      }
      if(canSend!==renderedOnline){input.disabled=!canSend;send.disabled=!canSend;renderedOnline=canSend;status.textContent=canSend?'':!connected?'Reconnect to send messages.':!pm.enabled()?'Enable PMs in native client settings.':'This person is offline.';}
      input.maxLength=pm.limit();
      if(renderedRevision!==t.revision){
        const stick=changed||messages.scrollHeight-messages.scrollTop-messages.clientHeight<50;
        messages.replaceChildren();
        if(!t.messages.length)messages.append(el('div','pm-empty pm-start','Start a private conversation with '+t.name+'.'));
        for(const m of t.messages){
          const row=el('div',m.out?'pm-line outgoing':'pm-line incoming');
          const bubble=el('div','pm-bubble'), text=el('div','pm-text',m.text), meta=el('small','pm-time',time(m.at));
          bubble.append(text);
          const sender=m.out?ctx.selfHandle:h;
          const profile={...person(String(sender)),...ctx.native?.member?.(sender)};
          if(/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(profile.backgroundcolor))bubble.style.setProperty('--sender-tint',profile.backgroundcolor);
          window.DZVChatLinks?.linkify?.(text);
          if(profile.messagetextcolor)text.style.color=profile.messagetextcolor;
          if(m.out)meta.title=m.confirmed?'Confirmed by room echo':'Sent to room socket';
          row.append(bubble,meta);messages.append(row);
        }
        if(stick)messages.scrollTop=messages.scrollHeight;
        renderedRevision=t.revision;
      }
      renderedHandle=h;
    }
    function render(){
      const threads=pm.list;
      setBadge(totalBadge,pm.total);
      inbox.classList.toggle('has-unread',pm.total>0);
      ctx.setLabel(inbox,'Private messages'+(pm.total?', '+pm.total+' unread':''));
      // At most six shortcuts, sorted unread-first then recent; overflow
      // opens the full inbox. Message bodies never appear on the rail.
      syncEntries(listEntries,list,threads,false);
      syncEntries(railEntries,rail,threads.slice(0,6),true);
      if(threads.length>6){shortcutOverflow.textContent='+'+(threads.length-6);ctx.setLabel(shortcutOverflow,'Open all '+threads.length+' conversations');rail.append(shortcutOverflow);}
      else shortcutOverflow.remove();
      empty.hidden=threads.length!==0||pickerOpen;
      const t=pm.current;
      conversation.hidden=!t;listView.hidden=!!t;
      if(t)renderConversation(t);
      else{renderedHandle=null;renderedRevision=-1;renderedAvatar='';messages.replaceChildren();input.value='';}
      ctx.emit('pm-count',pm.total);
    }
    let wasVisible=false;
    function refreshVisibility(){
      const visible=isVisible()&&!document.hidden&&!ctx.nativeView;
      messages.setAttribute('aria-live',visible&&pm.current?'polite':'off');
      pm.setVisible(visible);
      if(visible&&!wasVisible&&pm.current)messages.scrollTop=messages.scrollHeight;
      wasVisible=visible;
    }
    input.addEventListener('input',()=>{if(pm.active)pm.drafts.set(pm.active,input.value);status.textContent='';});
    const submit=()=>{
      const h=pm.active;if(!h)return;
      const result=pm.send(h,input.value);
      status.textContent=result.ok?'':result.error;
      if(result.ok){input.value='';messages.scrollTop=messages.scrollHeight;input.focus({preventScroll:true});}
    };
    form.addEventListener('submit',e=>{e.preventDefault();submit();});
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();e.stopPropagation();if(!input.disabled)submit();}});
    const offPrivate=ctx.subscribe('private',render);
    const offRoster=ctx.subscribe('roster',()=>{render();if(pickerOpen)pick();});
    const offNative=ctx.subscribe('nativeView',()=>{render();refreshVisibility();});
    ctx.listen(document,'visibilitychange',refreshVisibility);
    ctx.onCleanup(()=>{offPrivate();offRoster();offNative();listEntries.clear();railEntries.clear();});
    ctx.privateMessage=openThread;
    render();
    return {wrap,inbox,rail,refreshVisibility,openInbox,openThread,closePicker};
  };
})();
