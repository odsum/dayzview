// Native public composer adapter. In player mode, route known commands to the
// engine and ordinary public text through the existing room socket exactly once.
// Never intercept private composers or change WebSocket send methods.
(() => {
  'use strict';
  const fields='textarea,input[type="text"],input:not([type]),[contenteditable]:not([contenteditable="false"]),[role="textbox"]';
  const words=node=>['id','name','class','placeholder','aria-label','title','data-role','data-action'].map(k=>node?.getAttribute?.(k)??'').join(' ').toLowerCase();
  const compact=s=>s.replace(/[^a-z0-9]/g,'');
  const privateArea=s=>/(?:\bpm\b|\bdm\b|\bpvt\b|private.?message|privmsg|whisper|pvt.?msg|pm.?input|pm.?chat|pm.?box|pm.?window|direct.?message|chat.?private|private.?chat|login|sign.?in|password|youtube|search|topic|nickname|moderation|\breport\b|\bfeedback\b|\bsettings\b|\bsupport\b|\bban\b|\bkick\b|\breason\b)/i.test(s);
  const ancestry=node=>{const nodes=[];for(let p=node;p&&nodes.length<7;p=p.parentElement)nodes.push(p);return nodes;};
  function isPublicComposer(node){
    if(!node?.matches?.(fields)||node.disabled||node.readOnly||node.isContentEditable===false&&node.hasAttribute?.('contenteditable'))return false;
    // room.js uses the exact same #textarea for public and private conversations.
    if(node.id==='textarea'||node.getAttribute?.('id')==='textarea'){
      if(window.DZVNativeChat?.privateView())return false;
      if(window.DZVNativeChat?.publicLog())return true;
      if(document.querySelector?.('#chat-position>#back'))return false;
    }
    const own=words(node),line=ancestry(node);
    if(line.some(p=>privateArea(words(p))||p.matches?.('[role="dialog"],dialog')||p.getAttribute?.('aria-disabled')==='true'||p.tagName==='FIELDSET'&&p.disabled))return false;
    if(/(?:^|\s)(?:chat|message|msg|chatmsg|sendmsg|text)(?:\s|$)/.test(own)&&!/^\s*text\s*$/.test(own))return true;
    if(/(?:chat|message|msg)(?:input|box|field|text|composer|editor|send)|(?:input|send|type)(?:chat|message|msg)/.test(compact(own)))return true;
    // A generic field is accepted only in a positively identified public chat form/container.
    return line.slice(1).some(p=>/(?:chat|message|msg)(?:form|composer|input|box|panel|bar)/i.test(compact(words(p)))||/(?:^|\s)(?:chat|public-chat|room-chat|message-form)(?:\s|$)/i.test(words(p)));
  }
  function value(node){return typeof node?.value==='string'?node.value:node?.isContentEditable?node.textContent??'':'';}
  function clear(node){
    if(typeof node.value==='string')node.value='';
    else if(node.isContentEditable)node.textContent='';
    try{node.dispatchEvent(new Event('input',{bubbles:true}));}catch{}
  }
  function install({parse,handle,prepareChat,enabled=()=>true}){
    let lastField=null,blockedEnter=null,closed=false;
    const confirmedFields=new WeakSet();
    const targetField=e=>{
      const path=e.composedPath?.()??[e.target];
      return path.find(isPublicComposer)??null;
    };
    function consume(e,node){
      if(closed||!enabled()||!isPublicComposer(node))return false;
      const text=value(node).trim();
      if(!text)return false;
      const cmd=parse(text);
      if(cmd){
        confirmedFields.add(node);
        e.preventDefault();e.stopImmediatePropagation();clear(node);handle(cmd);return true;
      }
      // Let the site's built-in commands retain their native semantics.
      if(/^\/(?:help|device|clr|clear|roll)(?:\s|$)/i.test(text)||/^!(?:device|clr|clear|roll)(?:\s|$)/i.test(text))return false;
      // A generic text input is not sufficient proof of a public composer.
      // Require a message/chat identifier somewhere on it or its container.
      if(e.defaultPrevented||typeof prepareChat!=='function'||!confirmedFields.has(node)&&!(node.getAttribute?.('id')==='textarea'&&window.DZVNativeChat?.publicLog())&&!ancestry(node).some(p=>/(?:chat|message|msg)/i.test(words(p))))return false;
      const form=node.form??node.closest?.('form');
      if(form&&[...(form.querySelectorAll?.('button[type="submit"],input[type="submit"],button[data-action="send"]')??[])].some(b=>b.disabled||b.getAttribute?.('aria-disabled')==='true'))return false;
      const send=prepareChat(text,node);
      if(typeof send!=='function')return false;
      // Claim the user gesture before writing the frame. In particular, don't
      // also run the site's handler if direct send succeeds or throws.
      e.preventDefault();e.stopImmediatePropagation();
      try{if(send()===true)clear(node);}catch{}
      return true;
    }
    const focus=e=>{lastField=targetField(e);};
    const keydown=e=>{
      if(e.key==='Enter'&&!e.repeat)blockedEnter=null;
      if(e.key!=='Enter'||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.keyCode===229)return;
      const node=targetField(e);
      if(e.repeat&&blockedEnter===node&&node){e.preventDefault();e.stopImmediatePropagation();return;}
      if(consume(e,node))blockedEnter=node;
    };
    const keyup=e=>{
      if(e.key==='Enter'&&blockedEnter){const node=blockedEnter;blockedEnter=null;if(targetField(e)===node){e.preventDefault();e.stopImmediatePropagation();}}
    };
    const submit=e=>{
      const form=e.target;
      const candidates=[...(form?.querySelectorAll?.(fields)??[])].filter(isPublicComposer);
      const candidate=lastField?.form===form&&candidates.includes(lastField)?lastField:candidates.length===1?candidates[0]:null;
      consume(e,candidate);
    };
    const click=e=>{
      const button=e.target?.closest?.('button,input[type="submit"],[role="button"],[data-action="send"],[data-action="sendmsg"]');
      if(!button||button.disabled||button.getAttribute?.('aria-disabled')==='true'||ancestry(button).some(p=>privateArea(words(p))))return;
      const label=words(button)+' '+String(button.textContent??'').trim().toLowerCase();
      if(!/(?:\bsend\b|sendmsg|sendmessage|sendchat|chat.?send|message.?send)/i.test(label)&&button.type!=='submit')return;
      const form=button.form??button.closest?.('form');
      const formFields=form?[...(form.querySelectorAll?.(fields)??[])].filter(isPublicComposer):[];
      let candidate=formFields.includes(lastField)?lastField:formFields.length===1?formFields[0]:null;
      if(!candidate){
        // No guessed document-wide field: require a shared, identified chat container.
        for(const p of ancestry(button).slice(1,4)){
          if(!/(?:chat|message|msg)/i.test(words(p))||privateArea(words(p)))continue;
          const matches=[...(p.querySelectorAll?.(fields)??[])].filter(isPublicComposer);
          if(matches.length===1){candidate=matches[0];break;}
          if(lastField&&matches.includes(lastField)){candidate=lastField;break;}
        }
      }
      consume(e,candidate);
    };
    const keypress=e=>{if(e.key==='Enter'&&blockedEnter&&targetField(e)===blockedEnter){e.preventDefault();e.stopImmediatePropagation();}};
    const handlers={focusin:focus,keydown,keypress,keyup,submit,click};
    for(const [type,fn] of Object.entries(handlers))window.addEventListener(type,fn,true);
    return {
      found:()=>!!(lastField&&lastField.isConnected!==false)||[...(document.querySelectorAll?.(fields)??[])].some(isPublicComposer),
      destroy(){closed=true;for(const [type,fn] of Object.entries(handlers))window.removeEventListener(type,fn,true);}
    };
  }
  const api={isPublicComposer,install};
  if(typeof module!=='undefined')module.exports=api;else window.DZVNativeComposer=api;
})();
