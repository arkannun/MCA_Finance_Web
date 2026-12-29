import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isoToBrazil,brazilToISO,maskBrazilDate,brazilDateError} from '../public/br-dates.js';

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
  assert.match(html,/<script type="module" src="\/br-dates\.js"><\/script>/);
 }
});

// Minimal DOM doubles check the browser adapter's integration contract without
// requiring a browser installation on the user's Windows server.
import {installBrazilianDateFields} from '../public/br-dates.js';
class ElementDouble {
 nodeType=1;children:any[]=[];parentNode:any=null;attrs=new Map<string,string>();listeners=new Map<string,Function[]>();className='';id='';type='';disabled=false;readOnly=false;required=false;hidden=false;name='';title='';min='';max='';validity={stepMismatch:false};labels:any[]=[];tabIndex=0;selectionStart=0;error='';focused=false;validityReported=false;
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
 setSelectionRange(a:number,_b:number){this.selectionStart=a;}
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
