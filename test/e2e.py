import subprocess as sp, time, json, re, os, urllib.request, websocket
os.makedirs('out',exist_ok=True); PK='de.thermikvario.app'; n=[0]
def adb(*a,t=120): r=sp.run(['adb',*a],capture_output=True,text=True,timeout=t); return (r.stdout+r.stderr).strip()
def sh(c): return adb('shell',c)
def shot(name):
    n[0]+=1; open(f'out/{n[0]:02d}-{name}.png','wb').write(sp.run(['adb','exec-out','screencap','-p'],capture_output=True).stdout)
def code(): m=re.search(r'versionCode=(\d+)',sh(f'dumpsys package {PK}')); v=re.search(r'versionName=(\S+)',sh(f'dumpsys package {PK}')); return m and m[1], v and v[1]
class Page:
    def __init__(s):
        for _ in range(30):
            try:
                pid=sh(f'pidof {PK}').split()[0]; adb('forward','tcp:9333',f'localabstract:webview_devtools_remote_{pid}')
                j=json.load(urllib.request.urlopen('http://127.0.0.1:9333/json',timeout=5)); p=[x for x in j if x['type']=='page'][0]
                s.w=websocket.create_connection(p['webSocketDebuggerUrl'],suppress_origin=True,timeout=30); s.i=0; return
            except Exception as e: err=e; time.sleep(2)
        raise err
    def js(s,x):
        s.i+=1; s.w.send(json.dumps({'id':s.i,'method':'Runtime.evaluate','params':{'expression':x,'awaitPromise':True,'returnByValue':True}}))
        while True:
            m=json.loads(s.w.recv())
            if m.get('id')==s.i: return m['result']['result'].get('value',m['result'].get('exceptionDetails'))
def ui():
    sh('uiautomator dump /sdcard/u.xml'); return sh('cat /sdcard/u.xml')
def tap(rx,tries=15):
    for _ in range(tries):
        x=ui()
        for m in re.finditer(r'<node [^>]*>',x):
            if re.search(rx,m[0]):
                b=list(map(int,re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',m[0]).groups())); sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); return True
        time.sleep(2)
    print('NICHT GEFUNDEN',rx,re.findall(r'text="([^"]+)"',x)[:20]); return False
def start(): sh(f'am start -n {PK}/.MainActivity'); time.sleep(8)
print('1 Build 16 installieren:',adb('install','b16.apk')[-20:],code())
print('2 darüber Testfassung Build 2:',adb('install','-r','alt.apk')[-60:],code())
start(); p=Page(); p.js("localStorage.setItem('probe','bleibt')")
print('3 Startmenü:',p.js("document.getElementById('ver').textContent"),'|',p.js("document.getElementById('upd').innerText")); shot('update-angebot')
click=lambda t: p.js(f"(()=>{{const b=[...document.querySelectorAll('#upd button')].find(b=>b.textContent=={json.dumps(t)});if(!b)return 'fehlt';b.click();return 'ok'}})()")
print('4 Aktualisieren:',click('Aktualisieren')); time.sleep(2); print('  ',p.js("document.getElementById('upd').innerText")); shot('freigabe-hinweis')
print('5 Weiter:',click('Weiter')); time.sleep(4); shot('android-freigabe')
print('  Schalter:',tap(r'class="android.widget.Switch"')); time.sleep(2); shot('freigabe-an'); sh('input keyevent 4'); time.sleep(1)
for _ in range(20):
    x=ui()
    if 'packageinstaller' in x: break
    time.sleep(1)
shot('android-installation'); print('6 Installationsdialog:',re.findall(r'text="([^"]+)"',x))
print('  bestätigt:',tap(r'text="(Update|Install|Aktualisieren)"')); 
for _ in range(40):
    time.sleep(2); c=code()
    if c[0]!='2': break
print('7 installiert:',c); time.sleep(3); shot('nach-installation')
start(); p=Page(); print('8 neue App:',p.js("document.getElementById('ver').textContent"),'| Einstellungen:',p.js("localStorage.getItem('probe')"),'| Angebot:',repr(p.js("document.getElementById('upd').hidden")))
p.js("document.getElementById('updBtn').click()"); time.sleep(4); print('9 Nach Updates suchen:',p.js("document.getElementById('upd').innerText")); shot('aktuell')
p.js("location.href='flugcheck.html'"); time.sleep(30); p=Page(); print('10 Flugcheck:',p.js("document.getElementById('status').textContent"),'| Lee:',p.js("document.querySelector('em[data-cnt=lee]').textContent"),'| Lee-Kacheln:',p.js("document.querySelectorAll('.leaflet-lee-pane canvas').length")); shot('flugcheck')
