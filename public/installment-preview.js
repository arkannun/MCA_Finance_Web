// Preview only: mirror moneyCents and the integer-cent installment split in db.ts.
export function installmentPreview(value, quantity, initial=1){
 const count=Number(quantity),start=Number(initial),raw=String(value??'').trim().replace(',','.');
 if(!Number.isInteger(count)||count<2||count>360||!Number.isInteger(start)||start<1||start>count||!/^\d+(?:\.\d{1,2})?$/.test(raw))return '';
 const [whole,fraction='']=raw.split('.');
 const total=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(total)||total<=0||total>1000000000000)return '';
 const base=Math.floor(total/count),rest=total%count;
 if(base<1)return 'Valor insuficiente para dividir em parcelas.';
 const higher=Math.max(0,rest-start+1),lower=count-start+1-higher;
 const money=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100);
 const parts=[];
 if(higher)parts.push(higher+' × '+money(base+1));
 if(lower)parts.push(lower+' × '+money(base));
 return (start>1?'Parcelas restantes: ':'')+parts.join(' + ');
}

export function wireInstallmentPreview(amount,count,output,start){
 const refresh=()=>{
  const text=count.disabled?'':installmentPreview(amount.value,count.value,start?start.value:1);
  output.textContent=text;
  output.hidden=!text;
 };
 for(const input of [amount,count,start].filter(Boolean)){
  input.oninput=refresh;
  input.onchange=refresh;
 }
 refresh();
 return refresh;
}
