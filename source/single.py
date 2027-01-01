# after "npx vite build": python3 single.py <out.html> packs dist/ into one offline HTML file
import re,base64,os,sys
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'dist','')
mt={'webp':'image/webp','woff2':'font/woff2','bin':'application/octet-stream'}
uri=lambda f:'data:%s;base64,%s'%(mt[f.rsplit('.',1)[1]],base64.b64encode(open(f,'rb').read()).decode())
h=open(D+'index.html').read()
c=re.search(r'<link[^>]*href="\./(assets/[^"]+\.css)"[^>]*>',h); j=re.search(r'<script[^>]*src="\./(assets/[^"]+\.js)"[^>]*></script>',h)
css=re.sub(r'url\((["\']?)(?!data:)([^)"\']+)\1\)',lambda m:'url(%s)'%uri(os.path.normpath(D+'assets/'+m[2])),open(D+c[1]).read())
js=open(D+j[1]).read()
js=re.sub(r'(?:(?:``|""|\'\')\+)?new URL\([`"\']([\w-]+\.bin)[`"\'],import\.meta\.url\)\.href', lambda m:'"'+uri(D+'assets/'+m[1])+'"', js)
assert 'octet-stream;base64' in js
js=js.replace('</script','<\\/script')
h=h.replace(j[0],''); h=re.sub(r'\./(img/[\w-]+\.webp)',lambda m:uri(D+m[1]),h)
h=h.replace(c[0],'<style>'+css+'</style>').replace('</body>','<script type="module">'+js+'</script></body>')
open(sys.argv[1],'w').write(h); print(len(h)//1024,'KB')
