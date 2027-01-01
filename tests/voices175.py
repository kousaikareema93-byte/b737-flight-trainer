"""Offline Chromium ATC controls, independent practice stages. Speech sink stub."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    p.reload()
    E=p.evaluate
    print('Native local English', E("speechSynthesis.getVoices().filter(v=>v.localService&&/^en(-|$)/i.test(v.lang)).map(v=>v.lang)"))
    print(E("""()=>{
      const synth=speechSynthesis;
      let failed=0,spoken=[],voices=[];
      const say=station=>ambience.radio({station,callsign:'VAW483',text:'Runway 08L, squawk 0421'},()=>failed++);
      window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
      synth.speak=a=>spoken.push(a);
      synth.getVoices=()=>voices;
      say('Ground');
      voices=[{lang:'ar',localService:true},{lang:'en-US',localService:false}];
      say('Tower');
      if(failed!==2||spoken.length)throw Error('unsafe fallback');
      const local=(lang,name)=>({lang,name,localService:true});
      voices.push(local('en-US','Z'));
      say('Tower');
      if(spoken.pop().voice.name!=='Z')throw Error('single voice');
      voices.push(local('en-GB','G'),local('en-US','A'),local('en-AU','K'));
      const run=()=>['Clearance Delivery','Ground','Tower','Departure','Center','Arrival','Approach','Arrival Ground'].map(s=>{
        say(s);
        const a=spoken.at(-1);
        if(!a.voice.localService||a.lang!==a.voice.lang||a.text.replace(/ +/g,' ')!==s+', VAW 4 8 3 , runway 0 8 left, squawk 0 4 2 1 ')throw Error(a.text);
        return a.voice.name;
      }).join('');
      const first=run();
      voices.reverse();
      if(first!=='KGAKGAKG'||run()!==first)throw Error(first);
      spoken.at(-1).onerror();
      if(failed!==3)throw Error('voice failure');
      return [first,spoken.at(-1).text];
    }"""))
    assert not errors,errors
    b.close()
