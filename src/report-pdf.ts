import {moneyText,basisLabels,reportFilterText} from './report-export.ts';
const W=595.28,H=841.89,M=38,R=W-M,CW=W-2*M;
const navy='#142a41',ink='#172b3f',muted='#53677b',blue='#1779a9',green='#087f65',red='#b32943',orange='#c96c26',line='#d8e2ec',light='#f0f5fa';
const pt=(p:string)=>p.slice(5,7)+'/'+p.slice(0,4);
const number=(v:number)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(v);
const pct=(v:number|null)=>v==null?'—':number(v)+'%';
const delta=(n:number,p:number)=>p?pct(100*(n-p)/Math.abs(p)):n===p?'0%':'Sem base';
const date=(v:any)=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';
const palette=['#137fae','#c86b2b','#5685d1','#168c70','#8959b6','#be486a','#b29532','#63798d'];
function rgb(hex:string){return [1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255).toFixed(4)).join(' ');}
function n(v:number){return Number(v.toFixed(2));}
// Standard WinAnsi Type 1 fonts: Portuguese accents remain text-selectable.
// Explicit mappings for CP1252 punctuation; unsupported scripts become '?'.
const cp=new Map<number,number>([[0x20ac,128],[0x201a,130],[0x192,131],[0x201e,132],[0x2026,133],[0x2020,134],[0x2021,135],[0x2c6,136],[0x2030,137],[0x160,138],[0x2039,139],[0x152,140],[0x17d,142],[0x2018,145],[0x2019,146],[0x201c,147],[0x201d,148],[0x2022,149],[0x2013,150],[0x2014,151],[0x2dc,152],[0x2122,153],[0x161,154],[0x203a,155],[0x153,156],[0x17e,158],[0x178,159],[0x2212,45]]);
function ascii(v:any){return [...String(v??'').normalize('NFC').replace(/[\r\n\t]+/g,' ')].map(ch=>{const c=ch.codePointAt(0)!;return c>=32&&c<=126||c>=160&&c<=255?c:cp.get(c)??63;});}
const escaped=(v:any)=>ascii(v).map(c=>c===40||c===41||c===92?'\\'+String.fromCharCode(c):c>=127?'\\'+c.toString(8).padStart(3,'0'):String.fromCharCode(c)).join('');
// Helvetica widths in thousandths, approximate accented characters by base glyph.
const widths:Record<string,number>={' ':278,'!':278,'"':355,"'":191,'(':333,')':333,',':278,'.':278,':':278,';':278,'/':278,'-':333,'+':584,'%':889,'&':667,'@':1015,'#':556,'$':556,'I':278,'J':500,'M':833,'W':944,'i':222,'j':222,'l':222,'f':278,'t':278,'r':333,'m':833,'w':722,'L':556,'T':611,'F':611,'S':667,'A':667,'B':667,'C':722,'D':722,'E':667,'G':778,'H':722,'K':667,'N':722,'O':778,'P':667,'Q':778,'R':722,'U':722,'V':667,'X':667,'Y':667,'Z':611};
function width(v:any,size:number,bold=false){return [...String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')].reduce((n,c)=>n+(widths[c]??556),0)*size/1000*(bold?1.08:1.035);}
function wrap(v:any,max:number,size:number,bold=false){const words=String(v??'').replace(/\s+/g,' ').trim().split(' ');const lines:string[]=[];let current='';for(let word of words){while(width(word,size,bold)>max&&word.length>1){if(current){lines.push(current);current='';}let i=1;while(i<word.length&&width(word.slice(0,i+1),size,bold)<=max)i++;lines.push(word.slice(0,i));word=word.slice(i);}const test=current?current+' '+word:word;if(current&&width(test,size,bold)>max){lines.push(current);current=word;}else current=test;}if(current||!lines.length)lines.push(current);return lines;}
type Col={name:string,w:number,align?:'right',money?:boolean};
type Row={values:any[],strong?:boolean,accent?:boolean,fill?:string,accentColor?:string};
function categoryTint(hex:any,white:number){const source=/^#[0-9a-f]{6}$/i.test(String(hex))?String(hex):'#64748b';return '#'+[1,3,5].map(i=>Math.round(parseInt(source.slice(i,i+2),16)*(1-white)+255*white).toString(16).padStart(2,'0')).join('');}
export class ReportPdf{
 pages:string[][]=[];page:string[]=[];y=0;r:any;generated:string;
 constructor(r:any,now:Date){this.r=r;this.generated=now.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});}
 rect(x:number,y:number,w:number,h:number,fill:string){this.page.push(rgb(fill)+' rg '+n(x)+' '+n(H-y-h)+' '+n(w)+' '+n(h)+' re f');}
 rule(x:number,y:number,w:number,color=line){this.rect(x,y,w,.7,color);}
 txt(v:any,x:number,y:number,size=10,fill=ink,bold=false,align:'left'|'right'='left'){const xx=align==='right'?x-width(v,size,bold):x;this.page.push('BT /'+(bold?'F2':'F1')+' '+size+' Tf '+rgb(fill)+' rg 1 0 0 1 '+n(xx)+' '+n(H-y)+' Tm ('+escaped(v)+') Tj ET');}
 block(v:any,x:number,y:number,w:number,size=10,fill=ink,bold=false,leading=14){const ls=wrap(v,w,size,bold);for(const l of ls){this.txt(l,x,y,size,fill,bold);y+=leading;}return y;}
 newPage(section:string){
  this.page=[];this.pages.push(this.page);
  this.rect(0,0,W,70,navy);this.rect(M,19,30,31,blue);this.txt('M',M+7,42,19,'#ffffff',true);
  this.txt('MCA FINANCE',M+42,31,13,'#ffffff',true);this.txt(this.r.documentTitle||'RELATÓRIO FINANCEIRO',M+42,48,8,'#bcd7e9');
  this.txt(this.r.headerPeriod??(pt(this.r.start)+' - '+pt(this.r.end)),R,31,12,'#ffffff',true,'right');this.txt(this.r.headerBasis??basisLabels[this.r.basis],R,48,9,'#bcd7e9',false,'right');
  this.y=94;this.y=this.block(section,M,this.y,CW,18,navy,true,21)-6;this.rule(M,this.y,CW,blue);this.y+=22;
 }
 major(title:string,minimum=215){if(this.y+minimum>H-59){this.newPage(title);return;}this.y+=4;this.y=this.block(title,M,this.y,CW,18,navy,true,21)-6;this.rule(M,this.y,CW,blue);this.y+=22;}
 ensure(h:number,section:string){if(this.y+h>H-59)this.newPage(section+' (continuação)');}
 paragraph(v:any,size=10){const h=wrap(v,CW,size).length*14+7;this.ensure(h,'Notas');this.y=this.block(v,M,this.y,CW,size,muted,false,14)+7;}
 section(title:string,sub?:string){this.ensure(54,title);this.txt(title,M,this.y,13,navy,true);this.y+=17;if(sub)this.y=this.block(sub,M,this.y,CW,9,muted,false,12)+3;}
 tiles(items:{label:string,value:string,foot:string,color:string}[]){this.ensure(100,'Indicadores');const gap=10,w=(CW-gap*(items.length-1))/items.length,h=76;for(let i=0;i<items.length;i++){const t=items[i],x=M+i*(w+gap),y=this.y;this.rect(x,y,w,h,light);this.rect(x,y,3,h,t.color);this.txt(t.label,x+10,y+16,9,muted,true);let size=18;while(width(t.value,size,true)>w-20&&size>9)size--;this.txt(t.value,x+10,y+39,size,t.color,true);this.block(t.foot,x+10,y+55,w-18,8,muted,false,10);}this.y+=h+22;}
 table(title:string,cols:Col[],rows:Row[]){
  const head=()=>{this.rect(M,this.y,CW,27,navy);let x=M;for(const c of cols){const ls=wrap(c.name,c.w-12,8,true);ls.slice(0,2).forEach((s,i)=>this.txt(s,c.align==='right'?x+c.w-6:x+6,this.y+12+i*10,8,'#ffffff',true,c.align));x+=c.w;}this.y+=27;};
  if(!rows.length){this.paragraph('Nenhum registro para os filtros selecionados.');return;}
  if(this.y+54>H-59)this.newPage(title);head();let idx=0;
  for(const row of rows){
   // Wrap text instead of clipping values; repeat table heading across pages.
   const fields=row.values.map((value,i)=>{const c=cols[i],raw=String(value??'—');let font=9;if(c.align==='right'){while(width(raw,font,!!row.strong)>c.w-12&&font>6)font--;return {lines:[raw],font};}return {lines:wrap(raw,c.w-12,font,!!row.strong),font};});
   const h=Math.max(22,...fields.map(f=>f.lines.length*12+9));
   if(this.y+h>H-59){this.newPage(title+' (continuação)');head();}
   const fill=row.fill||(row.strong?'#dfeaf3':idx%2?'#f4f7fa':'#ffffff');this.rect(M,this.y,CW,h,fill);if(row.accent)this.rect(M,this.y,3,h,row.accentColor||blue);
   let x=M;for(let i=0;i<cols.length;i++){const c=cols[i],f=fields[i];f.lines.forEach((s,j)=>this.txt(s,c.align==='right'?x+c.w-6:x+6,this.y+13+j*12,f.font,ink,!!row.strong,c.align));x+=c.w;}
   this.rule(M,this.y+h,CW);this.y+=h;idx++;
  }this.y+=22;
 }
 chart(months:any[],labels=['Receitas','Despesas']){if(!months.length||!months.some(m=>m.receitas||m.despesas)){this.paragraph('Sem movimento no intervalo.');return;}this.ensure(155,'Evolução mensal');const chosen=months.length>12?months.slice(-12):months;const x=M+42,y=this.y+4,w=CW-48,h=106,max=Math.max(1,...chosen.flatMap(m=>[m.receitas,m.despesas]));for(let i=0;i<=4;i++){const yy=y+h-i*h/4;this.rule(x,yy,w);this.txt(number(max*i/4/100),x-6,yy+3,7,muted,false,'right');}
  const step=w/chosen.length,bw=Math.min(16,step*.32);chosen.forEach((m,i)=>{const xx=x+step*(i+.5),a=h*m.receitas/max,b=h*m.despesas/max;if(a)this.rect(xx-bw-1,y+h-a,bw,a,green);if(b)this.rect(xx+1,y+h-b,bw,b,orange);this.txt(pt(m.period),xx-width(pt(m.period),7)/2,y+h+13,7,muted);});
  this.rect(M,this.y+128,8,8,green);this.txt(labels[0],M+13,this.y+135,9,muted);if(labels[1]){this.rect(M+154,this.y+128,8,8,orange);this.txt(labels[1],M+167,this.y+135,9,muted);}if(months.length>12)this.txt('Últimas 12 competências exibidas',R,this.y+135,8,muted,false,'right');this.y+=155;
 }
 trend(months:{period:string,value:number|null}[],label:string){
  const chosen=months.slice(-12);if(!chosen.some(m=>m.value!=null)){this.paragraph('Sem dados para o intervalo.');return;}
  this.ensure(174,'Evolução mensal');const x=M+48,y=this.y+4,w=CW-54,h=110;
  const vals=chosen.map(m=>m.value??0),min=Math.min(0,...vals),max=Math.max(0,...vals),span=max-min||100,baseline=y+h-(0-min)*h/span;
  for(let i=0;i<=4;i++){const value=min+span*i/4,yy=y+h-i*h/4;this.rule(x,yy,w);this.txt(number(value/100),x-6,yy+3,8,muted,false,'right');}
  this.rule(x,baseline,w,navy);const step=w/chosen.length,bw=Math.min(24,step*.55);
  chosen.forEach((m,i)=>{const xx=x+step*(i+.5);
   if(m.value==null){this.rect(xx-bw/2,baseline-1,bw,2,'#aab6c1');}else if(m.value!==0){const yy=y+h-(m.value-min)*h/span;this.rect(xx-bw/2,Math.min(yy,baseline),bw,Math.abs(yy-baseline),m.value>=0?blue:orange);}
   else this.rect(xx-3,Math.min(baseline-2,y+h-2),6,2,blue);
   this.txt(pt(m.period),xx-width(pt(m.period),7)/2,y+h+13,7,muted);
  });this.rect(M,this.y+135,8,8,blue);this.txt(label,M+13,this.y+142,9,muted);
  this.rect(M+194,this.y+135,8,8,orange);this.txt('Negativo / crédito',M+207,this.y+142,9,muted);
  this.rect(M+328,this.y+138,12,2,'#aab6c1');this.txt('Sem dados',M+345,this.y+142,9,muted);this.y+=163;
 }
 distribution(categories:any[],total:number,key:string,title:string,x:number,y:number,w:number){
  this.txt(title,x,y,11,navy,true);this.txt(value(total),x+w,y,11,ink,true,'right');y+=16;
  const ordered=categories.filter(c=>c[key]>0).sort((a,b)=>b[key]-a[key]),top=ordered.slice(0,4);
  const other=ordered.slice(4).reduce((n,c)=>n+c[key],0);if(other)top.push({name:'Demais categorias',[key]:other});
  this.rect(x,y,w,10,light);let cursor=x;for(let i=0;i<top.length;i++){const ww=total?w*top[i][key]/total:0;if(ww>0)this.rect(cursor,y,ww,10,palette[i%palette.length]);cursor+=ww;}
  y+=25;
  if(!top.length){this.txt('Sem movimento',x,y,9,muted);return;}
  for(let i=0;i<top.length;i++){const item=top[i],amount=pct(total?100*item[key]/total:0)+'  '+value(item[key]),label=wrap(item.name,Math.max(25,w-width(amount,8)-30),9)[0]||'—';this.rect(x,y-8,7,7,palette[i%palette.length]);this.txt(label+(label!==item.name?'...':''),x+12,y,9,ink);this.txt(amount,x+w,y,8,muted,false,'right');y+=17;}
 }
 finish(){
  const objs:string[]=['','<< /Type /Catalog /Pages 2 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids:number[]=[];
  this.pages.forEach((p,i)=>{this.page=p;this.rule(M,H-45,CW);this.txt('MCA Finance Web  |  Gerado em '+this.generated,M,H-29,8,muted);this.txt('Página '+(i+1)+' de '+this.pages.length,R,H-29,8,muted,false,'right');const stream=p.join('\n')+'\n',id=objs.length; kids.push(id);objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(id+1)+' 0 R >>','<< /Length '+Buffer.byteLength(stream,'ascii')+' >>\nstream\n'+stream+'endstream');});
  objs[2]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.map(x=>x+' 0 R').join(' ')+'] >>';const info=objs.length;objs.push('<< /Title ('+escaped(this.r.pdfTitle||'MCA Finance - Relatorio financeiro')+') /Author (MCA Finance Web) >>');
  const chunks=[Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n','latin1')],offsets=[0];let len=chunks[0].length;
  for(let i=1;i<objs.length;i++){offsets.push(len);const b=Buffer.from(i+' 0 obj\n'+objs[i]+'\nendobj\n','ascii');chunks.push(b);len+=b.length;}
  chunks.push(Buffer.from('xref\n0 '+objs.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objs.length+' /Root 1 0 R /Info '+info+' 0 R >>\nstartxref\n'+len+'\n%%EOF\n','ascii'));return Buffer.concat(chunks);
 }
}
const c=(name:string,w:number,align?:'right'):Col=>({name,w,align});
const rows=(v:any[][]):Row[]=>v.map(values=>({values}));
const value=(v:any)=>moneyText(v);
export function buildReportPdf(r:any,mode='summary',now=new Date()){
 if(!['summary','detailed'].includes(mode))throw Error('Modelo PDF inválido.');
 if(mode==='detailed'&&r.rows.length>25000)throw Error('O PDF detalhado suporta 25 mil lançamentos. Reduza o período ou exporte CSV.');
 const pdf=new ReportPdf(r,now),s=r.summary,p=r.previous,a=r.analytics;
 pdf.newPage('Resumo executivo');pdf.paragraph(reportFilterText(r),10);
 pdf.tiles([{label:'Receitas',value:value(s.receitas),foot:delta(s.receitas,p.receitas)+' vs. comparação',color:green},{label:'Despesas',value:value(s.despesas),foot:delta(s.despesas,p.despesas)+' vs. comparação',color:red},{label:'Resultado',value:value(s.resultado),foot:'Margem: '+pct(a.margin),color:s.resultado<0?red:green}]);
 pdf.section('Fluxo financeiro mensal','Valores por '+basisLabels[r.basis].toLocaleLowerCase('pt-BR')+'; transferências não integram receitas e despesas.');pdf.chart(r.monthly);
 pdf.section('Indicadores do intervalo');
 pdf.table('Indicadores do intervalo',[c('Indicador',190),c('Valor',CW-190,'right')],rows([['Lançamentos lógicos',String(s.count)],['Total movimentado sem transferências',value(s.receitas+s.despesas)],['Transferências (uma vez por origem)',value(s.transferencias)+' / '+s.transferCount+' operação(ões)'],['Média diária de despesas / receitas',value(a.averageExpenseDay)+' / '+value(a.averageIncomeDay)],['Maior despesa / receita',value(s.largestExpense)+' / '+value(s.largestIncome)],['Despesas parceladas / recorrentes não parceladas',value(s.parceladas)+' / '+value(s.recorrentes)],['Receitas efetivadas / despesas efetivadas',value(s.receitasEfetivas)+' / '+value(s.despesasEfetivas)]]));
 pdf.newPage('Evolução e comparação');
 pdf.paragraph('Comparação: '+pt(p.start)+' - '+pt(p.end)+'. '+(r.filters.comparacao==='year'?'Intervalo deslocado 12 meses.':'Período anterior de igual duração.')+' Mesmos filtros da seleção atual.');
 pdf.table('Comparação',[c('Indicador',135),c('Atual',128,'right'),c('Comparativo',128,'right'),c('Diferença',CW-391,'right')],rows([['Receitas',value(s.receitas),value(p.receitas),value(s.receitas-p.receitas)],['Despesas',value(s.despesas),value(p.despesas),value(s.despesas-p.despesas)],['Resultado',value(s.resultado),value(p.resultado),value(s.resultado-p.resultado)],['Transferências',value(s.transferencias),value(p.transferencias),value(s.transferencias-p.transferencias)]]));
 pdf.section('Demonstrativo por mês');
 pdf.table('Demonstrativo por mês',[c('Mês',55),c('Receitas',95,'right'),c('Despesas',95,'right'),c('Resultado',95,'right'),c('Acumulado',95,'right'),c('Transferências',CW-435,'right')],[...rows(r.monthly.map((x:any)=>[pt(x.period),value(x.receitas),value(x.despesas),value(x.resultado),value(x.cumulative),value(x.transferencias)])),{values:['TOTAL',value(s.receitas),value(s.despesas),value(s.resultado),value(s.resultado),value(s.transferencias)],strong:true}]);
 pdf.newPage('Movimentação por conta');pdf.paragraph('Transferências são exibidas nas duas direções por conta; o total geral de transferências da capa conta cada origem apenas uma vez.');
 pdf.table('Movimentação por conta',[c('Conta',100),c('Receitas',69,'right'),c('Despesas',69,'right'),c('Transf. entrada',71,'right'),c('Transf. saída',71,'right'),c('Pag. avulsos',72,'right'),c('Mov. líquido',CW-452,'right')], [...rows(r.accounts.map((x:any)=>[x.name,value(x.receitas),value(x.despesas),value(x.transfIn),value(x.transfOut),value(x.externalPayments??0),value(x.net)])),{values:['TOTAL',value(r.accountTotals.receitas),value(r.accountTotals.despesas),value(r.accountTotals.transfIn),value(r.accountTotals.transfOut),value(r.accountTotals.externalPayments??0),value(r.accountTotals.net)],strong:true}]);
 if(r.complete){pdf.section('Saldos de referência por conta','Saldo inicial cadastrado + movimentos anteriores à base escolhida. Não é extrato bancário; projetado inclui programações.');pdf.table('Saldos de referência',[c('Conta',143),c('Inicial proj.',94,'right'),c('Final proj.',94,'right'),c('Inicial efet.',94,'right'),c('Final efet.',CW-425,'right')],[...rows(r.accounts.map((x:any)=>[x.name,value(x.opening),value(x.closing),value(x.openingEffective),value(x.closingEffective)])),{values:['TOTAL',value(r.accountTotals.opening),value(r.accountTotals.closing),value(r.accountTotals.openingEffective),value(r.accountTotals.closingEffective)],strong:true}]);}
 else pdf.paragraph('Saldos de referência omitidos: os filtros de lançamento representam somente parte do movimento das contas.');
 pdf.newPage('Categorias e subcategorias');
 pdf.paragraph('As linhas das subcategorias integram o subtotal da categoria. O total geral não soma as subcategorias novamente.');const dy=pdf.y;pdf.distribution(r.categories,s.despesas,'despesas','Despesas por categoria',M,dy,(CW-22)/2);pdf.distribution(r.categories,s.receitas,'receitas','Receitas por categoria',M+(CW+22)/2,dy,(CW-22)/2);pdf.y+=142;
 pdf.table('Categorias e subcategorias',[c('Categoria / subcategoria',CW-308),c('Receitas',92,'right'),c('Despesas',92,'right'),c('Resultado',88,'right'),c('Qtd.',36,'right')],[...r.categoryTree.flatMap((x:any)=>[{values:[x.name,value(x.receitas),value(x.despesas),value(x.resultado),x.count],strong:true,accent:true,fill:categoryTint(x.color,.76),accentColor:categoryTint(x.color,.05)},...x.children.map((z:any,i:number)=>({values:['  - '+z.name,value(z.receitas),value(z.despesas),value(z.resultado),z.count],fill:categoryTint(x.color,i%2?.95:.89)}))]),{values:['TOTAL GERAL',value(s.receitas),value(s.despesas),value(s.resultado),s.receitaCount+s.despesaCount],strong:true}]);
 pdf.section('Principais variações de despesa','Categorias presentes no período atual ou comparativo, ordenadas pela variação absoluta.');
 pdf.table('Variações por categoria',[c('Categoria',CW-303),c('Atual',101,'right'),c('Comparação',101,'right'),c('Diferença',101,'right')],rows(r.categoryComparison.slice(0,15).map((x:any)=>[x.name,value(x.despesas),value(x.previousExpense),value(x.expenseDelta)])));
 pdf.major('Origens de receitas e maiores gastos',225);
 for(const [title,list] of [['Receitas por descrição',a.incomeDescriptions],['Despesas por descrição',a.expenseDescriptions]] as const){pdf.section(title,'Até 15 descrições de maior valor, agrupadas pelo texto cadastrado.');pdf.table(title,[c('Descrição',CW-155),c('Quantidade',66,'right'),c('Total',89,'right')],rows(list.slice(0,15).map((x:any)=>[x.name,x.count,value(x.value)])));}
 for(const [title,list] of [['10 maiores receitas',a.topIncome],['10 maiores despesas',a.topExpense]] as const){pdf.section(title);pdf.table(title,[c('Período',60),c('Descrição / categoria',CW-235),c('Conta',82),c('Valor',93,'right')],rows(list.map((x:any)=>[pt(x.period),x.Descricao+' | '+(x.Categoria||'Sem categoria'),x.NomeConta,value(x.amount)])));}
 pdf.major('Transferências e critérios',205);
 pdf.table('Transferências entre contas',[c('Origem',CW/2-65),c('Destino',CW/2-65),c('Qtd.',40,'right'),c('Total',90,'right')],rows(a.transferRoutes.map((x:any)=>[x.origin,x.destination,x.count,value(x.value)])));
 pdf.section('Critérios de cálculo');
 pdf.paragraph('Valores em centavos; receitas e despesas classificadas pelo tipo do lançamento. Parcela antecipada aparece na competência ou data registrada após a alteração. Pagamento de cartão por transferência não é uma nova despesa. Efetivado significa data de pagamento registrada até a data atual, ou status legado na ausência de data.');
 if(a.undated)pdf.paragraph(a.undated+' lançamento(s) sem data válida na base escolhida ficaram fora do intervalo.');
 pdf.paragraph('Sem informações externas de bancos ou operadoras. As médias diárias consideram todos os dias corridos do intervalo, inclusive dias sem lançamento. Resultado acumulado soma os resultados mensais do intervalo; não representa patrimônio.');
 if(mode==='detailed'){pdf.newPage('Lançamentos detalhados');pdf.paragraph('Todos os lançamentos lógicos dos filtros. Transferências são apresentadas pela origem e identificadas como tal.');
  pdf.table('Lançamentos detalhados',[c('Período / pgto.',73),c('Descrição / categoria',CW-305),c('Conta / destino',94),c('Tipo',53),c('Valor',85,'right')],rows(r.rows.map((x:any)=>[pt(x.period)+' | '+date(x.DataPagamento),String(x.Descricao||'')+' | '+(x.Categoria||'Sem categoria')+(x.SubCategoria?' / '+x.SubCategoria:'')+(x.Parcelado?' | Parcela '+x.NumeroParcela+'/'+x.TotalParcelas:''),x.NomeConta+(x.TipoTransacao===3?' > '+(x.Destino||'Sem destino'):''),x.TipoTransacao===1?'Receita':x.TipoTransacao===2?'Despesa':'Transf.',value(x.amount)])));
 }
 return pdf.finish();
}
