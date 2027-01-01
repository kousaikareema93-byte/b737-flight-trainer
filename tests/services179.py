"""Run via python tests/buses177.py --services after actual transfer and reload."""
def verify(p,source):
    E=p.evaluate
    E("""()=>{
        const f=f0(),s=f.sys;
        if(!missionSteps(f)[14][2]())throw Error('shutdown incomplete');
        f.missionStep=15;
        go('cockpit');FlightDeck.open('all');
        if(!s.closed)rampAct('doors');
        if(!s.lights?.beacon)rampAct('beacon');
        rampAct('openCabin');
        if(!s.closed||standStatus(f).ready)throw Error('early doors');
        rampAct('beacon');
        if(!f.motion.inbound.chocks){
          rampAct('openCabin');if(!s.closed)throw Error('missing chocks');
          rampAct('chocks');
        }
        if(standStatus(f).ready)throw Error('closed door');
    }""")
    def tap(k):
        p.locator(f"""[onclick="rampAct('{k}')"]:visible""").first.tap(timeout=5000)
    tap('openCabin')
    assert 'POWERED TURNAROUND' in p.locator('[data-ramp-service]').first.inner_text()
    assert E('standStatus(f0()).ready&&!missionSteps(f0())[15][2]()')
    E("scenario('tie')")
    assert not E('standStatus(f0()).ready')
    E("scenario('tie')")
    assert E('standStatus(f0()).ready')
    tap('doors')
    assert not E("standStatus(f0()).ready")
    print(E("""source=>{
      const f=f0(),s=overheadState(f.sys);
      const check=()=>{if(missionSteps(f)[15][2]())throw Error('early secure')};
      check();
      if(!nextTask(f))throw Error("missing instructor task");
      for(const k of Object.keys(exterior))if(s.lights?.[k])rampAct(k==='position'||k==='strobe'?'positionOff':k);
      for(const k of ['irsL','irsR'])overheadSelect(k,'OFF');
      for(const k in s.fuelSwitches)if(s.fuelSwitches[k])overheadSelect(k,'OFF');
      for(const k of ['hydElecA','hydElecB','apuBleed','packL','packR'])if(s[k])cockpitAct(k);
      check();
      if(!nextTask(f))throw Error("missing instructor task");
      if(source==='EXT'){
        rampAct('remove');if(s.gpuPending)throw Error('live disconnect');
        cockpitAct('gpu');rampAct('remove');
      }else overheadSelect('apuSelector','OFF');
      if(s.bat)cockpitAct('bat');
      check();
      if(!nextTask(f))throw Error("missing instructor task");
      if(source==='EXT')rampAct('clear');else pulse(2);
      const g=grid(s);
      if(g.any||g.switched||g.standby.some(Boolean)||g.dc.some(Boolean)||!missionSteps(f)[15][2]())
        throw Error(JSON.stringify([standStatus(f),g,nextTask(f)]));
      for(const key of ['bat','gpu','gen1','apuRun','pumpL','hydElecB','cable']){
        const copy=structuredClone(f);copy.sys[key]=true;
        if(missionSteps(copy)[15][2]())throw Error(key);
      }
      return [source,g.ac,g.dc,g.standby,standStatus(f)];
    }""",source),flush=True)
    assert 'SIM COLD & DARK' in p.locator('[data-ramp-service]').first.inner_text()
    p.reload()
    assert E('missionSteps(f0())[15][2]()&&!standStatus(f0()).issues.length')
