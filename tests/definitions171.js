// node --expose-internals tests/definitions171.js (Node 24), or install acorn 8.
const fs=require('node:fs'), assert=require('node:assert/strict');
let acorn;
try { acorn=require('acorn'); }
catch { acorn=require('internal/deps/acorn/acorn/dist/acorn'); }

function audit(units) {
  const globals={},roots=new Map(),conflicts=[],functions=new Map(),records=[];
  let objects=0,slots=0,dynamic=0;
  function scope(label,parent,body=false){
    return {label,parent,body,bindings:new Map()};
  }
  for(const {file,code,realm='page',offset=0} of units){
    const at=n=>file+':'+(offset+n.loc.start.line)+':'+(n.loc.start.column+1);
    if(!roots.has(realm))roots.set(realm,scope(realm,null,true));
    const root=roots.get(realm);
    function define(s,name,n,kind){
      const prev=s.bindings.get(name);
      if(prev)conflicts.push([name,prev,at(n)]);
      s.bindings.set(name,at(n));
      if(kind==='function'){
        if(!functions.has(name))functions.set(name,[]);
        functions.get(name).push(s.label+'@'+at(n));
      }
    }
    function bind(s,n,kind){
      if(!n)return;
      switch(n.type){
        case 'Identifier':define(s,n.name,n,kind);break;
        case 'RestElement':bind(s,n.argument,kind);break;
        case 'AssignmentPattern':bind(s,n.left,kind);break;
        case 'ArrayPattern':n.elements.forEach(x=>bind(s,x,kind));break;
        case 'ObjectPattern':n.properties.forEach(x=>bind(s,x.value||x.argument,kind));break;
        default:throw Error('Unknown binding '+at(n));
      }
    }
    function key(n){
      if(!n.computed&&n.key.name!=null)return n.key.name;
      if(n.key.type==='Literal')return String(n.key.value);
      if(n.key.type==='TemplateLiteral'&&!n.key.expressions.length)return n.key.quasis[0].value.cooked;
    }
    function properties(nodes){
      objects++;
      const seen=new Map();
      for(const prop of nodes){
        if(!prop.key)continue;
        const name=key(prop);
        if(name===undefined){
          // A computed key in a multi-property object requires manual review.
          if(nodes.length!==1)conflicts.push(['unresolved computed key',at(prop)]);
          dynamic++;continue;
        }
        slots++;
        const k=(prop.static?'static ':'')+name;
        const kinds=seen.get(k)||new Map();
        const kind=['get','set'].includes(prop.kind)?prop.kind:'value';
        for(const [prior,where] of kinds)
          if(prior===kind||prior==='value'||kind==='value')conflicts.push([k,where,at(prop)]);
        kinds.set(kind,at(prop));seen.set(k,kinds);
      }
    }
    function visit(n,s,parent){
      if(!n||!n.type)return;
      if(n.type==='FunctionDeclaration')define(s,n.id.name,n,'function');
      if(n.type==='ClassDeclaration')bind(s,n.id,'class');
      if(n.type==='VariableDeclaration'){
        let dest=s;
        if(n.kind==='var')while(!dest.body)dest=dest.parent;
        for(const item of n.declarations)
          bind(dest,item.id,/Function/.test(item.init?.type)?'function':n.kind);
      }
      if(/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type)){
        const name=n.id?.name||parent?.id?.name||(parent?.key&&key(parent))||'<anonymous>';
        if(s===root&&realm==='page'){
          const id=n.type==='FunctionDeclaration'?n.id.name:parent?.id?.name;
          if(id)globals[id]=code.slice(n.start,n.end);
        }
        records.push({name,scope:s.label,location:at(n),file,offset,start:n.start,end:n.end,
          type:n.type,async:n.async,params:n.params.map(p=>code.slice(p.start,p.end)),
          parent:parent.type,owner:parent.callee===n?'factory':parent.callee?.property?.name,
          sources:[],effects:[]});

        s=scope(name+'('+at(n)+')',s,true);
        s.record=records.at(-1);
        n.params.forEach(p=>bind(s,p,'parameter'));
      }else if(n.type==='CatchClause'){
        s=scope(at(n),s);bind(s,n.param,'catch');
      }else if(['BlockStatement','ForStatement','ForOfStatement','ForInStatement','SwitchStatement','StaticBlock'].includes(n.type)
        &&!(n.type==='BlockStatement'&&parent?.body===n&&/Function/.test(parent.type)))s=scope(at(n),s,n.type==='StaticBlock');
      if(process.argv.includes('--catalog')){
        let frame=s;
        while(frame&&!frame.record)frame=frame.parent;
        if(frame){
          const r=frame.record,add=(list,key)=>{if(!list.includes(key))list.push(key)};
          if(n.type==='MemberExpression'&&n.object.type==='Identifier'){
            add(r.sources,n.object.name+'.'+(n.computed?'[]':n.property.name));
          }
          if(n.type==='CallExpression'&&n.callee.type==='Identifier')add(r.sources,n.callee.name+'()');
          if(n.type==='Identifier'&&parent.id!==n&&
             !(parent.type==='MemberExpression'&&parent.property===n&&!parent.computed)&&
             !(parent.key===n&&!parent.computed&&!parent.shorthand)&&
             !parent.params?.includes(n)&&parent.callee!==n){
            let owner=s;
            while(owner&&!owner.bindings.has(n.name))owner=owner.parent;
            if(!owner||owner.record!==r)add(r.sources,n.name);
          }
          if(n.type==='AssignmentExpression'||n.type==='UpdateExpression'){
            const target=n.left||n.argument;
            if(target.type==='MemberExpression')add(r.effects,code.slice(target.start,target.end));
          }
        }
      }
      if(n.type==='ObjectExpression')properties(n.properties);
      if(n.type==='ClassBody')properties(n.body);
      if(n.type==='AssignmentExpression'&&n.left.type==='MemberExpression'&&
         ['window','globalThis','self'].includes(n.left.object.name)&&!n.left.computed)
        define(root,n.left.property.name,n,'export');
      for(const value of Object.values(n)){
        if(Array.isArray(value))value.forEach(x=>visit(x,s,n));
        else if(value?.type)visit(value,s,n);
      }
    }
    visit(acorn.parse(code,{ecmaVersion:'latest',locations:true}),root);
  }
  return {globals,conflicts,records,objects,slots,dynamic,reused:[...functions].filter(([,defs])=>defs.length>1)};
}
function unit(code,file='test',realm='page'){return {code,file,realm}}
assert.equal(audit([unit('function f(){}'),unit('function f(){}','b')]).conflicts.length,1);
assert.equal(audit([unit('const a=()=>1'),unit('window.a=()=>2')]).conflicts.length,1);
assert.equal(audit([unit('function f(x){var x;var a;{var a}}')]).conflicts.length,2);
assert.equal(audit([unit('const x={a:1,["a"]:2,get b(){},set b(v){}}')]).conflicts.length,1);
assert.equal(audit([unit('function f(){const a=1} function g(){const a=2}'),unit('function f(){}','sw','worker')]).conflicts.length,0);
const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html');
const units=Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi),m=>{
  const src=m[1].match(/src="\.\/([^"?]+)/);
  if(src)return unit(read(src[1]),src[1]);
  return {file:'index.html',code:m[2],offset:html.slice(0,m.index).split('\n').length-1};
});
units.push(unit(read('sw.js'),'sw.js','worker'));
assert.deepEqual(units.map(u=>u.file).filter(x=>x.endsWith('.js')).sort(),fs.readdirSync('.').filter(x=>x.endsWith('.js')).sort());
const result=audit(units);
if(process.argv.includes('--catalog')){
  assert.equal(result.conflicts.length,0);
  process.stdout.write(JSON.stringify(result.records));
}else if(process.argv.includes('--globals')){
  assert.equal(result.conflicts.length,0);
  process.stdout.write(JSON.stringify(result.globals));
  process.exitCode=0;
}else{
console.log('Load order:',units.map(u=>u.file).join(' '));
console.log('functions',result.records.length,'objects/classes',result.objects,'static keys',result.slots,'dynamic keys',result.dynamic);
for(const [name,defs] of result.reused)console.log(name,defs.join(' '));
console.log('Conflicts:',JSON.stringify(result.conflicts));
assert.equal(result.conflicts.length,0);
console.log('Shared names',result.reused.length,'global functions',Object.keys(result.globals).length);
}
