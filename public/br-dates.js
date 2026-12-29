// Keep the original, named date/month control for ISO values, validation,
// calendar picking and existing application handlers. The visible editor is
// independent of the browser/OS locale and never contributes a FormData value.
const isMonth=kind=>kind==='month';
const daysInMonth=(year,month)=>[31,year%4===0&&(year%100!==0||year%400===0)?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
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
 if(day>daysInMonth(y,month))return null;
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
// Positions are stable because the visible representation is always Brazilian.
const dateParts=[{name:'day',start:0,end:2},{name:'month',start:3,end:5},{name:'year',start:6,end:10}];
const monthParts=[{name:'month',start:0,end:2},{name:'year',start:3,end:7}];
const partsFor=kind=>isMonth(kind)?monthParts:dateParts;
const completeShape=(text,kind)=>(isMonth(kind)?/^\d{2}\/\d{4}$/:/^\d{2}\/\d{2}\/\d{4}$/).test(text);
export function brazilDatePart(kind,position){
 const parts=partsFor(kind);
 return parts.find(p=>position<=p.end)?.name||parts.at(-1).name;
}
const canonical=(value,kind)=>brazilToISO(isoToBrazil(value,kind),kind)===value&&!!value;
const pad=(number,width=2)=>String(number).padStart(width,'0');
export function stepBrazilDate(iso,kind,part,delta,{min='',max=''}={}){
 if(!canonical(iso,kind)||!partsFor(kind).some(p=>p.name===part)||![1,-1].includes(delta))return null;
 let [year,month,day=1]=iso.split('-').map(Number);
 if(part==='day'){
  const date=new Date(Date.UTC(year,month-1,day+delta));
  year=date.getUTCFullYear();month=date.getUTCMonth()+1;day=date.getUTCDate();
 }else if(part==='month'){
  const index=year*12+month-1+delta;
  year=Math.floor(index/12);month=index%12+1;
  day=Math.min(day,daysInMonth(year,month));
 }else{
  year+=delta;day=Math.min(day,daysInMonth(year,month));
 }
 if(year<1900||year>9999)return null;
 const next=pad(year,4)+'-'+pad(month)+(isMonth(kind)?'':'-'+pad(day));
 // Do not cross limits or turn a single arrow press into a different segment.
 if((canonical(min,kind)&&next<min)||(canonical(max,kind)&&next>max))return null;
 return next;
}
function initialArrowDate(kind,min,max){
 let value=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
 if(isMonth(kind))value=value.slice(0,7);
 if(canonical(min,kind)&&value<min)value=min;
 if(canonical(max,kind)&&value>max)value=max;
 return canonical(value,kind)?value:null;
}
const selector='input[type="date"],input[type="month"]';
export function dateKey(event){
 const names={Up:'ArrowUp',Down:'ArrowDown',Left:'ArrowLeft',Right:'ArrowRight'};
 return names[event.key]||(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(event.key)?event.key:({38:'ArrowUp',40:'ArrowDown',37:'ArrowLeft',39:'ArrowRight',13:'Enter'}[event.keyCode]||(/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter)$/.test(event.code||'')?event.code:event.key)));
}
export function installBrazilianDateFields(doc=document){
 const win=doc.defaultView,states=new WeakMap();
 const descriptor=Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype,'value');
 let sequence=0;
 function enhance(native){
  if(states.has(native)||!native.matches(selector)||!native.parentNode)return;
  const wrapper=doc.createElement('span'),editor=doc.createElement('input'),button=doc.createElement('button');
  const labels=Array.from(native.labels||[]),fieldId=(native.id||'br-date-'+(++sequence))+'-br';
  wrapper.className='br-date-wrap';editor.type='text';editor.id=fieldId;editor.className='br-date-editor';editor.setAttribute('data-date-keyboard','segments');
  editor.inputMode='numeric';editor.autocomplete='off';editor.spellcheck=false;editor.lang='pt-BR';
  for(const a of ['aria-label','aria-describedby','aria-labelledby','title'])if(native.hasAttribute(a))editor.setAttribute(a,native.getAttribute(a));
  for(const label of labels)if(native.id&&label.htmlFor===native.id)label.htmlFor=fieldId;
  button.type='button';button.className='br-date-picker';button.title='Abrir calendário';button.setAttribute('aria-label','Abrir calendário');
  button.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 15h2m3 0h2m3 0h1"/></svg>';
  native.classList.add('br-date-native');native.tabIndex=-1;native.setAttribute('aria-hidden','true');native.lang='pt-BR';
  let committed=descriptor.get.call(native),editing=false;
  let digitPart=-1,digitBuffer='',segmentInput=false;
  const resetDigits=()=>{digitPart=-1;digitBuffer='';};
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
   editor.setCustomValidity(error);if(error){editor.setAttribute('aria-invalid','true');editor.title=error;}else{editor.removeAttribute('aria-invalid');editor.title=native.title||(editor.readOnly?'':(isMonth(kind())?'Selecione o mês ou ano':'Selecione o dia, mês ou ano')+' e use ↑ / ↓. Use ← / → para mudar de parte.');}
   return !error;
  }
  function sync(){
   constraints();committed=current();editor.value=isoToBrazil(committed,kind());editing=false;resetDigits();validate();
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
  const partIndex=()=>partsFor(kind()).findIndex(p=>p.name===brazilDatePart(kind(),editor.selectionStart??0));
  function selectPart(index,keepDigits=false){
   const parts=partsFor(kind()),p=parts[Math.max(0,Math.min(parts.length-1,index))];
   if(!keepDigits)resetDigits();
   editor.setSelectionRange(p.start,p.end);
  }
  editor.addEventListener('click',e=>{
   if(editor.disabled||editor.readOnly||e.shiftKey||e.ctrlKey||e.metaKey||e.pointerType==='touch')return;
   if(completeShape(editor.value,kind())&&editor.selectionStart===editor.selectionEnd)selectPart(partIndex());
  });
  editor.addEventListener('focus',()=>{resetDigits();});
  editor.addEventListener('input',()=>{
   if(!segmentInput)resetDigits();
   editing=true;
   const masked=maskBrazilDate(editor.value,kind());
   if(masked!==editor.value){
    const before=editor.value,position=editor.selectionStart??before.length,digits=before.slice(0,position).replace(/\D/g,'').length;
    editor.value=masked;let caret=0,count=0;while(caret<masked.length&&count<digits){if(/\d/.test(masked[caret]))count++;caret++;}
    editor.setSelectionRange(caret,caret);
   }
   storeEditor();
  });
  // A highlighted date segment may also be typed over. Keep the other
  // segments in place instead of feeding a one-digit replacement to the mask.
  editor.addEventListener('beforeinput',e=>{
   const deleting=['deleteContentBackward','deleteContentForward'].includes(e.inputType);
   if(editor.disabled||editor.readOnly||!e.cancelable||(!deleting&&(e.inputType!=='insertText'||!/^\d$/.test(e.data??'')))||!completeShape(editor.value,kind())){resetDigits();return;}
   const index=partIndex(),parts=partsFor(kind()),p=parts[index];
   if(!p||editor.selectionStart!==p.start||editor.selectionEnd!==p.end){resetDigits();return;}
   e.preventDefault();
   if(deleting)resetDigits();else{digitBuffer=(digitPart===index?digitBuffer:'')+e.data;digitPart=index;}
   const length=p.end-p.start,previous=editor.value.slice(p.start,p.end),digits=digitBuffer.slice(0,length);
   const replacement=deleting?'0'.repeat(length):length===2?digits.padStart(2,'0'):digits+previous.slice(digits.length);
   editor.value=editor.value.slice(0,p.start)+replacement+editor.value.slice(p.end);
   segmentInput=true;try{editor.dispatchEvent(new win.Event('input',{bubbles:true}));}finally{segmentInput=false;}
   if(digits.length===length)selectPart(Math.min(index+1,parts.length-1));else selectPart(index,true);
  });
  editor.addEventListener('change',e=>{e.stopPropagation();resetDigits();commit();});
  editor.addEventListener('blur',()=>{resetDigits();commit();});
  editor.addEventListener('keydown',e=>{
   const key=dateKey(e);
   if(key==='Enter'){resetDigits();if(!commit()){e.preventDefault();editor.reportValidity();}return;}
   if(editor.disabled||editor.readOnly||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
   const index=partIndex(),parts=partsFor(kind());
   if((key==='ArrowLeft'||key==='ArrowRight')&&completeShape(editor.value,kind())){
    e.preventDefault();e.stopPropagation();
    // Ctrl+A and Shift+arrows retain their normal text-selection behavior.
    selectPart(index+(key==='ArrowRight'?1:-1));return;
   }
   if(key!=='ArrowUp'&&key!=='ArrowDown')return;
   e.preventDefault();e.stopPropagation();resetDigits();
   const typed=brazilToISO(editor.value,kind()),empty=!editor.value.trim(),base=typed||committed;
   // Empty optional fields start at today's valid date with the first arrow.
   // Recover an invalid, partially typed date from its last committed value.
   const next=empty?initialArrowDate(kind(),native.min,native.max):base?stepBrazilDate(base,kind(),parts[index].name,key==='ArrowUp'?1:-1,{min:native.min,max:native.max}):null;
   if(next){editor.value=isoToBrazil(next,kind());editing=true;commit();}
   if(completeShape(editor.value,kind()))selectPart(index);
  },true);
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
