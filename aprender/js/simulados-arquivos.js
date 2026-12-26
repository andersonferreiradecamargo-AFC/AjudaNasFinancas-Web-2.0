/* Exportação PDF A4 e DOCX sem dependências externas. */
(function(root){
"use strict";
const letras="ABCD";
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
function linhas(material){
 const {questoes,escola,titulo,gabarito,resolucao}=material;
 const blocos=[{tipo:"titulo",texto:titulo}];
 if(escola) blocos.push({tipo:"texto",texto:escola});
 blocos.push({tipo:"texto",texto:"Nome: __________________________________ Turma: ______ Data: ____/____/______"},{tipo:"texto",texto:"Assinale uma alternativa por questão. Registre seus cálculos no espaço disponível. Arredonde valores monetários ao centavo apenas no final."});
 questoes.forEach((q,i)=>{
   blocos.push({tipo:"questao",texto:(i+1)+". "+q.enunciado});
   q.alternativas.forEach((x,k)=>blocos.push({tipo:"alternativa",texto:letras[k]+") "+x}));
   blocos.push({tipo:"calculos",texto:"Cálculos: ___________________________________________________"},{tipo:"calculos",texto:"_____________________________________________________________"});
 });
 blocos.push({tipo:"autoria",texto:"Ajuda nas Finanças — Anderson Ferreira de Camargo"});
 if(gabarito){
   blocos.push({tipo:"pagina",texto:"Gabarito"});
   questoes.forEach((q,i)=>blocos.push({tipo:"texto",texto:(i+1)+". "+letras[q.correta]+") "+q.alternativas[q.correta]}));
 }
 if(resolucao){
   blocos.push({tipo:"pagina",texto:"Resolução comentada"});
   questoes.forEach((q,i)=>blocos.push({tipo:"questao",texto:(i+1)+". "+letras[q.correta]+") "+q.alternativas[q.correta]},{tipo:"texto",texto:q.resolucao}));
 }
 return blocos;
}
function folha(material,documento){
 const div=documento.createElement("div");
 const blocos=linhas(material);
 let grupo=div;
 blocos.forEach(b=>{
   if(b.tipo==="questao"){grupo=documento.createElement("div");grupo.className="sim-folha-item";div.append(grupo);}
   else if(["titulo","pagina","autoria"].includes(b.tipo)){grupo=div;}
   const e=documento.createElement(b.tipo==="titulo"?"h1":b.tipo==="pagina"?"h2":"p");
   if(b.tipo==="pagina") e.className="sim-pagina-separada";
   if(b.tipo==="autoria") e.className="sim-autoria";
   if(b.tipo==="calculos"){e.className="sim-calculos";e.textContent=b.texto.startsWith("Cálculos")?"Cálculos:":"";} else e.textContent=b.texto;
   if(b.tipo==="questao") e.style.fontWeight="bold";
   grupo.append(e);
 });
 return div;
}
const enc=new TextEncoder();
const tipos='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
const rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
function xmlDocumento(material){
 const par=linhas(material).map(b=>{
  const titulo=b.tipo==="titulo"||b.tipo==="pagina";
  const bold=titulo||b.tipo==="questao";
  const pPr='<w:pPr>'+ (b.tipo==="pagina"?'<w:pageBreakBefore/>':"") + (b.tipo==="questao"||b.tipo==="alternativa"?'<w:keepNext/>':"")+'<w:spacing w:after="'+(b.tipo==="questao"?100:b.tipo==="calculos"?180:65)+'"/></w:pPr>';
  return '<w:p>'+pPr+'<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>'+(bold?'<w:b/>':"")+'<w:sz w:val="'+(titulo?32:b.tipo==="autoria"?18:22)+'"/></w:rPr><w:t xml:space="preserve">'+escape(b.texto)+'</w:t></w:r></w:p>';
 }).join("");
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+par+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>';
}
function crc32(a){let c=0xffffffff;for(const x of a){c^=x;for(let i=0;i<8;i++) c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function zip(files){
 const partes=[],centrais=[];let pos=0,centralTam=0;
 const header=(tam)=>{const a=new Uint8Array(tam);const v=new DataView(a.buffer);return [a,(o,x)=>v.setUint16(o,x,true),(o,x)=>v.setUint32(o,x,true)];};
 for(const [nome,txt] of Object.entries(files)){
  const n=enc.encode(nome),d=enc.encode(txt),c=crc32(d);
  const [h,u16,u32]=header(30);u32(0,0x04034b50);u16(4,20);u16(6,0x800);u16(12,0x21);u32(14,c);u32(18,d.length);u32(22,d.length);u16(26,n.length);
  const [z,z16,z32]=header(46);z32(0,0x02014b50);z16(4,20);z16(6,20);z16(8,0x800);z16(14,0x21);z32(16,c);z32(20,d.length);z32(24,d.length);z16(28,n.length);z32(42,pos);
  partes.push(h,n,d);centrais.push(z,n);pos+=h.length+n.length+d.length;centralTam+=z.length+n.length;
 }
 const [fim,f16,f32]=header(22);f32(0,0x06054b50);f16(8,Object.keys(files).length);f16(10,Object.keys(files).length);f32(12,centralTam);f32(16,pos);
 const todos=[...partes,...centrais,fim],out=new Uint8Array(todos.reduce((n,a)=>n+a.length,0));let p=0;for(const a of todos){out.set(a,p);p+=a.length;}return out;
}
function docx(material){return zip({"[Content_Types].xml":tipos,"_rels/.rels":rels,"word/document.xml":xmlDocumento(material)});}
// Métricas dos tipos padrão PDF Helvetica e Helvetica-Bold (WinAnsi).
const larguras=[[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]];
const cp1252 = new Map(Array.from("€?‚ƒ„…†‡ˆ‰Š‹Œ?Ž??‘’“”•–—˜™š›œ?žŸ",(c,i)=>[c,128+i]).filter(([c])=>c!=="?"));
function bytesTexto(texto){
 const norm=String(texto).replace(/ⁿ/g,"^n").replace(/√/g,"raiz quadrada de ").replace(/≈/g,"aprox.").replace(/−/g,"-").replace(/ /g," ");
 return Array.from(norm,c=>{
  const n=c.codePointAt(0);
  if(n>=32&&n<=126 || n>=160&&n<=255)return n;
  if(cp1252.has(c))return cp1252.get(c);
  const simples=c.normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  return simples.length===1&&simples.charCodeAt(0)>=32&&simples.charCodeAt(0)<=126?simples.charCodeAt(0):63;
 });
}
function largura(texto,tamanho,negrito){
 return bytesTexto(texto).reduce((s,n)=>s+(larguras[negrito?1:0][n]||556),0)*tamanho/1000;
}
function quebrar(texto,tamanho,negrito,max){
 const saida=[];let linha="";
 for(const trecho of String(texto).replace(/\s+/g," ").trim().split(" ")){
  if(!trecho)continue;
  const candidato=linha?linha+" "+trecho:trecho;
  if(largura(candidato,tamanho,negrito)<=max){linha=candidato;continue;}
  if(linha){saida.push(linha);linha="";}
  for(const c of trecho){
   if(linha&&largura(linha+c,tamanho,negrito)>max){saida.push(linha);linha="";}
   linha+=c;
  }
 }
 if(linha)saida.push(linha);
 return saida.length?saida:[""];
}
function pdf(material){
 const W=595.28,H=841.89,m=42,bottom=49,w=W-2*m;
 const pages=[];let page,y;
 const num=n=>Number(n.toFixed(2)).toString();
 function txt(x,yy,texto,tamanho=11,negrito=false,cor="0.08 0.11 0.15"){
  const hex=bytesTexto(texto).map(b=>b.toString(16).padStart(2,"0")).join("");
  page.push("BT /F"+(negrito?2:1)+" "+num(tamanho)+" Tf "+cor+" rg 1 0 0 1 "+num(x)+" "+num(yy)+" Tm <"+hex+"> Tj ET");
 }
 function linha(x1,yy,x2,cor="0.70 0.73 0.77",grossura=.5){
  page.push(cor+" RG "+num(grossura)+" w "+num(x1)+" "+num(yy)+" m "+num(x2)+" "+num(yy)+" l S");
 }
 function nova(){page=[];pages.push(page);y=H-m;}
 function garantir(h){if(y-h<bottom)nova();}
 function plano(b){
  let size=11,bold=false,indent=0,antes=0,depois=3,cor="0.08 0.11 0.15";
  if(b.tipo==="titulo"||b.tipo==="pagina"){size=17;bold=true;depois=12;cor="0.06 0.17 0.32";}
  if(b.tipo==="questao"){bold=true;antes=7;depois=4;}
  if(b.tipo==="alternativa"){indent=12;size=10.5;depois=2;}
  if(b.tipo==="calculos")return {...b,altura:19,calculos:true};
  if(b.tipo==="autoria"){size=9;antes=6;cor="0.29 0.33 0.37";}
  const ls=quebrar(b.texto,size,bold,w-indent),passo=size*1.28;
  return {...b,ls,size,bold,indent,antes,depois,cor,passo,altura:antes+ls.length*passo+depois};
 }
 function desenhar(p){
  if(p.calculos){
   const primeiro=p.texto.startsWith("Cálculos");
   if(primeiro)txt(m,y-10,"Cálculos:",10);
   linha(m+(primeiro?51:0),y-13,W-m);
   y-=p.altura;return;
  }
  y-=p.antes;
  for(const l of p.ls){txt(m+p.indent,y-p.size,l,p.size,p.bold,p.cor);y-=p.passo;}
  y-=p.depois;
 }
 nova();
 const blocos=linhas(material);
 for(let i=0;i<blocos.length;){
  const b=blocos[i];
  if(b.tipo==="pagina"){if(page.length)nova();desenhar(plano(b));i++;continue;}
  if(b.tipo==="questao"){
   const grupo=[plano(b)];let j=i+1;
   while(j<blocos.length&&["alternativa","calculos"].includes(blocos[j].tipo))grupo.push(plano(blocos[j++]));
   // Uma resolução comentada também fica unida à sua resposta.
   if(j===i+1&&blocos[j]?.tipo==="texto")grupo.push(plano(blocos[j++]));
   const altura=grupo.reduce((sum,v)=>sum+v.altura,0);
   garantir(altura);
   for(const item of grupo){garantir(item.altura);desenhar(item);}
   i=j;continue;
  }
  const p=plano(b);garantir(p.altura);desenhar(p);i++;
 }
 // Rodapé em todas as folhas: mantém os arquivos úteis quando impressos separadamente.
 const total=pages.length;
 pages.forEach((p,i)=>{
  page=p;linha(m,37,W-m,"0.72 0.75 0.79");
  txt(m,25,"Ajuda nas Finanças",9,false,"0.29 0.33 0.37");
  const t="Página "+(i+1)+" de "+total;txt(W-m-largura(t,9,false),25,t,9,false,"0.29 0.33 0.37");
 });
 const objects=["<< /Type /Catalog /Pages 2 0 R >>","", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
 const refs=[];
 for(const ops of pages){
  const p=objects.length+1,c=p+1;refs.push(p+" 0 R");
  const stream=ops.join("\n")+"\n";
  objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+c+" 0 R >>",
   "<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");
 }
 objects[1]="<< /Type /Pages /Count "+refs.length+" /Kids ["+refs.join(" ")+"] >>";
 let out="%PDF-1.4\n%AjudaNasFinancas\n";const offsets=[0];
 objects.forEach((o,i)=>{offsets.push(out.length);out+=(i+1)+" 0 obj\n"+o+"\nendobj\n";});
 const xref=out.length;
 out+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+
  "trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return enc.encode(out);
}
const tiposDownload={pdf:"application/pdf",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"};
function prepararDownloads(material){
 const bytes={pdf:pdf(material),docx:docx(material)},urls={};
 try{
  for(const tipo of Object.keys(bytes))urls[tipo]=URL.createObjectURL(new Blob([bytes[tipo]],{type:tiposDownload[tipo]}));
 }catch(err){for(const url of Object.values(urls))URL.revokeObjectURL(url);throw err;}
 return {urls,liberar(){for(const url of Object.values(urls))URL.revokeObjectURL(url);}};
}
const api={linhas,folha,docx,pdf,prepararDownloads};
if(typeof module!=="undefined")module.exports=api;else root.SimuladosArquivos=api;
})(typeof window!=="undefined"?window:globalThis);
