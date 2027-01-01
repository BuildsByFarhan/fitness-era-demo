# after "WEB=1 npx vite build": python3 web.py <folder>: labelled copy for hosting, in separate files
import os,re,shutil,subprocess,sys
here=os.path.dirname(os.path.abspath(__file__)); D=here+'/dist-web/'; out=sys.argv[1]
shutil.copytree(D,out,dirs_exist_ok=True)
h=open(D+'index.html').read()
c=re.search(r'<link[^>]*href="\./(assets/[^"]+\.css)"[^>]*>',h); css=open(D+c[1]).read()
css=re.sub(r'url\((["\']?)(?!data:)(?:\./)?([^)"\']+)\1\)',r'url(./assets/\2)',css)
fonts=''.join('<link rel="preload" as="font" type="font/woff2" crossorigin href="./assets/%s">'%f for f in sorted(os.listdir(D+'assets')) if f.endswith('.woff2'))
h=h.replace(c[0],fonts+'<style>'+css+'</style>').replace('<meta name="viewport"','<meta name="robots" content="noindex"><meta name="viewport"')
os.remove(out+'/'+c[1]); open(out+'/index.html','w').write(h)
subprocess.run([sys.executable,'-W','ignore',here+'/hosted.py',out+'/index.html',out],check=True)
