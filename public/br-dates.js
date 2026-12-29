// Keep the original, named date/month control for ISO values, validation,
// calendar picking and existing application handlers. The visible editor is
// independent of the browser/OS locale and never contributes a FormData value.
const isMonth=kind=>kind==='month';
export function isoToBrazil(value,kind='date'){
 const m=String(value??'').match(isMonth(kind)?/^(\d{4})-(\d{2})$/:/^(\d{4})-(\d{2})-(\d{2})$/);
 return m?(isMonth(kind)?m[2]+'/'+m[1]:m[3]+'/'+m[2]+'/'+m[1]):'';
}
export function brazilToISO(value,kind='date'){
 const s=String(value??'').trim();
 if(!s)return '';
 const m=s.match(isMonth(kind)?/^(\d{2})\/(\d{4})$/:/^(\d{2})\/(\d{2})\/(\d{4})$/);
 if(!m)return null;
 const y=Number(m[isMonth(kind)?2:3]),month=Number(m[isMonth(kind)?1:2]),day=isMonth(kind)?1:Number(m[1]);
 if(y<1900||y>9999||month<1||month>12||day<1)return null;
 const leap=y%4===0&&(y%100!==0||y%400===0);
 if(day>[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1])return null;
 return isMonth(kind)?m[2]+'-'+m[1]:m[3]+'-'+m[2]+'-'+m[1];
}
export function maskBrazilDate(value,kind='date'){
 const s=String(value??'');
 // Pasting an ISO value is unambiguous; convert it to the displayed format.
 const canonical=isoToBrazil(s,kind);
 if(canonical)return canonical;
 const digits=s.replace(/\D/g,'');
 if(digits.length>(isMonth(kind)?6:8))return s;
 return isMonth(kind)?digits.replace(/^(\d{2})(\d+)/,'$1/$2'):digits.replace(/^(\d{2})(\d{1,2})(\d*)$/,(_,d,m,y)=>d+'/'+m+(y?'/'+y:''));
}
export function brazilDateError(text,kind,{required=false,min='',max='',stepMismatch=false}={}){
 const iso=brazilToISO(text,kind);
 if(iso===null)return isMonth(kind)?'Informe uma competência válida no formato mm/aaaa.':'Informe uma data válida no formato dd/mm/aaaa.';
 if(!iso)return required?'Preencha este campo.':'';
 if(min&&iso<min)return 'Informe '+(isMonth(kind)?'uma competência':'uma data')+' a partir de '+isoToBrazil(min,kind)+'.';
 if(max&&iso>max)return 'Informe '+(isMonth(kind)?'uma competência':'uma data')+' até '+isoToBrazil(max,kind)+'.';
 if(stepMismatch)return 'Escolha uma data dentro do intervalo permitido.';
 return '';
}
const selector='input[type="date"],input[type="month"]';
export function installBrazilianDateFields(doc=document){
 const win=doc.defaultView,states=new WeakMap();
 const descriptor=Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype,'value');
 let sequence=0;
 function enhance(native){
  if(states.has(native)||!native.matches(selector)||!native.parentNode)return;
  const wrapper=doc.createElement('span'),editor=doc.createElement('input'),button=doc.createElement('button');
  const labels=Array.from(native.labels||[]),fieldId=(native.id||'br-date-'+(++sequence))+'-br';
  wrapper.className='br-date-wrap';editor.type='text';editor.id=fieldId;editor.className='br-date-editor';
  editor.inputMode='numeric';editor.autocomplete='off';editor.spellcheck=false;editor.lang='pt-BR';
  for(const a of ['aria-label','aria-describedby','aria-labelledby','title'])if(native.hasAttribute(a))editor.setAttribute(a,native.getAttribute(a));
  for(const label of labels)if(native.id&&label.htmlFor===native.id)label.htmlFor=fieldId;
  button.type='button';button.className='br-date-picker';button.title='Abrir calendário';button.setAttribute('aria-label','Abrir calendário');
  button.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 15h2m3 0h2m3 0h1"/></svg>';
  native.classList.add('br-date-native');native.tabIndex=-1;native.setAttribute('aria-hidden','true');native.lang='pt-BR';
  let committed=descriptor.get.call(native),editing=false;
  const kind=()=>native.getAttribute('type')||native.type;
  const current=()=>descriptor.get.call(native);
  const setRaw=value=>descriptor.set.call(native,value);
  function constraints(){
   editor.disabled=native.disabled;editor.readOnly=native.readOnly;editor.required=native.required;editor.tabIndex=native.readOnly?-1:0;editor.placeholder=isMonth(kind())?'mm/aaaa':'dd/mm/aaaa';
   editor.maxLength=isMonth(kind())?7:10;
   editor.setAttribute('aria-label',native.getAttribute('aria-label')|| (labels.length?'':editor.placeholder));
   if(labels.length&&!native.getAttribute('aria-label'))editor.removeAttribute('aria-label');
   button.hidden=typeof native.showPicker!=='function'||native.type!==kind()||native.readOnly;button.disabled=native.disabled||native.readOnly;
   wrapper.classList.toggle('has-picker',!button.hidden);
  }
  function validate(){
   const error=editor.disabled||editor.readOnly?'':brazilDateError(editor.value,kind(),{required:native.required,min:native.min,max:native.max,stepMismatch:native.validity.stepMismatch});
   editor.setCustomValidity(error);if(error){editor.setAttribute('aria-invalid','true');editor.title=error;}else{editor.removeAttribute('aria-invalid');editor.title=native.title||'';}
   return !error;
  }
  function sync(){
   constraints();committed=current();editor.value=isoToBrazil(committed,kind());editing=false;validate();
  }
  function storeEditor(){
   const iso=brazilToISO(editor.value,kind());setRaw(iso===null?committed:iso);
   const valid=validate();if(!valid)setRaw(committed);
   return valid;
  }
  function commit(){
   if(!editing)return validate();
   if(!storeEditor())return false;
   const next=current(),changed=next!==committed;committed=next;editing=false;
   if(changed)native.dispatchEvent(new win.Event('change',{bubbles:true}));
   return true;
  }
  states.set(native,{sync,commit,editor,constraints,validate});
  native.parentNode.insertBefore(wrapper,native);wrapper.append(editor,button,native);
  // Application code continues reading and writing native.value in ISO.
  Object.defineProperty(native,'value',{configurable:true,get:current,set(value){setRaw(value);sync();}});
  editor.addEventListener('input',()=>{
   editing=true;
   const masked=maskBrazilDate(editor.value,kind());
   if(masked!==editor.value){
    const before=editor.value,position=editor.selectionStart??before.length,digits=before.slice(0,position).replace(/\D/g,'').length;
    editor.value=masked;let caret=0,count=0;while(caret<masked.length&&count<digits){if(/\d/.test(masked[caret]))count++;caret++;}
    editor.setSelectionRange(caret,caret);
   }
   storeEditor();
  });
  editor.addEventListener('change',e=>{e.stopPropagation();commit();});
  editor.addEventListener('keydown',e=>{if(e.key==='Enter'){if(!commit()){e.preventDefault();editor.reportValidity();}}});
  native.addEventListener('input',sync);native.addEventListener('change',sync);
  native.addEventListener('invalid',e=>{e.preventDefault();validate();});
  button.addEventListener('click',()=>{
   if(!commit()){setRaw(committed);sync();}
   try{native.showPicker();}catch{editor.focus();}
  });
  sync();
 }
 function scan(node){
  if(node.nodeType===1&&node.matches?.(selector))enhance(node);
  node.querySelectorAll?.(selector).forEach(enhance);
 }
 scan(doc);
 const observer=new win.MutationObserver(records=>{
  for(const record of records){
   if(record.type==='childList')for(const node of record.addedNodes)scan(node);
   else if(record.type==='attributes'){
    const state=states.get(record.target);
    if(state){if(record.attributeName==='type'||record.attributeName==='value')state.sync();else{state.constraints();state.validate();}}
    else if(record.target.matches?.(selector))enhance(record.target);
   }
  }
 });
 observer.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['type','value','required','readonly','disabled','min','max','step']});
 // Enter, save shortcuts and requestSubmit must commit dependent date changes
 // before the application's submit handler reads FormData or native values.
 doc.addEventListener('submit',e=>{
  for(const el of e.target.querySelectorAll?.(selector)||[]){
   const state=states.get(el);if(state&&!el.disabled&&!el.readOnly&&!state.commit()){e.preventDefault();e.stopImmediatePropagation();state.editor.reportValidity();break;}
  }
 },true);
 doc.addEventListener('reset',e=>queueMicrotask(()=>{for(const el of e.target.querySelectorAll?.(selector)||[])states.get(el)?.sync();}),true);
 return observer;
}
if(typeof document!=='undefined'&&document.defaultView)installBrazilianDateFields(document);
