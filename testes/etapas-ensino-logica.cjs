/* Testes da matriz e da integração de navegação; renderização é conferida à parte. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const data=require('../aprender/js/etapas-ensino-dados.js');
assert.deepEqual(Object.keys(data),['infantil','iniciais','finais','medio']);
assert.deepEqual(Object.values(data).map(s=>s.anos.length),[1,5,4,1]);
for(const item of Object.values(data).flatMap(s=>s.anos)){
  for(const k of ['ano','conteudos','bncc','enfoque']) assert.ok(item[k]);
  assert(Array.isArray(item.atividades));
}
function elemento(){
 const e={classes:new Set(),attrs:new Map(),setAttribute(k,v){this.attrs.set(k,v)},removeAttribute(k){this.attrs.delete(k)},focus(){this.focused=true}};
 e.classList={toggle(k,v){v?e.classes.add(k):e.classes.delete(k)}}; return e;
}
const els={};for(const k of ['main','sobre','dlf','simulados','etapas-ensino','modulos','etapas','nav-sobre','nav-dlf','nav-simulados'])els[k]=elemento();
els.sobre.parentElement=els.main;
const location={hash:'#etapas-ensino'},listeners={};
const document={getElementById:k=>els[k],querySelector:s=>els[({'[data-menu-sobre]':'nav-sobre','[data-menu-dlf]':'nav-dlf','[data-menu-simulados]':'nav-simulados','[data-menu-modulos]':'modulos','[data-menu-etapas]':'etapas'})[s]]};
const window={addEventListener:(name,fn)=>listeners[name]=fn,scrollTo(){}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../aprender/js/sobre.js'),'utf8'),{document,window,location});
assert(els.main.classes.has('ee-aberto'));assert(els.etapas.attrs.has('aria-current'));
for(const [hash,cls,menu] of [['#dlf','dlf-aberto','nav-dlf'],['#simulados','sim-aberto','nav-simulados'],['#sobre','sobre-aberto','nav-sobre'],['#porcentagem',null,'modulos'],['#etapas-ensino','ee-aberto','etapas']]){
 location.hash=hash;listeners.hashchange();assert.equal(els.main.classes.size,cls?1:0);
 if(cls) assert(els.main.classes.has(cls)); assert(els[menu].attrs.has('aria-current'));
}
console.log('OK: quatro etapas, 11 linhas curriculares, hash direto e retorno aos módulos.');
