/* Banco, seleção, pontuação e correspondência dos arquivos. */
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const D=require("../aprender/js/simulados-dados.js"),S=require("../aprender/js/simulados.js"),A=require("../aprender/js/simulados-arquivos.js");
const esperado={
 P01:90,P02:240,P03:92,P04:700,P05:448,P06:20,P07:25,P08:144,P09:240,P10:32,
 S01:30,S02:880,S03:48,S04:392,S05:360,S06:1500,S07:3,S08:6,S09:2680,S10:81,S11:3,S12:6,S13:2688,S14:1500,S15:2,
 C01:1040.40,C02:605,C03:82,C04:674.92,C05:212.18,C06:2186.89,C07:124.58,C08:1071.91,C09:3197.46,C10:190.24,C11:1000,C12:5,C13:3,C14:6.09,C15:2100,
 R01:10,R02:5,R03:"Os dois são iguais",R04:"A taxa incide sobre o saldo acumulado",R05:15.25,R06:9.24,R07:14.59,R08:"A: R$ 1.120,00",R09:10.5,R10:"Compostos"
};
assert.equal(D.banco.length,50);assert.equal(Object.keys(esperado).length,50);assert.equal(new Set(D.banco.map(q=>q.id)).size,50);
const contagens={porcentagem:10,simples:15,compostos:15,comparacao:10};
for(const [t,n] of Object.entries(contagens))assert.equal(D.banco.filter(q=>q.tema===t).length,n);
for(const q of D.banco){assert(q.resolucao&&q.enunciado);assert.equal(new Set(q.alternativas).size,4);const v=typeof q.valor==="number"?Math.round(q.valor*100)/100:q.valor;assert.equal(v,esperado[q.id],q.id);}
let filtros=0,sorteios=0;
for(const t of ["todos",...Object.keys(D.temas)])for(const n of ["todos",...Object.keys(D.niveis)]){
 const pool=S.filtrar(D.banco,t,n);assert(pool.length>0);filtros++;
 for(let k=1;k<=pool.length;k++){
  const sorteio=S.selecionar(D.banco,t,n,k);sorteios++;
  assert.equal(sorteio.length,k);assert.equal(new Set(sorteio.map(q=>q.id)).size,k);
  for(const q of sorteio){const original=pool.find(x=>x.id===q.id);assert(original);assert.equal(q.alternativas[q.correta],original.alternativas[original.correta]);assert.equal(new Set(q.alternativas).size,4);}
  assert.equal(S.resultado(sorteio,sorteio.map(q=>q.correta)),k);assert.equal(S.resultado(sorteio,sorteio.map(q=>(q.correta+1)%4)),0);
 }
}
const questoes=S.selecionar(D.banco,"todos","todos",50);
const m={questoes,escola:"Escola & testes",titulo:"Atividade — teste",gabarito:true,resolucao:true};
const linhas=A.linhas(m);let g=linhas.findIndex(b=>b.texto==="Gabarito"),r=linhas.findIndex(b=>b.texto==="Resolução comentada");
assert(g>0&&r>g);questoes.forEach((q,i)=>{const texto=(i+1)+". "+"ABCD"[q.correta]+") "+q.alternativas[q.correta];assert.equal(linhas[g+1+i].texto,texto);assert.equal(linhas[r+1+2*i].texto,texto);assert.equal(linhas[r+2+2*i].texto,q.resolucao);});
const arq=path.join(os.tmpdir(),"simulado-teste-50.docx");fs.writeFileSync(arq,A.docx(m));
console.log("OK | 50 respostas esperadas; "+filtros+" combinações de filtros; "+sorteios+" sorteios e correções extremas; gabarito e resolução coincidentes; DOCX gerado: "+arq);
// Ida à calculadora e retorno: a persistência recria a tentativa sem novo sorteio.
for(const modo of ["estudo","avaliacao"]){
 const questoes=S.selecionar(D.banco,"compostos","todos",4);
 const respostas=[questoes[0].correta,2,null,null],verificadas=[modo==="estudo",false,false,false];
 const s=S.criarSessao({modo,tema:"compostos",nivel:"todos",questoes,respostas,verificadas,atual:1});
 const salvo=JSON.parse(JSON.stringify(s)),recuperado=S.restaurarSessao(D.banco,salvo);
 assert(recuperado);assert.deepEqual(recuperado.questoes,questoes);assert.deepEqual(recuperado.respostas,respostas);assert.deepEqual(recuperado.verificadas,verificadas);assert.equal(recuperado.atual,1);assert.equal(recuperado.modo,modo);
 assert.equal(S.restaurarSessao(D.banco,{...salvo,atual:99}),null);
 assert.equal(S.restaurarSessao(D.banco,{...salvo,respostas:[9,2,null,null]}),null);
 assert.equal(S.restaurarSessao(D.banco,{...salvo,questoes:[salvo.questoes[0],salvo.questoes[0],...salvo.questoes.slice(2)]}),null);
 const alterado=structuredClone(salvo);alterado.questoes[0].alternativas[0]="Alternativa inválida";assert.equal(S.restaurarSessao(D.banco,alterado),null);
}
console.log("OK | restauração da ordem, alternativas, respostas, posição e correções nos dois modos; sessões inválidas rejeitadas");
// Exportação direta em dois formatos, sem janela de impressão.
for(const [quant,gabarito,resolucao] of [[1,false,false],[10,true,false],[10,false,true],[50,true,true]]){
 const material={questoes:S.selecionar(D.banco,"todos","todos",quant),escola:"EMEF Escola do Hoje",titulo:"Avaliação de Matemática Financeira",gabarito,resolucao};
 const pdf=A.pdf(material),word=A.docx(material);
 assert.equal(Buffer.from(pdf).subarray(0,8).toString(),"%PDF-1.4");
 assert.equal(Buffer.from(word).subarray(0,2).toString(),"PK");
 const base=path.join(os.tmpdir(),"simulado-export-"+quant+"-"+Number(gabarito)+Number(resolucao));
 fs.writeFileSync(base+".pdf",pdf);fs.writeFileSync(base+".docx",word);fs.writeFileSync(base+".json",JSON.stringify(material));
}
console.log("OK | PDF e DOCX gerados para quatro combinações de quantidade, gabarito e resolução");
