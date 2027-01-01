cd /home/user/fe
WEB=1 npx vite build > /tmp/s/build.log 2>&1 || tail -20 /tmp/s/build.log
rm -rf web && mkdir web && python3 web.py web
