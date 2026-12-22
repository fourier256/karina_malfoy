const fs=require('fs'), path=require('path'); global.window=global;
require('../js/expr.js'); const EXPR=global.GAME_EXPR;
const TRIG={};
for(const f of fs.readdirSync('assets/json')) if(f.startsWith('script_')&&f.endsWith('.json'))
  for(const e of JSON.parse(fs.readFileSync(path.join('assets/json',f),'utf8'))) TRIG[e.id]=e.action;
const S={_month:9,_day:1,_year:1991,_coin:1000,_stress:20,_fatigue:10};
const res=n=>(S[n]!==undefined?S[n]:0);
let dialog={text:'',name:''}, bg='', buttons=[], log=[];
const stack=[];
function frame(a){return {a,pc:0};}
function exec(a){
  if(!a) return;
  switch(a.cmd){
    case 'set_var': S[a.var]=EXPR.eval(a.val,res); break;
    case 'set_system_var': S[a.var]=EXPR.eval(a.val,res); break;
    case 'run_if': if(EXPR.test(a.condition,res)){ if(a.trigger_id_true) push(a.trigger_id_true); } else if(a.trigger_id_false) push(a.trigger_id_false); break;
    case 'run': push(a.trigger_id); break;
    case 'set_dialog': dialog={name:a.name||'', text:S[a.text]!==undefined?S[a.text]:String(a.text||'')}; break;
    case 'set_background': bg=a.background; break;
    case 'clear_custom_buttons': buttons=[]; break;
    case 'set_var_dummy': break;
    default: break;
  }
}
function push(id){ if(!TRIG[id]){ log.push('MISSING:'+id); return; } stack.push(frame(TRIG[id])); }
function drain(){
  let wait=false, guard=0;
  while(stack.length && !wait){
    if(++guard>20000){ log.push('LOOP'); return true; }
    const fr=stack[stack.length-1];
    if(fr.pc>=fr.a.length){ stack.pop(); continue; }
    const a=fr.a[fr.pc++];
    if(a.cmd==='wait_for_dialog_touch'){
      log.push(`  bg=${bg} | ${dialog.name}: ${dialog.text.slice(0,44)}`);
      wait=true; break;
    }
    exec(a);
  }
  return false;
}
// 인트로: tutorial_start
push('tutorial_start'); drain();
log.push('--- 예 선택 ---');
buttons=[]; push('tutorial_yes'); drain();
// 남은 대기 자동 터치
let n=0;
while(stack.length && n++<12) drain();
log.push(`종료: dialog_visible_after=${S.tutorial_done} bg=${bg}`);
// 월 변경 대사
S._month=12; S.mq_last_month=11;
push('sys_inc_day_raw'); drain();
log.push(`월변경: ${dialog.name}: ${dialog.text}`);
// 메뉴 버튼 확인
const menu=TRIG['ui_menu'];
log.push('메뉴 버튼: '+JSON.stringify(menu.filter(a=>a.var==='btn_text'||a.var==='btn_trig').map(a=>a.val)));
console.log(log.join('\n'));
