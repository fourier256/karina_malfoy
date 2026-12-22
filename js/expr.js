'use strict';
/* expr.js — eval 없는 미니 표현식 평가기.
 *  지원 문법:
 *    - 리터럴: 정수/실수, 문자열('...' 또는 "..."), true/false/null, 배열([a, b, ...])
 *    - 변수 참조: identifier (일반 전역변수 및 _로 시작하는 시스템 변수)
 *    - 배열 인덱싱: name[expr]
 *    - 산술: + - * / %
 *    - 비교: == != >= <= > <
 *    - 논리: && || !
 *    - 괄호: ( )
 */
(function (global) {

  const TOKEN_RE = /\s*(=>|==|!=|>=|<=|&&|\|\||[()\[\],+\-*/%<>!]|'[^']*'|"[^"]*"|\d+\.\d+|\d+|[A-Za-z_]\w*)/g;

  function tokenize(src){
    const toks = []; let m; TOKEN_RE.lastIndex = 0;
    let last = 0;
    while((m = TOKEN_RE.exec(src)) !== null){
      if(m.index !== last && src.slice(last, m.index).trim() !== ''){
        throw new Error('expr: 알 수 없는 토큰 near "' + src.slice(last) + '"');
      }
      toks.push(m[1]); last = TOKEN_RE.lastIndex;
    }
    if(src.slice(last).trim() !== '') throw new Error('expr: 잔여 토큰 "' + src.slice(last) + '"');
    return toks;
  }

  function parse(src){
    const toks = tokenize(src);
    let pos = 0;
    const peek = ()=>toks[pos];
    const next = ()=>toks[pos++];
    const expect = t => { if(toks[pos]!==t) throw new Error(`expr: '${t}' 기대, '${toks[pos]}' 발견`); pos++; };

    function parseOr(){
      let node = parseAnd();
      while(peek()==='||'){ next(); node = {t:'or', l:node, r:parseAnd()}; }
      return node;
    }
    function parseAnd(){
      let node = parseEq();
      while(peek()==='&&'){ next(); node = {t:'and', l:node, r:parseEq()}; }
      return node;
    }
    function parseEq(){
      let node = parseCmp();
      while(peek()==='=='||peek()==='!='){ const op=next(); node={t:'bin', op, l:node, r:parseCmp()}; }
      return node;
    }
    function parseCmp(){
      let node = parseAdd();
      while(['>=','<=','>','<'].includes(peek())){ const op=next(); node={t:'bin', op, l:node, r:parseAdd()}; }
      return node;
    }
    function parseAdd(){
      let node = parseMul();
      while(peek()==='+'||peek()==='-'){ const op=next(); node={t:'bin', op, l:node, r:parseMul()}; }
      return node;
    }
    function parseMul(){
      let node = parseUnary();
      while(peek()==='*'||peek()==='/'||peek()==='%'){ const op=next(); node={t:'bin', op, l:node, r:parseUnary()}; }
      return node;
    }
    function parseUnary(){
      if(peek()==='!'){ next(); return {t:'not', v:parseUnary()}; }
      if(peek()==='-'){ next(); return {t:'neg', v:parseUnary()}; }
      return parsePrimary();
    }
    function parsePrimary(){
      const tk = peek();
      if(tk==='('){ next(); const e=parseOr(); expect(')'); return e; }
      if(tk==='['){
        next();
        const items = [];
        if(peek()!==']'){
          items.push(parseOr());
          while(peek()===','){ next(); items.push(parseOr()); }
        }
        expect(']');
        return {t:'arr', items};
      }
      if(tk===undefined) throw new Error('expr: 예기치 않은 끝');
      if((tk[0]==="'"&&tk.endsWith("'"))||(tk[0]==='"'&&tk.endsWith('"'))){
        next(); return {t:'lit', v:tk.slice(1,-1)};
      }
      if(/^\d/.test(tk)){ next(); return {t:'lit', v:Number(tk)}; }
      if(tk==='true'){ next(); return {t:'lit', v:true}; }
      if(tk==='false'){ next(); return {t:'lit', v:false}; }
      if(tk==='null'){ next(); return {t:'lit', v:null}; }
      if(/^[A-Za-z_]/.test(tk)){
        next();
        if(peek()==='['){ next(); const idx=parseOr(); expect(']'); return {t:'index', name:tk, idx}; }
        return {t:'var', name:tk};
      }
      throw new Error('expr: 해석 불가 토큰 "' + tk + '"');
    }

    const ast = parseOr();
    if(pos !== toks.length) throw new Error('expr: 파싱 후 잔여 토큰 "' + toks.slice(pos).join(' ') + '"');
    return ast;
  }

  function evalNode(node, resolver){
    switch(node.t){
      case 'lit':  return node.v;
      case 'arr':  return node.items.map(item => evalNode(item, resolver));
      case 'var':  return resolver(node.name);
      case 'index': {
        const arr = resolver(node.name);
        const i = evalNode(node.idx, resolver);
        return (arr != null && arr[i] !== undefined) ? arr[i] : null;
      }
      case 'not':  return !truthy(evalNode(node.v, resolver));
      case 'neg':  return -Number(evalNode(node.v, resolver));
      case 'and':  return truthy(evalNode(node.l,resolver)) ? evalNode(node.r,resolver) : evalNode(node.l,resolver);
      case 'or':   { const l=evalNode(node.l,resolver); return truthy(l) ? l : evalNode(node.r,resolver); }
      case 'bin':  return binOp(node.op, evalNode(node.l,resolver), evalNode(node.r,resolver));
    }
    throw new Error('expr: 알 수 없는 노드 ' + node.t);
  }
  function truthy(v){ return !(v===false||v==null||v===0||v===''); }
  function binOp(op, a, b){
    switch(op){
      case '+': return (typeof a==='string'||typeof b==='string') ? String(a)+String(b) : Number(a)+Number(b);
      case '-': return Number(a)-Number(b);
      case '*': return Number(a)*Number(b);
      case '/': return Number(a)/Number(b);
      case '%': return Number(a)%Number(b);
      case '==': return a===b || (a!=null && b!=null && a!=='' && b!=='' && Number(a)===Number(b));
      case '!=': return !(a===b || (a!=null && b!=null && a!=='' && b!=='' && Number(a)===Number(b)));
      case '>=': return Number(a)>=Number(b);
      case '<=': return Number(a)<=Number(b);
      case '>':  return Number(a)>Number(b);
      case '<':  return Number(a)<Number(b);
    }
    throw new Error('expr: 알 수 없는 연산자 ' + op);
  }

  const cache = new Map();
  function compile(src){
    if(cache.has(src)) return cache.get(src);
    const ast = parse(String(src));
    cache.set(src, ast);
    return ast;
  }

  global.GAME_EXPR = {
    eval(src, resolver){
      if(src==null || src==='') return null;
      if(typeof src === 'number' || typeof src === 'boolean') return src;
      if(Array.isArray(src)) return src.slice();
      try { return evalNode(compile(src), resolver); }
      catch(e){ console.warn('expr 평가 실패:', src, e.message); return null; }
    },
    test(src, resolver){
      if(src==null || src==='') return true;
      return truthy(this.eval(src, resolver));
    },
    compile, _tokenize: tokenize,
  };
})(window);
