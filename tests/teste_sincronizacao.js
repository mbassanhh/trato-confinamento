const fs=require('fs'), vm=require('vm'), assert=require('node:assert/strict');
// Executar: node tests/teste_sincronizacao.js [caminho/index.html]
// Banco simulado; nenhum acesso de rede ou alteração de produção.
const html=process.argv[2]||'index.html';
const source=require('node:child_process').execFileSync('python3',['-c',`
from html.parser import HTMLParser
from pathlib import Path
import sys
class Scripts(HTMLParser):
 def __init__(self): super().__init__(convert_charrefs=False); self.cur=None; self.scripts=[]
 def handle_starttag(self,tag,attrs):
  if tag=='script' and not dict(attrs).get('src'): self.cur=[]
 def handle_data(self,d):
  if self.cur is not None: self.cur.append(d)
 def handle_endtag(self,tag):
  if tag=='script' and self.cur is not None: self.scripts.append(''.join(self.cur)); self.cur=None
p=Scripts(); p.feed(Path(sys.argv[1]).read_text())
for s in p.scripts:
 if 'function tgProdFilaAdicionar' in s: print(s,end=''); break
else: raise SystemExit('Rotinas não encontradas')
`,html],{encoding:'utf8',maxBuffer:10*1024*1024});
function fn(name){
 const re=new RegExp('^(?:async )?function '+name+'\\(', 'm'), m=re.exec(source);
 if(!m)throw Error('missing '+name);
 const start=m.index, line=source.slice(start,source.indexOf('\n',start));
 if(line.endsWith('}'))return line;
 const end=source.indexOf('\n}',start);if(end<0)throw Error('end '+name);
 return source.slice(start,end+2);
}
const names=['tgProdFilaLer','tgProdFilaGravar','tgProdReciboKey','tgProdReciboLer','tgProdReciboConfere','tgProdReciboBanco','tgProdFilaAdicionar','tgProdNome','tgProdEnviar','tgProdSincronizar','tgHomRecuperarCarregamentosBanco','tgProdConferirDistribuicaoFechamento','tgHomResumoSistema','tgHomConfirmarSobra','tgHomSistemaDistribuido','tgHomPlanoValido'];
const code=names.map(fn).join('\n');
const clone=v=>JSON.parse(JSON.stringify(v));
const date='2026-12-26', sys='CONFINAMENTO', ins=[['MILHO',100,'8'],['POLPA',50,'4']], cur=[['BAIA A1',150]], d={fase:'concluido',registros:{I0:100,I1:50,C0:150},planoCongelado:{ingredientes:ins,currais:cur},versaoDieta:'58'};
function setup({day=date,system=sys,closed=false,local=d,banco=true,carregado=150,polpa=50,dist=150,previous=0}={}){
 const mem=new Map(), writes=[], tables={
 tratos_fechamentos:closed?[{data_trato:day,sistema:system}]:[],
 tratos_carregamentos:banco?[{id:'c1',data_trato:day,sistema:system,carga:'1',carregado_kg:carregado}]:[],
 tratos_carregamento_ingredientes:banco?[{carregamento_id:'c1',insumo_id:'8',carregado_kg:100},{carregamento_id:'c1',insumo_id:'4',carregado_kg:polpa}]:[],
 tratos_realizados:dist==null?[]:[{id:'r1',localizacao:'BAIA A1',data_trato:day,sistema:system,trato_1:dist,trato_2:null,trato_3:null,trato_4:null,atualizado_em:'v1'}],
 tratos_configuracao_currais:[{localizacao:'BAIA A1',percentuais:[100,0,0,0],recebe_dieta:true,atualizado_em:day}],
 tratos_ajustes_df:[],cocho_ajustes_previsao:[]};
 let failure=null, nextId=1;
 class Q{
  constructor(t){this.t=t;this.filters=[];this.op='select';}
  select(s){this.fields=s;return this}
  eq(k,v){this.filters.push(r=>String(r[k])===String(v));return this}
  is(k,v){this.filters.push(r=>r[k]==null);return this}
  insert(v){this.op='insert';this.val=v;return this}
  update(v){this.op='update';this.val=v;return this}
  single(){this.one=true;return this}
  then(ok,no){return Promise.resolve().then(()=>{
   if(failure&&failure(this.t,this.op))return {error:{message:'NET/permission denied'}};
   let rows=tables[this.t].filter(r=>this.filters.every(f=>f(r)));
   if(this.op==='insert'){
    if(closed) return {error:{message:'closed mutation'}};
    writes.push([this.t,this.op,clone(this.val)]);
    const val={id:'new'+nextId++, ...clone(this.val)};tables[this.t].push(val);rows=[val];
    if(this.t==='tratos_ajustes_df'&&String(val.observacao).startsWith('FECHAMENTO_MOVEL_DIA:'))tables.tratos_fechamentos.push({data_trato:day,sistema:system});
   }else if(this.op==='update'){
    if(closed)return {error:{message:'closed mutation'}};
    writes.push([this.t,this.op,clone(this.val)]);
    rows.forEach(r=>Object.assign(r,clone(this.val)));
   }
   rows=rows.map(r=>{const c=clone(r);if(this.fields?.includes('tratos_carregamento_ingredientes('))c.tratos_carregamento_ingredientes=clone(tables.tratos_carregamento_ingredientes.filter(i=>i.carregamento_id===r.id));return c});
   return {data:this.one?rows[0]:rows,error:null};
  }).then(ok,no)}
 }
 const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k),key:i=>Array.from(mem.keys())[i],get length(){return mem.size}};
 const el={textContent:'',disabled:false,value:'',};const escolha={value:'nao'},peso={value:''};
 const ctx={console,localStorage:storage,navigator:{onLine:false},supa:{from:t=>new Q(t)},TG_PROD_KEY:'fila',tgProdEmCurso:false,tgProdUltimoErro:'',tgMetasPendentes:false,perfilLogado:'TRATADOR',tgSistema:system,tgHomFicha:{planos:{1:{ingredientes:ins,currais:cur}},versaoDieta:'58',sobraRecebidaKg:previous},tgHomRecuperacaoErro:'',
 tgHomDia:()=>day,tgHomDadosNumero:n=>JSON.parse(storage.getItem('homologacao_tratos_ficha_v1_'+day+'_'+system+'_'+n)||'null')||{fase:'ingredientes',registros:{}},tgHomSalvar:(x,n)=>storage.setItem('homologacao_tratos_ficha_v1_'+day+'_'+system+'_'+n,JSON.stringify(x)),
 tgHomLista:(n,f)=>ctx.tgHomDadosNumero(n).planoCongelado?.[f]||ctx.tgHomFicha.planos[n]?.[f]||[],tgHomItemPendente:(v,j,x,etapa)=>x.registros?.[(etapa==='ingredientes'?'I':'C')+j]==null,tgOrdemChave:n=>n,
 tgHomOfflineStatus:()=>{},tgProdRecuperarNotas:()=>{},tgHomRender:()=>{},tgHomLog:()=>{},tgAtualizarMetas:async()=>{},tgHomSobraKey:()=> 'sobra',tgHomSobraRegistro:()=>storage.getItem('sobra'),tgHomDistribuicaoCompleta:(lista,d)=>lista.every((v,j)=>d.registros['C'+j]!=null),nutriFecharIndicadores:async()=>{},
 document:{getElementById:id=>id==='tgHomPeso'?null:id==='tgHomPesoSobra'?peso:el,querySelector:q=>q.includes('name=')?escolha:el}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 if(local)ctx.tgHomSalvar(clone(local),1);
 return {ctx,tables,writes,storage,el,escolha,peso,fail:f=>failure=f};
}
const obj=x=>clone(x);
const queueIn=(dia=date,sistema=sys,n=1)=>({chave:[dia,sistema,n,'ingredientes'].join('|'),dia,sistema,n,etapa:'ingredientes',versao:'58',itens:[{nome:'MILHO',id:'8',previsto:100,realizado:100},{nome:'POLPA',id:'4',previsto:50,realizado:50}]});
const queueCur=(dia=date,sistema=sys,n=1)=>({chave:[dia,sistema,n,'currais'].join('|'),dia,sistema,n,etapa:'currais',itens:[{nome:'BAIA A1',previsto:150,realizado:150}]});
const tests=[];function test(n,f){tests.push([n,f]);}
test('Carga nova: confirma ingredientes e soma antes do recibo',async()=>{const a=setup({banco:false,dist:null});const r=await a.ctx.tgProdEnviar(queueIn());assert.equal(obj(r).length,2);assert.equal(a.writes.length,3);assert.equal(a.tables.tratos_carregamentos[0].carregado_kg,150);});
test('Confinamento: não reenviar ingredientes já confirmados',async()=>{const a=setup();a.ctx.tgProdFilaGravar([queueIn()]);a.ctx.navigator.onLine=true;await a.ctx.tgProdSincronizar();a.ctx.navigator.onLine=false;a.ctx.tgProdFilaAdicionar(1,d);assert.deepEqual(obj(a.ctx.tgProdFilaLer()).map(v=>v.etapa),['currais']);assert.equal(a.writes.length,0);});
test('Semi: mesma regra, não reenviar ingredientes confirmados',async()=>{const a=setup({system:'SEMI'});a.ctx.tgProdFilaGravar([queueIn(date,'SEMI')]);a.ctx.navigator.onLine=true;await a.ctx.tgProdSincronizar();a.ctx.navigator.onLine=false;a.ctx.tgProdFilaAdicionar(1,d);assert.deepEqual(obj(a.ctx.tgProdFilaLer()).map(v=>v.etapa),['currais']);});
test('Sem recibo: preservar ingredientes e currais na fila',()=>{const a=setup();a.ctx.tgProdFilaAdicionar(1,d);assert.deepEqual(obj(a.ctx.tgProdFilaLer()).map(v=>v.etapa),['ingredientes','currais']);});
test('Retificação administrativa após recibo: atualizar polpa local e preservar distribuição',async()=>{const a=setup({polpa:35,carregado:135,dist:null});a.storage.setItem(a.ctx.tgProdReciboKey(date,sys,1),JSON.stringify([{id:'8',kg:100},{id:'4',kg:50}]));a.ctx.tgProdFilaGravar([queueCur()]);a.ctx.navigator.onLine=true;await a.ctx.tgHomRecuperarCarregamentosBanco();assert.equal(a.ctx.tgHomDadosNumero(1).registros.I1,35);assert.equal(a.ctx.tgHomDadosNumero(1).registros.C0,150);assert.deepEqual(obj(a.ctx.tgProdFilaLer()).map(v=>v.etapa),['currais']);assert.equal(a.writes.length,0);});
test('Retificação sem recibo: não descartar divergência',async()=>{const a=setup({polpa:35,carregado:135});await assert.rejects(a.ctx.tgProdEnviar(queueIn()),/INGREDIENTE DIVERGENTE/);assert.equal(a.writes.length,0);});
test('Recibo não emitido se soma inconsistente',async()=>{const a=setup({carregado:149});await assert.rejects(a.ctx.tgProdEnviar(queueIn()),/TOTAL OFICIAL/);});
test('Duplicidade de insumo não valida recibo',()=>{const a=setup();assert.equal(a.ctx.tgProdReciboBanco([{id:'8'},{id:'4'}],[{insumo_id:'8',carregado_kg:100},{insumo_id:'8',carregado_kg:50}],150),null);});
test('Dia fechado: reenviar registros idênticos é conferência, sem escrita',async()=>{const a=setup({closed:true});await a.ctx.tgProdEnviar(queueIn());await a.ctx.tgProdEnviar(queueCur());assert.equal(a.writes.length,0);});
test('Dia fechado: registro divergente ou ausente bloqueia sem escrita',async()=>{const a=setup({closed:true,dist:null});await assert.rejects(a.ctx.tgProdEnviar(queueCur()),/SISTEMA FECHADO/);const b=setup({closed:true,polpa:35,carregado:135});await assert.rejects(b.ctx.tgProdEnviar(queueIn()),/DIVERGENTE/);assert.equal(a.writes.length+b.writes.length,0);});
test('Falha de permissão: preservar fila e não repetir lançamento',async()=>{const a=setup();a.ctx.tgProdFilaGravar([queueIn(),queueCur()]);a.ctx.navigator.onLine=true;a.fail((t,op)=>t==='tratos_fechamentos');await a.ctx.tgProdSincronizar();assert.equal(a.ctx.tgProdFilaLer().length,2);assert.match(a.ctx.tgProdUltimoErro,/permission denied/);assert.equal(a.writes.length,0);a.fail(null);await a.ctx.tgProdSincronizar();assert.equal(a.ctx.tgProdFilaLer().length,0);});
test('Fechamento bloqueado enquanto distribuição estiver pendente',async()=>{const a=setup();a.ctx.tgProdFilaGravar([queueCur()]);await assert.rejects(a.ctx.tgProdConferirDistribuicaoFechamento(date,sys),/PENDENTES/);});
test('Fechamento bloqueado se não há distribuição no banco mesmo com fila vazia',async()=>{const a=setup({dist:null});await assert.rejects(a.ctx.tgProdConferirDistribuicaoFechamento(date,sys),/NÃO CONFIRMADA/);});
test('Fechamento com distribuição confirmada e zero de sobra',async()=>{const a=setup();a.ctx.navigator.onLine=true;await a.ctx.tgHomConfirmarSobra();assert.equal(a.tables.tratos_fechamentos.length,1);assert.equal(a.tables.tratos_ajustes_df[0].quantidade_kg,0);assert.ok(a.storage.getItem('sobra'));});
test('Semi: sobra positiva preservada no fechamento',async()=>{const a=setup({system:'SEMI'});a.ctx.navigator.onLine=true;a.escolha.value='sim';a.peso.value='30';await a.ctx.tgHomConfirmarSobra();assert.equal(a.tables.tratos_ajustes_df[0].quantidade_kg,30);});
test('Sobra numérica física não pode ser inventada',async()=>{const a=setup();a.ctx.navigator.onLine=true;a.escolha.value='sim';a.peso.value='';await a.ctx.tgHomConfirmarSobra();assert.equal(a.writes.length,0);assert.match(a.el.textContent,/PESO FÍSICO/);});
test('Saldo diário considera sobra anterior apenas uma vez',()=>{const a=setup({previous:3417});const v=a.ctx.tgHomResumoSistema();assert.equal(v.carregado,150);assert.equal(v.distribuido,150);assert.equal(v.diferenca,3417);});
test('Validação da sobra: primeiro carregamento salvo não desconta novamente',async()=>{const start=source.indexOf("  if(!Number.isFinite(sobra)||sobra<0)throw Error('SOBRA DA FICHA INVÁLIDA.');");const end=source.indexOf('  const ingredientes=trOrdenarIngredientes',start);const block=source.slice(start,end);assert.ok(start>=0&&end>start);const run=vm.runInNewContext('(async(sobra,cargas,ja)=>{const dia="2026-12-25",sistemaSolicitado="CONFINAMENTO";const supa={from:()=>({select(){return this},eq(){return this},limit(){return Promise.resolve({data:ja?[{id:1}]:[],error:null})}})};'+block+';return cargas;})');assert.deepEqual(obj(await run(3417,[0,0,3281,0],true)),[0,0,3281,0]);assert.deepEqual(obj(await run(500,[1000,2000,0,0],false)),[500,2000,0,0]);await assert.rejects(run(-1,[1000,0,0,0],true));await assert.rejects(run(4000,[1000,2000,0,0],false));});
test('Caso 25/12 real: polpa 1114→350 e total 3311, sem regravar carga fechada',async()=>{
 const dia='2026-12-25',a=setup({day:dia,closed:true,local:null});
 const pesos=[['8',764],['4',350],['29',340],['3',295],['6',52],['7',21],['19',1157],['9',332]];
 const id='6983e44e-535a-4161-bd18-933950c3fe18';
 a.tables.tratos_carregamentos.splice(0,1,{id,data_trato:dia,sistema:sys,carga:'3',carregado_kg:3311});
 a.tables.tratos_carregamento_ingredientes.splice(0,2,...pesos.map(([idIn,kg])=>({carregamento_id:id,insumo_id:idIn,carregado_kg:kg})));
 const lista=pesos.map(([i,kg])=>[i,kg,i]),registros=Object.fromEntries(pesos.map(([i,kg],j)=>['I'+j,i==='4'?1114:kg]));registros.C0=380;
 a.ctx.tgHomSalvar({fase:'concluido',registros,planoCongelado:{ingredientes:lista,currais:[['BAIA A1',369]]}},3);
 const entrada={chave:dia+'|CONFINAMENTO|3|ingredientes',dia,sistema:sys,n:3,etapa:'ingredientes',itens:pesos.map(([i,kg])=>({id:i,nome:i,realizado:i==='4'?1114:kg,previsto:kg}))};
 a.ctx.tgProdFilaGravar([entrada]);a.ctx.navigator.onLine=true;await a.ctx.tgProdSincronizar();
 assert.equal(a.ctx.tgProdFilaLer().length,0);assert.equal(a.ctx.tgHomDadosNumero(3).registros.I1,350);assert.equal(a.ctx.tgHomDadosNumero(3).registros.C0,380);assert.equal(a.writes.length,0);
 assert.equal(a.ctx.tgProdReciboLer(dia,sys,3).reduce((t,v)=>t+v.kg,0),3311);
});
test('Fechamento confirmado no banco: saldo de 25/12 é -208 kg',()=>{const a=setup({previous:3417,local:null});const distrib=[3262,3392,3469];[0,3187,3311].forEach((kg,j)=>a.ctx.tgHomSalvar({fase:'concluido',registros:{I0:kg,C0:distrib[j]},planoCongelado:{ingredientes:[['DIETA',kg,'8']],currais:[['BAIA A1',distrib[j]]]}},j+1));const r=a.ctx.tgHomResumoSistema();assert.equal(r.carregado,6498);assert.equal(r.distribuido,10123);assert.equal(r.diferenca,-208);});
test('Trato não parametrizado (zero automático) não cria distribuição no Semi',()=>{const a=setup({system:'SEMI',local:null});const x={fase:'concluido',registros:{I0:100,I1:50,C0:150,C1:0},planoCongelado:{ingredientes:ins,currais:[['BAIA A1',150],['OUTRO',0]]}};a.ctx.tgProdFilaAdicionar(1,x);assert.equal(a.ctx.tgProdFilaLer().find(v=>v.etapa==='currais').itens.length,1);});
(async()=>{let ok=0;for(const [n,f] of tests){try{await f();console.log('PASS',n);ok++;}catch(e){console.error('FAIL',n,'\n',e.stack)}}console.log('RESULTADO',ok+'/'+tests.length);if(ok!==tests.length)process.exitCode=1})();
