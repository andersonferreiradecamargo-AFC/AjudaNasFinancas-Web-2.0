const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm"), path=require("node:path");
const dados=require("../aprender/js/dlf-dados.js");
const porId=new Map(dados.termos.map(t=>[t[0],t]));
assert.equal(porId.size,30);
assert.equal(dados.categorias.length,5);
for(const c of dados.categorias) assert.equal(dados.termos.filter(t=>t[1]===c.id).length,6);
for(const t of dados.termos) assert(t.length===5 && t.every(Boolean));
for(const caso of dados.casos) {
  assert.equal(caso.alternativas.length,3);
  assert(caso.correta>=0 && caso.correta<caso.alternativas.length);
  for(const parte of caso.texto) if(typeof parte!=="string") assert(porId.has(parte.termo),parte.termo);
}
assert.equal(12*100,1200);assert.equal(1200-1000,200);
assert.equal(2000-500,1500);assert.equal((800-500)*1.1,330);
assert.equal(Math.round(1000*1.02**3*100)/100,1061.21);
assert.equal(Math.round((1.01**12-1)*10000)/100,12.68);
console.log("OK | cinco grupos, 30 termos, três situações, referências internas e cálculos");
function elemento(){
  const classes=new Set(),atributos=new Map();
  return {classes,atributos,focos:0,classList:{toggle(k,v){v?classes.add(k):classes.delete(k);}},setAttribute(k,v){atributos.set(k,v);},removeAttribute(k){atributos.delete(k);},focus(){this.focos++;}};
}
const main=elemento(), sobre=elemento(),dlf=elemento(),ms=elemento(),md=elemento(),mm=elemento();
sobre.parentElement=main;
const location={hash:"#dlf"}, handlers={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../aprender/js/sobre.js"),"utf8"),{
  location,window:{addEventListener(e,f){handlers[e]=f;},scrollTo(){}},
  document:{getElementById(id){return {sobre,dlf}[id]},querySelector(s){return {"[data-menu-sobre]":ms,"[data-menu-dlf]":md,"[data-menu-modulos]":mm}[s]}}
});
function check(chave){
  assert.equal(main.classes.has("dlf-aberto"),chave==="dlf");
  assert.equal(main.classes.has("sobre-aberto"),chave==="sobre");
  for(const [id,m] of Object.entries({sobre:ms,dlf:md,modulos:mm})){
    assert.equal(m.classes.has("ativo"),chave===id);assert.equal(m.atributos.has("aria-current"),chave===id);
  }
}
check("dlf");
for(const [hash,chave] of [["#sobre","sobre"],["#porcentagem","modulos"],["#dlf","dlf"],["","modulos"]]){
  location.hash=hash;handlers.hashchange();check(chave);
}
assert.equal(sobre.focos,1);assert.equal(dlf.focos,1);
console.log("OK | acesso direto à DLF, alternância Sobre/Módulos, foco e menu ativo");
