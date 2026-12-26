/* Banco inicial de Simulados — 50 questões autorais. Valores fictícios. */
(function(root){
"use strict";
const banco=[];
const dinheiro=n=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n);
const num=n=>new Intl.NumberFormat("pt-BR",{maximumFractionDigits:4}).format(n);
const pct=n=>num(n)+"%";
const add=(id,tema,nivel,enunciado,certo,distratores,resolucao,formatar=dinheiro)=>{
  const opcoes=[certo,...distratores].map(formatar);
  if(new Set(opcoes).size!==4) throw Error("Alternativas repetidas: "+id);
  banco.push({id,tema,nivel,enunciado,alternativas:opcoes,correta:0,resolucao,valor:certo});
};
const p=(id,nivel,ctx,c,t,op)=>{
  const taxa=t/100, j=c*taxa, m=c+(op==="desconto"?-j:j);
  const alvo=op==="parte"?j:m;
  add(id,"porcentagem",nivel,ctx,alvo,op==="parte"?[c-j,j*2,j/2]:[op==="desconto"?c+j:c-j,j,c],op==="parte"?
    num(t)+"% de "+dinheiro(c)+" = "+dinheiro(c)+" × "+num(taxa)+" = "+dinheiro(j)+".":
    "Valor da variação: "+dinheiro(c)+" × "+num(taxa)+" = "+dinheiro(j)+". Preço final: "+dinheiro(c)+(op==="desconto"?" − ":" + ")+dinheiro(j)+" = "+dinheiro(m)+".");
};
p("P01","basico","Uma mochila custa R$ 120,00 e tem desconto de 25%. Qual é o preço após o desconto?",120,25,"desconto");
p("P02","basico","Uma família recebe R$ 2.400,00 e reserva 10% para a poupança. Quanto ela reserva?",2400,10,"parte");
p("P03","basico","Uma conta de R$ 80,00 aumentou 15%. Qual é o novo valor?",80,15,"acrescimo");
p("P04","basico","Uma bicicleta de R$ 800,00 está com desconto de 12,5%. Qual será o preço?",800,12.5,"desconto");
p("P05","intermediario","Uma oficina recebeu R$ 1.280,00 e gastou 35% com materiais. Qual foi o gasto?",1280,35,"parte");
add("P06","porcentagem","intermediario","Um produto passou de R$ 250,00 para R$ 200,00. Qual foi a taxa de desconto?",20,[25,50,80],"Desconto = 250 − 200 = R$ 50,00. Taxa = 50 ÷ 250 × 100 = 20%.",pct);
add("P07","porcentagem","intermediario","Um orçamento de R$ 1.500,00 destina R$ 375,00 à alimentação. Que porcentagem é essa?",25,[15,20,40],"375 ÷ 1.500 × 100 = 25%.",pct);
add("P08","porcentagem","avancado","Um fone passou de R$ 150,00 para R$ 180,00 e depois recebeu desconto de 20%. Qual é o preço final?",144,[150,156,120],"Primeiro: 150 × 1,20 = 180. Depois: 180 × 0,80 = R$ 144,00.");
add("P09","porcentagem","avancado","Após um desconto de 15%, um tênis custa R$ 204,00. Qual era o preço original?",240,[234.6,219,250],"204 = preço original × 0,85. Logo, 204 ÷ 0,85 = R$ 240,00.");
add("P10","porcentagem","avancado","Uma tarifa de R$ 100,00 aumentou 10% e depois mais 20%. Qual foi o aumento percentual total?",32,[30,22,20],"Fator total = 1,10 × 1,20 = 1,32. Aumento: (1,32 − 1) × 100 = 32%.",pct);

function simples(id,nivel,ctx,C,i,t,alvo){
 const j=C*i*t/100,m=C+j;
 let v,d,r="J = C × i × t = "+dinheiro(C)+" × "+num(i/100)+" × "+num(t)+" = "+dinheiro(j)+".";
 if(alvo==="juros"){v=j;d=[C*i/100,j+C,j*2];}
 else if(alvo==="montante"){v=m;d=[C,j,C+C*i/100];r+=" M = C + J = "+dinheiro(m)+".";}
 else if(alvo==="capital"){v=C;d=[j,m,C*2];r="C = J ÷ (i × t) = "+dinheiro(j)+" ÷ ("+num(i/100)+" × "+t+") = "+dinheiro(C)+".";}
 else if(alvo==="taxa"){v=i;d=[i*t,i/2,i+1];r="i = J ÷ (C × t) = "+num(j)+" ÷ ("+num(C)+" × "+t+") = "+num(i/100)+" = "+pct(i)+" ao mês.";}
 else {v=t;d=[t+1,t*2,t-1];r="t = J ÷ (C × i) = "+num(j)+" ÷ ("+num(C)+" × "+num(i/100)+") = "+t+" meses.";}
 add(id,"simples",nivel,ctx,v,d,r,alvo==="taxa"?pct:alvo==="tempo"?n=>num(n)+" meses":dinheiro);
}
simples("S01","basico","Um empréstimo fictício de R$ 500,00 tem juros simples de 2% ao mês durante 3 meses. Quanto se paga de juros?",500,2,3,"juros");
simples("S02","basico","R$ 800,00 rendem juros simples de 2% ao mês durante 5 meses. Qual será o montante?",800,2,5,"montante");
simples("S03","basico","Uma dívida de R$ 1.200,00 tem juros simples de 1% ao mês por 4 meses. Qual será o valor dos juros?",1200,1,4,"juros");
simples("S04","basico","R$ 350,00 são aplicados a juros simples de 4% ao mês durante 3 meses. Qual é o montante?",350,4,3,"montante");
simples("S05","basico","Uma pessoa toma R$ 2.000,00 emprestados a juros simples de 3% ao mês por 6 meses. Qual é o total de juros?",2000,3,6,"juros");
simples("S06","intermediario","Uma aplicação rende R$ 90,00 de juros simples em 3 meses, a 2% ao mês. Qual é o capital inicial?",1500,2,3,"capital");
simples("S07","intermediario","Um capital de R$ 1.000,00 gerou R$ 120,00 em juros simples em 4 meses. Qual é a taxa mensal?",1000,3,4,"taxa");
simples("S08","intermediario","Um empréstimo de R$ 600,00 gerou R$ 72,00 em juros simples à taxa de 2% ao mês. Qual foi o prazo?",600,2,6,"tempo");
simples("S09","intermediario","Uma aplicação de R$ 2.500,00 rende juros simples de 1,2% ao mês durante um semestre (6 meses). Qual é o montante?",2500,1.2,6,"montante");
simples("S10","intermediario","Uma dívida de R$ 1.800,00 sofre juros simples de 1,5% ao mês em um trimestre (3 meses). Quanto serão os juros?",1800,1.5,3,"juros");
add("S11","simples","avancado","Em juros simples, um capital de R$ 2.000,00 chega a R$ 2.360,00 em 6 meses. Qual é a taxa mensal?",3,[6,18,2],"J = 2.360 − 2.000 = 360. i = 360 ÷ (2.000 × 6) = 0,03 = 3% ao mês.",pct);
add("S12","simples","avancado","Um capital de R$ 900,00 chega a R$ 1.062,00 a juros simples de 3% ao mês. Quantos meses se passaram?",6,[3,9,12],"J = 1.062 − 900 = 162. t = 162 ÷ (900 × 0,03) = 6 meses.",n=>num(n)+" meses");
add("S13","simples","avancado","Uma aplicação com juros simples de 18% ao ano (taxa proporcional de 1,5% ao mês) dura 8 meses. Se o capital é R$ 2.400,00, qual é o montante?",2688,[2436,2832,2544],"J = 2.400 × 0,015 × 8 = 288. M = 2.400 + 288 = R$ 2.688,00.");
add("S14","simples","avancado","A juros simples de 2,5% ao mês por 8 meses, o montante foi R$ 1.800,00. Qual era o capital?",1500,[1440,1620,1800],"M = C × (1 + i × t). C = 1.800 ÷ (1 + 0,025 × 8) = R$ 1.500,00.");
add("S15","simples","avancado","Uma aplicação de R$ 1.250,00 a juros simples rendeu R$ 125,00 em 5 meses. Qual é a taxa mensal?",2,[10,2.5,5],"i = 125 ÷ (1.250 × 5) = 0,02 = 2% ao mês.",pct);

function compostos(id,nivel,ctx,C,i,t,alvo){
 const fator=(1+i/100)**t,m=C*fator,j=m-C,s=C*(1+i*t/100);
 let v=alvo==="juros"?j:m;
 const d=alvo==="juros"?[s-C,C*i/100,m]:[s,C,C*(1+i/100)];
 add(id,"compostos",nivel,ctx,v,d,"M = C × (1 + i)ⁿ = "+dinheiro(C)+" × ("+num(1+i/100)+")^"+t+" = "+dinheiro(m)+"."+(alvo==="juros"?" J = M − C = "+dinheiro(j)+".":""));
}
compostos("C01","basico","R$ 1.000,00 são aplicados a juros compostos de 2% ao mês durante 2 meses. Qual é o montante?",1000,2,2,"montante");
compostos("C02","basico","Um valor de R$ 500,00 rende juros compostos de 10% ao mês por 2 meses. Qual será o montante?",500,10,2,"montante");
compostos("C03","basico","Um capital de R$ 800,00 rende juros compostos de 5% ao mês durante 2 meses. Quanto terá rendido de juros?",800,5,2,"juros");
compostos("C04","basico","Uma dívida de R$ 600,00 cresce a juros compostos de 4% ao mês durante 3 meses. Qual é o valor final?",600,4,3,"montante");
compostos("C05","basico","R$ 200,00 rendem juros compostos de 3% ao mês por 2 meses. Qual é o montante?",200,3,2,"montante");
compostos("C06","intermediario","Um capital de R$ 2.000,00 é aplicado a 1,5% ao mês, no regime composto, por 6 meses. Qual é o montante? Arredonde no final.",2000,1.5,6,"montante");
compostos("C07","intermediario","Uma quantia de R$ 1.200,00 rende juros compostos de 2,5% ao mês por 4 meses. Qual é o valor dos juros? Arredonde no final.",1200,2.5,4,"juros");
compostos("C08","intermediario","R$ 900,00 são aplicados a juros compostos de 6% ao trimestre durante 3 trimestres. Qual é o montante?",900,6,3,"montante");
compostos("C09","intermediario","Uma aplicação de R$ 3.000,00 rende juros compostos de 0,8% ao mês por 8 meses. Qual será o montante? Arredonde no final.",3000,.8,8,"montante");
compostos("C10","intermediario","Um capital de R$ 1.500,00 rende juros compostos de 1% ao mês durante 12 meses. Qual é o valor dos juros? Arredonde no final.",1500,1,12,"juros");
add("C11","compostos","avancado","Uma aplicação chega a R$ 1.210,00 após 2 meses a juros compostos de 10% ao mês. Qual era o capital?",1000,[990,1100,1210],"C = M ÷ (1 + i)ⁿ = 1.210 ÷ 1,10² = R$ 1.000,00.");
add("C12","compostos","avancado","R$ 2.000,00 chegam a R$ 2.205,00 em 2 meses no regime composto. Qual é a taxa mensal?",5,[10.25,4.5,2.5],"1 + i = √(2.205 ÷ 2.000) = 1,05. Logo, i = 5% ao mês.",pct);
add("C13","compostos","avancado","R$ 1.000,00 chegam a R$ 1.331,00 a juros compostos de 10% ao mês. Quantos meses se passaram?",3,[2,4,5],"1.331 ÷ 1.000 = 1,331 = 1,10³. Logo, 3 meses.",n=>num(n)+" meses");
add("C14","compostos","avancado","Qual é a taxa efetiva acumulada em 2 meses de uma aplicação fictícia a 3% ao mês no regime composto?",6.09,[6,3,9],"Taxa acumulada = (1,03² − 1) × 100 = 6,09%.",pct);
add("C15","compostos","avancado","Uma aplicação rende R$ 441,00 de juros compostos em 2 anos a 10% ao ano. Qual era o capital?",2100,[2205,2000,4410],"J = C × (1,10² − 1). C = 441 ÷ 0,21 = R$ 2.100,00.");

function comparar(id,nivel,ctx,C,i,t){
 const s=C*(1+i*t/100),m=C*(1+i/100)**t,delta=m-s;
 add(id,"comparacao",nivel,ctx,delta,[m-C,s-C,delta*2],"Montante simples = "+dinheiro(C)+" × (1 + "+num(i/100)+" × "+t+") = "+dinheiro(s)+". Montante composto = "+dinheiro(C)+" × ("+num(1+i/100)+")^"+t+" = "+dinheiro(m)+". Diferença = "+dinheiro(delta)+".");
}
comparar("R01","basico","Dois cálculos sobre R$ 1.000,00 usam 10% ao mês por 2 meses: um simples, outro composto. Quanto a mais resulta do regime composto?",1000,10,2);
comparar("R02","basico","R$ 500,00 são calculados a 10% ao mês por 2 meses nos dois regimes. Qual é a diferença entre os montantes?",500,10,2);
 {
 add("R03","comparacao","basico","Para um capital positivo e uma taxa positiva, depois de apenas um período, qual regime gera maior montante?","Os dois são iguais",["Juros simples","Juros compostos","Não é possível determinar"],"Após um período, ambos calculam C × (1 + i). Os montantes são iguais.",String);
 add("R04","comparacao","intermediario","Em uma tabela mensal de juros, por que a parcela de juros compostos cresce a cada mês (taxa positiva e saldo sem retiradas)?","A taxa incide sobre o saldo acumulado",["A taxa incide sempre só no capital inicial","A taxa aumenta obrigatoriamente a cada mês","O capital inicial diminui todo mês"],"Nos compostos, a base do cálculo é o saldo do período anterior, incluindo juros acumulados.",String);
}
comparar("R05","intermediario","Dois empréstimos fictícios de R$ 2.000,00 usam 5% ao mês por 3 meses, sem tarifas. Qual a diferença entre os montantes composto e simples?",2000,5,3);
comparar("R06","intermediario","Em duas simulações, R$ 1.500,00 crescem a 2% ao mês por 6 meses. Quanto maior é o montante composto? Arredonde no final.",1500,2,6);
comparar("R07","intermediario","R$ 3.000,00 crescem a 4% ao ano por 3 anos. Qual a diferença entre os montantes dos dois regimes?",3000,4,3);
add("R08","comparacao","avancado","Uma dívida de R$ 1.000,00 ficará em aberto por 3 meses. A proposta A cobra 4% ao mês em juros simples; B cobra 4% ao mês em juros compostos. Sem outros custos, qual total é menor?","A: R$ 1.120,00",["B: R$ 1.124,86","A e B: R$ 1.120,00","B: R$ 1.040,00"],"A = 1.000 × (1 + 0,04 × 3) = 1.120. B = 1.000 × 1,04³ = 1.124,864 ≈ R$ 1.124,86. A é menor.",String);
add("R09","comparacao","avancado","R$ 1.000,00 crescem por dois meses. Para igualar o montante de juros compostos de 10% ao mês, qual taxa mensal de juros simples é necessária?",10.5,[10,21,11],"M composto = 1.000 × 1,10² = 1.210. Em simples, 210 ÷ (1.000 × 2) = 0,105 = 10,5%.",pct);
add("R10","comparacao","avancado","Em 2 anos, R$ 5.000,00 geram R$ 1.050,00 de juros. Qual regime, à taxa de 10% ao ano, corresponde a esse resultado?","Compostos",["Simples","Ambos","Nenhum dos dois"],"J simples = 5.000 × 0,10 × 2 = 1.000. J composto = 5.000 × (1,10² − 1) = 1.050. O regime é composto.",String);
if(banco.length!==50)throw Error("Banco incompleto");
const dados={banco,temas:{porcentagem:"Porcentagem",simples:"Juros simples",compostos:"Juros compostos",comparacao:"Comparação entre regimes"},niveis:{basico:"Básico",intermediario:"Intermediário",avancado:"Avançado"}};
if(typeof module!=="undefined")module.exports=dados;else root.SimuladosDados=dados;
})(typeof window!=="undefined"?window:globalThis);
