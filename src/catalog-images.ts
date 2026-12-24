// User-selected images are rasterized to a small PNG in the browser. The server
// accepts only validated, bounded raster bytes and stores them with the financial DB.
import {createHash} from 'node:crypto';
import {inflateSync,deflateSync} from 'node:zlib';
import type {DB} from './db.ts';

export const imageTable='McaCadastroImagens';
const owner={accounts:'ContaRef',categories:'CategoriaRef',subcategories:'SubcategoriaRef'} as const;
export type ImageKind=keyof typeof owner;
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const maxBytes=320*1024,maxSide=256;
export function ensureCatalogImages(db:DB){
 db.exec(`CREATE TABLE IF NOT EXISTS McaCadastroImagens (
   Id INTEGER PRIMARY KEY,
   ContaRef INTEGER UNIQUE REFERENCES Contas(ContaId) ON DELETE CASCADE,
   CategoriaRef INTEGER UNIQUE REFERENCES Categorias(CategoriaId) ON DELETE CASCADE,
   SubcategoriaRef INTEGER UNIQUE REFERENCES SubCategorias(SubCategoriaId) ON DELETE CASCADE,
   Png BLOB NOT NULL CHECK(length(Png)>0 AND length(Png)<=327680),
   Largura INTEGER NOT NULL CHECK(Largura BETWEEN 1 AND 256),
   Altura INTEGER NOT NULL CHECK(Altura BETWEEN 1 AND 256),
   Revisao TEXT NOT NULL CHECK(length(Revisao)=64),
   CHECK((ContaRef IS NOT NULL)+(CategoriaRef IS NOT NULL)+(SubcategoriaRef IS NOT NULL)=1)
 );`);
}
const crcTable=Array.from({length:256},(_,i)=>{let x=i;for(let j=0;j<8;j++)x=(x&1)?(0xedb88320^(x>>>1)):(x>>>1);return x>>>0;});
function crc(bytes:Uint8Array){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function chunk(type:string,data:Buffer){
 const body=Buffer.concat([Buffer.from(type,'ascii'),data]),header=Buffer.alloc(4),end=Buffer.alloc(4);
 header.writeUInt32BE(data.length);end.writeUInt32BE(crc(body));return Buffer.concat([header,body,end]);
}
function bad():never{throw Error('Imagem inválida. Escolha uma imagem compatível para convertê-la em PNG.');}
export type ParsedImage={png:Buffer,width:number,height:number,revision:string};
export function parseCatalogImage(value:unknown):ParsedImage{
 if(typeof value!=='string'||!value.startsWith('data:image/png;base64,')||value.length>Math.ceil(maxBytes*4/3)+32)bad();
 const encoded=value.slice(22);
 if(!encoded||encoded.length%4!==0||! /^[A-Za-z0-9+/]+={0,2}$/.test(encoded))bad();
 const input=Buffer.from(encoded,'base64');
 if(input.length>maxBytes||input.length<45||!input.subarray(0,8).equals(signature)||input.toString('base64')!==encoded)bad();
 let at=8,header:Buffer|null=null,palette:Buffer|null=null,transparency:Buffer|null=null,ended=false,dataEnded=false;
 let width=0,height=0,kind=0,channels=0;const blocks:Buffer[]=[];
 while(at<input.length){
  if(at+12>input.length||ended)bad();
  const len=input.readUInt32BE(at);if(len>input.length-at-12)bad();
  const type=input.toString('ascii',at+4,at+8),body=input.subarray(at+4,at+8+len),data=input.subarray(at+8,at+8+len);
  if(!/^[A-Za-z]{4}$/.test(type)||crc(body)!==input.readUInt32BE(at+8+len))bad();
  at+=len+12;
  if(!header&&type!=='IHDR')bad();
  if(blocks.length&&type!=='IDAT')dataEnded=true;
  if(type==='IHDR'){
   if(header||len!==13)bad();header=Buffer.from(data);width=data.readUInt32BE(0);height=data.readUInt32BE(4);kind=data[9];
   channels=({0:1,2:3,3:1,4:2,6:4} as Record<number,number>)[kind];
   if(!width||!height||width>maxSide||height>maxSide||data[8]!==8||!channels||data[10]||data[11]||data[12])bad();
  }else if(type==='PLTE'){
   if(palette||blocks.length||!len||len%3||len>768||[0,4].includes(kind))bad();palette=Buffer.from(data);
  }else if(type==='tRNS'){
   if(transparency||blocks.length||kind===0&&len!==2||kind===2&&len!==6||kind===3&&(!palette||!len||len>palette.length/3)||![0,2,3].includes(kind))bad();transparency=Buffer.from(data);
  }else if(type==='IDAT'){
   if(dataEnded||kind===3&&!palette)bad();blocks.push(Buffer.from(data));
  }else if(type==='IEND'){
   if(len||!blocks.length||at!==input.length)bad();ended=true;
  }else if(type[0]===type[0].toUpperCase())bad(); // Unknown critical chunk.
 }
 if(!header||!ended)bad();
 const stride=width*channels+1,limit=stride*height;
 let raw:Buffer;try{raw=inflateSync(Buffer.concat(blocks),{maxOutputLength:limit});}catch{bad();}
 if(raw!.length!==limit)bad();
 for(let i=0;i<raw!.length;i+=stride)if(raw![i]>4)bad();
 // Rebuild from bounded scanlines, dropping textual/EXIF/profile/animation chunks
 // and any trailing compressed payload. Only PNG raster data is ever served.
 const png=Buffer.concat([signature,chunk('IHDR',header),...(palette?[chunk('PLTE',palette)]:[]),...(transparency?[chunk('tRNS',transparency)]:[]),chunk('IDAT',deflateSync(raw!,{level:6})),chunk('IEND',Buffer.alloc(0))]);
 if(png.length>maxBytes)bad();
 return {png,width,height,revision:createHash('sha256').update(png).digest('hex')};
}
function key(kind:string){if(!Object.hasOwn(owner,kind))throw Error('Tipo de imagem inválido.');return owner[kind as ImageKind];}
export function catalogImageMeta(db:DB){
 const records=db.prepare('SELECT ContaRef,CategoriaRef,SubcategoriaRef,Revisao FROM McaCadastroImagens').all() as any[];
 const result:Record<ImageKind,Record<string,string>>={accounts:{},categories:{},subcategories:{}};
 for(const r of records)for(const kind of Object.keys(owner) as ImageKind[]){const id=r[owner[kind]];if(id!=null&&/^[a-f0-9]{64}$/.test(r.Revisao))result[kind][String(id)]=r.Revisao;}
 return result;
}
export function getCatalogImage(db:DB,kind:string,id:number){
 if(!Number.isSafeInteger(id)||id<1)throw Error('Cadastro inválido.');
 const row=db.prepare('SELECT Png,Largura,Altura,Revisao FROM McaCadastroImagens WHERE '+key(kind)+'=?').get(id) as any;
 if(!row)return null;
 // Imported legacy backups are not trusted as executable image input.
 return parseCatalogImage('data:image/png;base64,'+Buffer.from(row.Png).toString('base64'));
}
export function writeCatalogImage(db:DB,kind:ImageKind,id:number,image:unknown){
 if(image===undefined)return;const col=key(kind);
 if(image===null){db.prepare('DELETE FROM McaCadastroImagens WHERE '+col+'=?').run(id);return;}
 const v=parseCatalogImage(image);
 db.prepare('INSERT INTO McaCadastroImagens('+col+',Png,Largura,Altura,Revisao) VALUES (?,?,?,?,?) ON CONFLICT('+col+') DO UPDATE SET Png=excluded.Png,Largura=excluded.Largura,Altura=excluded.Altura,Revisao=excluded.Revisao').run(id,v.png,v.width,v.height,v.revision);
}
