import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isoToBrazil,brazilToISO,maskBrazilDate,brazilDateError,brazilDatePart,stepBrazilDate,dateKey} from '../public/br-dates.js';

test('datas brasileiras: dias e meses não são invertidos, inclusive ano novo',()=>{
 for(const [iso,br] of [['2026-12-02','02/12/2026'],['2027-01-13','13/01/2027'],['2027-02-01','01/02/2027'],['2028-02-29','29/02/2028']]){
  assert.equal(isoToBrazil(iso),br);assert.equal(brazilToISO(br),iso);
 }
 assert.equal(isoToBrazil('2027-01','month'),'01/2027');
 assert.equal(brazilToISO('01/2027','month'),'2027-01');
 assert.equal(isoToBrazil(''),'');assert.equal(brazilToISO(''),'');
});
test('datas brasileiras: máscara, colagem ISO e edição incompleta',()=>{
 assert.equal(maskBrazilDate('02122026'),'02/12/2026');
 assert.equal(maskBrazilDate('2026-12-02'),'02/12/2026');
 assert.equal(maskBrazilDate('0212'),'02/12');
 assert.equal(maskBrazilDate('012027','month'),'01/2027');
 assert.equal(maskBrazilDate('2027-01','month'),'01/2027');
 assert.equal(brazilToISO('02/12'),null);
});
test('datas brasileiras: rejeita datas inexistentes, valida obrigatoriedade e limites',()=>{
 for(const bad of ['29/02/2027','31/04/2027','00/12/2026','01/13/2027','32/01/2027','01/01/1899','12/31/2026','29/02/1900'])assert.equal(brazilToISO(bad),null,bad);
 assert.equal(brazilToISO('29/02/2000'),'2000-02-29');
 assert.equal(brazilToISO('13/2027','month'),null);
 assert.equal(brazilDateError('','date'), '');
 assert.match(brazilDateError('','date',{required:true}),/Preencha/);
 assert.match(brazilDateError('31/02/2027','date'),/dd\/mm\/aaaa/);
 assert.match(brazilDateError('31/12/2026','date',{min:'2027-01-01'}),/01\/01\/2027/);
 assert.match(brazilDateError('02/2027','month',{max:'2027-01'}),/01\/2027/);
 assert.equal(brazilDateError('01/2027','month',{min:'2027-01',max:'2027-01'}),'');
});
test('datas brasileiras: módulo compartilhado carregado na interface online e offline',()=>{
 for(const filename of ['index.html','offline.html']){
  const html=readFileSync(new URL('../public/'+filename,import.meta.url),'utf8');
  assert.match(html,/<script type="module" src="\/assets\/__MCA_VERSION__\/br-dates\.js"><\/script>/);
 }
});

// Minimal DOM doubles check the browser adapter's integration contract without
// requiring a browser installation on the user's Windows server.
import {installBrazilianDateFields} from '../public/br-dates.js';
class ElementDouble {
 nodeType=1;children:any[]=[];parentNode:any=null;attrs=new Map<string,string>();listeners=new Map<string,Function[]>();className='';id='';type='';disabled=false;readOnly=false;required=false;hidden=false;name='';title='';min='';max='';validity={stepMismatch:false};labels:any[]=[];tabIndex=0;selectionStart=0;selectionEnd=0;error='';focused=false;validityReported=false;
 classList={add:(n:string)=>this.className+=' '+n,toggle:(_n:string,_enabled:boolean)=>{}};
 matches(_sel:string){return this instanceof InputDouble&&['date','month'].includes(this.type);}
 querySelectorAll(sel:string):any[]{return this.children.flatMap(c=>[...(c.matches(sel)?[c]:[]),...c.querySelectorAll(sel)]);}
 insertBefore(child:any,before:any){this.children.splice(this.children.indexOf(before),0,child);child.parentNode=this;}
 append(...children:any[]){for(const c of children){if(c.parentNode)c.parentNode.children.splice(c.parentNode.children.indexOf(c),1);this.children.push(c);c.parentNode=this;}}
 hasAttribute(a:string){return this.attrs.has(a);}
 getAttribute(a:string){return this.attrs.get(a)??null;}
 setAttribute(a:string,v:string){this.attrs.set(a,v);}
 removeAttribute(a:string){this.attrs.delete(a);}
 addEventListener(type:string,fn:Function){this.listeners.set(type,[...(this.listeners.get(type)||[]),fn]);}
 dispatchEvent(e:Event){for(const fn of this.listeners.get(e.type)||[])fn(e);}
 setSelectionRange(a:number,b:number){this.selectionStart=a;this.selectionEnd=b;}
 setCustomValidity(message:string){this.error=message;}
 focus(){this.focused=true;}
 reportValidity(){this.validityReported=true;}
}
class InputDouble extends ElementDouble {raw='';get value(){return this.raw;}set value(v:string){this.raw=String(v);}}
class ObserverDouble {callback:Function;constructor(callback:Function){this.callback=callback;}observe(){}}
function fixture(){
 const doc:any=new ElementDouble(),form=new ElementDouble(),native=new InputDouble();
 doc.nodeType=9;doc.documentElement=doc;doc.defaultView={HTMLInputElement:InputDouble,MutationObserver:ObserverDouble,Event};
 doc.createElement=(name:string)=>name==='input'?new InputDouble():new ElementDouble();
 native.type='date';native.id='payment';native.name='payment';native.value='2026-12-02';native.required=true;
 doc.append(form);form.append(native);
 const observer=installBrazilianDateFields(doc) as any;
 const wrapper=form.children[0],editor=wrapper.children[0],button=wrapper.children[1];
 return {doc,form,native,editor,button,observer};
}
test('datas brasileiras: editor mantém nome e valores ISO no controle original, eventos e validação',()=>{
 const {native,editor,observer}=fixture();
 assert.equal(editor.value,'02/12/2026');assert.equal(editor.name,'');assert.equal(native.name,'payment');
 let changes=0;native.addEventListener('change',()=>changes++);
 editor.value='13012027';editor.dispatchEvent(new Event('input'));editor.dispatchEvent(new Event('change'));
 assert.equal(editor.value,'13/01/2027');assert.equal(native.value,'2027-01-13');assert.equal(changes,1);
 editor.value='31022027';editor.dispatchEvent(new Event('input'));editor.dispatchEvent(new Event('change'));
 assert.match(editor.error,/válida/);assert.equal(native.value,'2027-01-13');assert.equal(changes,1);
 native.value='2028-02-29';assert.equal(editor.value,'29/02/2028');assert.equal(editor.error,'');
 native.max='2027-12-31';observer.callback([{type:'attributes',target:native,attributeName:'max'}]);assert.match(editor.error,/31\/12\/2027/);
 native.disabled=true;observer.callback([{type:'attributes',target:native,attributeName:'disabled'}]);assert.equal(editor.disabled,true);assert.equal(editor.error,'');
});
test('datas brasileiras: campos de modais dinâmicos e competência sincronizam alterações programáticas e calendário',()=>{
 const {form,observer}=fixture(),month=new InputDouble();month.type='month';month.name='competencia';month.value='2027-01';form.append(month);
 observer.callback([{type:'childList',addedNodes:[month]}]);const editor=month.parentNode.children[0];
 assert.equal(editor.value,'01/2027');
 month.value='2027-02';assert.equal(editor.value,'02/2027');
 Object.getOwnPropertyDescriptor(InputDouble.prototype,'value')!.set!.call(month,'2027-03');month.dispatchEvent(new Event('input'));
 assert.equal(editor.value,'03/2027');
 editor.value='042027';editor.dispatchEvent(new Event('input'));editor.dispatchEvent(new Event('change'));assert.equal(month.value,'2027-04');
});

test('datas brasileiras: partes dia/mês/ano identificadas pela posição selecionada',()=>{
 for(const [position,part] of [[0,'day'],[2,'day'],[3,'month'],[5,'month'],[6,'year'],[10,'year']] as const)assert.equal(brazilDatePart('date',position),part);
 for(const [position,part] of [[0,'month'],[2,'month'],[3,'year'],[7,'year']] as const)assert.equal(brazilDatePart('month',position),part);
});

test('datas brasileiras: setas ajustam dias, meses e anos reais, respeitando limites',()=>{
 const cases=[
  ['2026-12-31','date','day',1,'2027-01-01'],
  ['2027-01-01','date','day',-1,'2026-12-31'],
  ['2027-01-31','date','month',1,'2027-02-28'],
  ['2028-01-31','date','month',1,'2028-02-29'],
  ['2028-02-29','date','year',1,'2029-02-28'],
  ['2026-12-29','date','month',1,'2027-01-29'],
  ['2027-01','month','month',-1,'2026-12'],
  ['2026-12','month','month',1,'2027-01'],
  ['2027-01','month','year',1,'2028-01'],
  ['1900-01','month','month',-1,null],
  ['9999-12','month','month',1,null],
  ['1900-01-01','date','day',-1,null],
  ['9999-12-31','date','day',1,null],
 ] as const;
 for(const [value,kind,part,step,want] of cases)assert.equal(stepBrazilDate(value,kind,part,step),want,value+' '+part);
 assert.equal(stepBrazilDate('2026-12-31','date','day',1,{max:'2026-12-31'}),null);
 assert.equal(stepBrazilDate('2027-01','month','month',-1,{min:'2027-01'}),null);
 assert.equal(stepBrazilDate('2027-02-30','date','day',1),null);
});

function keyboard(editor:any,key:string,modifiers:any={}){
 const event=new Event('keydown',{bubbles:true,cancelable:true});
 Object.assign(event,{key,...modifiers});editor.dispatchEvent(event);return event;
}
function beforeInput(editor:any,data:string|null,inputType='insertText'){
 const event=new Event('beforeinput',{bubbles:true,cancelable:true});
 Object.assign(event,{data,inputType});editor.dispatchEvent(event);return event;
}

test('datas brasileiras: clique no segmento e setas mantêm seleção, ISO e evento change',()=>{
 const {native,editor,observer}=fixture();
 let changes=0;native.addEventListener('change',()=>changes++);
 // Click inside the month of 02/12/2026, just like clicking on a native date.
 editor.setSelectionRange(4,4);editor.dispatchEvent(new Event('click'));
 assert.deepEqual([editor.selectionStart,editor.selectionEnd],[3,5]);
 assert.ok(keyboard(editor,'ArrowUp').defaultPrevented);
 assert.equal(editor.value,'02/01/2027');assert.equal(native.value,'2027-01-02');assert.equal(changes,1);
 assert.deepEqual([editor.selectionStart,editor.selectionEnd],[3,5]);
 keyboard(editor,'ArrowDown');assert.equal(editor.value,'02/12/2026');assert.equal(changes,2);
 keyboard(editor,'ArrowLeft');assert.deepEqual([editor.selectionStart,editor.selectionEnd],[0,2]);
 keyboard(editor,'ArrowUp');assert.equal(editor.value,'03/12/2026');assert.equal(changes,3);
 keyboard(editor,'ArrowRight');keyboard(editor,'ArrowRight');assert.deepEqual([editor.selectionStart,editor.selectionEnd],[6,10]);
 keyboard(editor,'ArrowDown');assert.equal(editor.value,'03/12/2025');assert.equal(changes,4);
 assert.equal(keyboard(editor,'ArrowRight',{shiftKey:true}).defaultPrevented,false);
 assert.equal(keyboard(editor,'ArrowUp',{ctrlKey:true}).defaultPrevented,false);
 assert.equal(changes,4);
 native.max=native.value;observer.callback([{type:'attributes',target:native,attributeName:'max'}]);
 keyboard(editor,'ArrowUp');assert.equal(native.value,'2025-12-03');assert.equal(changes,4);
 native.readOnly=true;observer.callback([{type:'attributes',target:native,attributeName:'readonly'}]);
 assert.equal(keyboard(editor,'ArrowDown').defaultPrevented,false);assert.equal(native.value,'2025-12-03');
});

test('datas brasileiras: competência muda por mês/ano, incluída em formulário e com limites',()=>{
 const {form,observer}=fixture(),month=new InputDouble();month.type='month';month.name='competencia';month.value='2026-12';form.append(month);
 observer.callback([{type:'childList',addedNodes:[month]}]);const editor=month.parentNode.children[0];
 let changes=0;month.addEventListener('change',()=>changes++);
 editor.setSelectionRange(1,1);editor.dispatchEvent(new Event('click'));
 keyboard(editor,'ArrowUp');assert.equal(editor.value,'01/2027');assert.equal(month.value,'2027-01');assert.equal(changes,1);
 keyboard(editor,'ArrowRight');assert.deepEqual([editor.selectionStart,editor.selectionEnd],[3,7]);
 keyboard(editor,'ArrowUp');assert.equal(editor.value,'01/2028');assert.equal(month.value,'2028-01');
 month.min='2028-01';keyboard(editor,'ArrowDown');assert.equal(month.value,'2028-01');assert.equal(changes,2);
 month.value='';month.min='2027-01';month.max='2027-01';editor.setSelectionRange(0,0);
 keyboard(editor,'ArrowUp');assert.equal(month.value,'2027-01');assert.equal(editor.value,'01/2027');
});

test('datas brasileiras: digitação de segmentos, edição inteira e confirmação sem duplicar evento',()=>{
 const {native,editor}=fixture();let changes=0;native.addEventListener('change',()=>changes++);
 // Typing a replacement month digit must not shift the day or year.
 editor.setSelectionRange(4,4);editor.dispatchEvent(new Event('click'));
 assert.ok(beforeInput(editor,'0').defaultPrevented);assert.equal(editor.value,'02/00/2026');
 assert.ok(beforeInput(editor,'2').defaultPrevented);assert.equal(editor.value,'02/02/2026');assert.deepEqual([editor.selectionStart,editor.selectionEnd],[6,10]);
 for(const digit of '2027')assert.ok(beforeInput(editor,digit).defaultPrevented);
 assert.equal(editor.value,'02/02/2027');assert.equal(native.value,'2027-02-02');
 editor.dispatchEvent(new Event('blur'));editor.dispatchEvent(new Event('change'));assert.equal(changes,1);
 editor.setSelectionRange(0,2);assert.ok(beforeInput(editor,null,'deleteContentBackward').defaultPrevented);assert.equal(editor.value,'00/02/2027');
 for(const digit of '15')beforeInput(editor,digit);
 assert.equal(editor.value,'15/02/2027');
 editor.setSelectionRange(0,editor.value.length);
 assert.equal(beforeInput(editor,'3').defaultPrevented,false);
 editor.value='30122027';editor.dispatchEvent(new Event('input'));editor.dispatchEvent(new Event('change'));
 assert.equal(editor.value,'30/12/2027');assert.equal(native.value,'2027-12-30');assert.equal(changes,2);
});

test('datas brasileiras: captura reconhece teclas alternativas sem depender do navegador',()=>{
 assert.equal(dateKey({key:'ArrowUp'}),'ArrowUp');
 assert.equal(dateKey({key:'Up'}),'ArrowUp');
 assert.equal(dateKey({key:'Unidentified',keyCode:40}),'ArrowDown');
 assert.equal(dateKey({key:'Unidentified',code:'ArrowLeft'}),'ArrowLeft');
 const {native,editor}=fixture();editor.setSelectionRange(0,2);
 const up=keyboard(editor,'Unidentified',{keyCode:38});assert.equal(up.defaultPrevented,true);
 assert.equal(native.value,'2026-12-03');
 const down=keyboard(editor,'Down');assert.equal(down.defaultPrevented,true);assert.equal(native.value,'2026-12-02');
});

test('datas brasileiras: rota do módulo é diferente da lista de cache da versão antiga',()=>{
 // The v1.3.10 worker ignored search params when choosing cached resources.
 // A query string would not have helped; the new *pathname* is absent from
 // the previous cache allowlist, so the browser must make a fresh request.
 const legacy=['/offline.html','/offline.js','/offline-core.js','/installment-preview.js','/card-cycle.js','/br-dates.js','/offline.css','/icon-192.png','/icon-512.png','/manifest.webmanifest'];
 const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8').replaceAll('__MCA_VERSION__',version);
 const path=html.match(/src="([^"]+br-dates\.js)"/)![1];
 assert.equal(legacy.includes(new URL('https://mca.local/br-dates.js?v='+version).pathname),true);
 assert.equal(legacy.includes(new URL(path,'https://mca.local').pathname),false);
});
