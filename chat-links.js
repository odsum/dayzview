// Local URL classifier. Never fetch arbitrary URLs or treat a provider match
// as a safety guarantee. Shared images use the native Imgur link convention.
(function(root){
 'use strict';
 const clean=value=>String(value??'').trim().replace(/[.,!?;:)\]}]+$/,'');
 function classify(raw){
   let url;
   try{url=new URL(clean(raw));}catch{return null;}
   if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
   const host=url.hostname.toLowerCase();
   const base={href:url.href,host,label:host,kind:'unverified'};
   if(url.protocol!=='https:'||url.port)return base;
   if(['imgur.com','www.imgur.com','i.imgur.com'].includes(host)){
     const match=url.pathname.match(/^\/([a-z0-9]{5,12})(?:\.(jpe?g|png|gif|webp|avif))?\/?$/i);
     if(match)return {...base,kind:'image',label:'Imgur image',src:'https://i.imgur.com/'+match[1]+'t.'+(match[2]||'jpg')};
     const video=url.pathname.match(/^\/([a-z0-9]{5,12})\.mp4$/i);
     if(video)return {...base,kind:'image',label:'Imgur video',src:'https://i.imgur.com/'+video[1]+'t.jpg'};
     if(/^\/(?:a|gallery)\/[a-z0-9]+\/?$/i.test(url.pathname))return {...base,kind:'provider',label:'Imgur gallery'};
   }
   if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(host)){
     const id=host==='youtu.be'?url.pathname.split('/')[1]:url.pathname==='/watch'?url.searchParams.get('v'):url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
     if(/^[A-Za-z0-9_-]{11}$/.test(id||''))return {...base,kind:'youtube',label:'YouTube video',src:'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg'};
     if(url.pathname==='/playlist'&&/^[A-Za-z0-9_-]+$/.test(url.searchParams.get('list')||''))return {...base,kind:'provider',label:'YouTube playlist'};
     return {...base,kind:'provider',label:'YouTube'};
   }
   if(['open.spotify.com','www.open.spotify.com'].includes(host)){
     const type=url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|album|playlist|artist|episode|show)\/[a-zA-Z0-9]+\/?$/)?.[1];
     return {...base,kind:'spotify',label:'Spotify'+(type?' '+type:'')};
   }
   return base;
 }
 function matches(text){return String(text??'').matchAll(/https?:\/\/[^\s<>"'`]+|(?:^|(?<=\s))(?:www\.[a-z0-9.-]+|(?:(?:www|i)\.)?imgur\.com|youtu\.be|youtube\.com|open\.spotify\.com)\/[^\s<>"'`]+/gi);}
 function links(text){
   const seen=new Set(),result=[];
   for(const match of matches(text)){
     const raw=clean(match[0]),info=classify(/^https?:/i.test(raw)?raw:'https://'+raw);
     if(!info){if(/^https?:/i.test(raw)&&!seen.has(raw)){seen.add(raw);result.push({href:'',host:'Blocked or invalid URL',label:'Unverified link',kind:'unverified'});}if(result.length===3)break;continue;}
     if(seen.has(info.href))continue;
     seen.add(info.href);result.push(info);if(result.length===3)break;
   }
   return result;
 }
 // The room protocol transports text, not binary attachments. Only accepted
 // native media URLs are inserted by the image button; user sees the draft.
 function imageLink(raw){
   const value=clean(raw);
   const result=classify(/^https?:/i.test(value)?value:'https://'+value);
   return result&&(result.kind==='image'||result.label==='Imgur gallery')?result.href:null;
 }
 function bindWindow(anchor){
   anchor.addEventListener('click',event=>{
     if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
     const url=classify(anchor.href);
     if(!url)return;
     event.preventDefault();
     root.open(url.href,'_blank','popup=yes,width=1024,height=720,noopener,noreferrer');
   });
 }
 function linkify(node){
   const text=node.textContent;
   let end=0;
   const parts=[];
   for(const match of matches(text)){
     const raw=clean(match[0]);
     const url=classify(/^https?:/i.test(raw)?raw:'https://'+raw);
     if(!url)continue;
     const a=document.createElement('a');
     a.href=url.href;a.textContent=raw;a.target='_blank';a.rel='noopener noreferrer';
     a.title=url.kind==='unverified'?'Unverified link — '+url.host:url.host;
     bindWindow(a);
     parts.push(text.slice(end,match.index),a);
     end=match.index+raw.length;
   }
   if(end)node.replaceChildren(...parts,text.slice(end));
 }
 const api={classify,links,imageLink,bindWindow,linkify};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.DZVChatLinks=api;
})(typeof window==='object'?window:globalThis);
