# python3 hosted.py <single.html> <folder>: labelled private-preview copy. WhatsApp opens with no recipient and call links are plain text, so nobody reaches the gym by mistake.
import sys,re
h=open(sys.argv[1]).read(); d=sys.argv[2]
def r(a,b):
    global h; assert a in h,a; h=h.replace(a,b)
h=re.sub(r'<title>.*?</title>','''<title>Fitness Era design demo (unapproved)</title>
<meta name="claude:search" content="Unapproved design demo of a gym website for Fitness Era in Wah. A live 3D gym with a lit You vs You sign: scroll to load a barbell with plates, lift it, slide a time of day, pick a membership plate, then type a name and the sign shows it. Black rubber and hazard yellow. Prices and ladies timings are samples.">''',h,1)
r('https://wa.me/923169036533','https://wa.me/')
h=re.sub(r'<a href="tel:[^"]+">([^<]+)</a>',r'\1',h)
r('</style>',':root{--demo:28px}.demo-bar{position:fixed;z-index:11;inset:0 0 auto;height:28px;margin:0;display:grid;place-items:center;background:#c7291f;color:#fff;font:600 13px/1 Instrument,sans-serif}.nav{padding-top:28px}:root{--bar:92px}@media(max-width:760px){:root{--bar:86px}}@media(max-height:520px) and (orientation:landscape){:root{--bar:76px}}</style>')
h=re.sub(r'(<a class="skip")',r'<p class="demo-bar">Unapproved design demo, not the gym’s website</p>\n\1',h,1)
open(d+'/index.html','w').write(h); print(len(h)//1024,'KB')
