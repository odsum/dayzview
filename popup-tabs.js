'use strict';
for(const button of document.querySelectorAll('.popup-tabs button'))button.addEventListener('click',()=>{
  const selected=button.dataset.tab;
  for(const other of document.querySelectorAll('.popup-tabs button'))other.setAttribute('aria-pressed',String(other===button));
  for(const tab of ['settings','game'])document.getElementById(tab+'-tab').hidden=tab!==selected;
});
