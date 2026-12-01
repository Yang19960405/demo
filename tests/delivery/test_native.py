import base64,io,tarfile,json,os,shutil,socket,subprocess,sys,tempfile,unittest,uuid
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'scripts/delivery'))
from common import ENGINE,run,sha,sign,safe_extract,write_json
from native_backup import core
from agent import Agent
from install import nginx_guard

@unittest.skipUnless(os.environ.get('LEDGER_CANDIDATE_DIR'),'native package rehearsal requires built candidate')
class NativeDeliveryTests(unittest.TestCase):
 def test_real_pm2_mysql_encrypted_backup_receipt_and_restore(self):
  source=Path(os.environ['LEDGER_CANDIDATE_DIR']).resolve();candidate=json.loads((source/'candidate.json').read_text());container=os.environ.get('AUTH_TEST_MYSQL_CONTAINER','store-ledger-dev-mysql-1')
  with tempfile.TemporaryDirectory(prefix='ledger-native-') as td:
   root=Path(td);root.chmod(0o755);secret=uuid.uuid4().hex;db_name='delivery_agent_'+uuid.uuid4().hex[:12];restore_name='delivery_restore_'+uuid.uuid4().hex[:12]
   env={**os.environ,'PM2_HOME':str(root/'pm2'),'DELIVERY_TEST_MYSQL_CONTAINER':container};old={k:os.environ.get(k) for k in ['PM2_HOME','DELIVERY_TEST_MYSQL_CONTAINER']};os.environ.update({k:env[k] for k in old})
   pm2=ROOT/'node_modules/.bin/pm2';created=False;nginx_name='ledger-delivery-nginx-'+uuid.uuid4().hex[:12]
   def sql(text):return run(['docker','exec','-i',container,'sh','-c','MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --batch --skip-column-names'],input=text.encode()).decode().strip()
   try:
    sql(f"CREATE DATABASE `{db_name}`; CREATE DATABASE `{restore_name}`; CREATE USER '{db_name}'@'%' IDENTIFIED BY '{secret}'; GRANT ALL ON `{db_name}`.* TO '{db_name}'@'%'; GRANT ALL ON `{restore_name}`.* TO '{db_name}'@'%';");created=True
    legacy=safe_extract(source/'ledger.tar.gz',root/'legacy')
    sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
    files=root/'private';files.mkdir();api_env=root/'api.env';url=f'mysql://{db_name}:{secret}@127.0.0.1:3306/{db_name}'
    api_env.write_text(f'NODE_ENV=production\nHOST=127.0.0.1\nPORT={port}\nDATABASE_URL={url}\nFILE_STORAGE_ROOT={files}\n');api_env.chmod(0o600)
    child={**env,'DATABASE_URL':url,'PRISMA_SCHEMA_ENGINE_BINARY':str(legacy/'migration/schema-engine')}
    for key in ['DATABASE_URL_FILE','DATABASE_RSA_PUBLIC_KEY_FILE']:child.pop(key,None)
    run(['node','node_modules/prisma/build/index.js','migrate','deploy','--config','prisma.config.ts'],cwd=legacy/'migration',env=child)
    # Exact decimal amount and receipt are synthetic probes, never real business data.
    org,user,store,doc,obj=[str(uuid.uuid4()) for _ in range(5)]
    blob=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRfkAAAAASUVORK5CYII=');(files/obj).write_bytes(blob)
    sql(f"USE `{db_name}`; INSERT INTO users(id) VALUES('{user}'); INSERT INTO organizations(id,name) VALUES('{org}','Synthetic'); INSERT INTO stores(id,org_id,name) VALUES('{store}','{org}','Synthetic'); INSERT INTO documents(id,org_id,store_id,author_user_id,type,status,business_date,total,payload) VALUES('{doc}','{org}','{store}','{user}','PURCHASE','POSTED','2026-11-30',123.45,JSON_OBJECT()); INSERT INTO private_attachments(id,org_id,store_id,document_id,object_key,name,mime,bytes,sha256) VALUES('{str(uuid.uuid4())}','{org}','{store}','{doc}','{obj}','synthetic.png','image/png',{len(blob)},'{sha(files/obj)}');")
    state=root/'state';state.mkdir();web=root/'web';web.symlink_to(legacy/'web');tools=root/'tools';tools.mkdir()
    for name in ['mysql','mysqldump']:
     shutil.copyfile(ROOT/'tests/delivery/support/mysql-client.py',tools/name);(tools/name).chmod(0o755)
    keys=root/'keys';core.keygen(keys)
    signing=root/'signing.pem';pub=root/'signing.pub';run(['openssl','genpkey','-algorithm','ED25519','-out',signing]);signing.chmod(0o600);run(['openssl','pkey','-in',signing,'-pubout','-out',pub])
    baseline={'name':'ledger-api','script':str(legacy/'api/dist/main.js'),'cwd':str(legacy/'api'),'interpreter':'node','node_args':['--env-file='+str(api_env)],'env':{'NODE_ENV':'production','PORT':str(port),'HOST':'127.0.0.1'}}
    write_json(state/'state.json',{'sequence':0,'baseline':{'process':baseline,'web':str(legacy/'web')},'pending':[],'failed':[]})
    cfg={'repository':'Yang19960405/demo','stateDir':str(state),'releasesDir':str(root/'releases'),'webRoot':str(web),'envFile':str(api_env),'tokenFile':str(root/'unused.token'),'signingPublicKey':str(pub),'filesRoot':str(files),'backupDir':str(root/'backups'),'backupCertificate':str(keys/'certificate.pem'),'maintenanceFile':str(root/'maintenance'),'localOrigin':'http://127.0.0.1:'+str(port),'publicOrigin':'http://fixture.invalid','processName':'ledger-api','port':port,'pm2':str(pm2),'mysql':str(tools/'mysql'),'mysqldump':str(tools/'mysqldump')}
    package=root/'published';package.mkdir();shutil.copyfile(source/'ledger.tar.gz',package/'ledger.tar.gz')
    m={**candidate,**({'versions':{'frontend':candidate['sha'],'backend':candidate['sha']},'baseVersions':{'frontend':None,'backend':None}} if 'target' in candidate else {}),'id':'ledger-1-'+candidate['sha'][:12],'sequence':1,'deploymentId':42,'previousSha':None};write_json(package/'release.json',m);sign(package/'release.json',signing,package/'release.sig')
    posts=[]
    class GithubFixture:
     def latest(self):return {'tag_name':m['id'],'draft':False,'prerelease':False}
     def download(self,tag,name,target,limit):shutil.copyfile(package/name,target)
     def status(self,manifest,status,actual,step,origin):posts.append((status,actual,step))
    sock=socket.socket();sock.bind(('127.0.0.1',0));edge_port=sock.getsockname()[1];sock.close()
    nginx_config=root/'nginx.conf'
    text='pid /tmp/nginx.pid; error_log /dev/stderr crit; events {} http { access_log off; server { listen 127.0.0.1:'+str(edge_port)+'; root '+str(web)+'; location / { try_files $uri /index.html; } location /api/ { proxy_pass http://127.0.0.1:'+str(port)+'; } } }'
    nginx_config.write_text(nginx_guard(text).replace('/run/store-ledger-maintenance',cfg['maintenanceFile']));nginx_config.chmod(0o644)
    run(['docker','run','-d','--name',nginx_name,'--network','host','-v',str(root)+':'+str(root)+':ro','nginx:stable-alpine@sha256:8eb2b5540eae779603cc3db84b3986a15ecb5308b54303146eee9837c137b51a','nginx','-c',str(nginx_config),'-g','daemon off;'])
    nginx_tool=tools/'nginx';nginx_tool.write_text('#!/bin/sh\nexec docker exec '+nginx_name+' nginx -t -c '+str(nginx_config)+'\n');nginx_tool.chmod(0o755)
    cfg.update(nginx=str(nginx_tool),edgeOrigin='http://127.0.0.1:'+str(edge_port))
    client=Agent(cfg,GithubFixture());client.start(baseline);client.health()
    result=client.tick();self.assertEqual(result['status'],'deployed',str(result)+' '+str(posts));self.assertEqual(posts[-1],('success',candidate['sha'],'healthy'));self.assertEqual(client.tick()['status'],'unchanged')
    archives=list((root/'backups').glob('*.slbackup'));self.assertEqual(len(archives),1)
    restored=root/'restored'
    restore_env=root/'restore.env';restore_env.write_text(f'DATABASE_URL=mysql://{db_name}:{secret}@127.0.0.1:3306/{restore_name}\n');restore_env.chmod(0o600)
    restore_config=root/'restore.json';write_json(restore_config,{'env_file':str(restore_env),'mysql':str(tools/'mysql'),'mysqldump':str(tools/'mysqldump'),'archive':str(archives[0]),'expected_sha256':sha(archives[0]),'backup_private_key':str(keys/'private-key.pem'),'files_root':str(restored)})
    restored_result=json.loads(run(['python3',ROOT/'scripts/delivery/native_backup.py','restore','--config',restore_config]))
    self.assertEqual(restored_result['status'],'restored')
    refused=subprocess.run(['python3',ROOT/'scripts/delivery/native_backup.py','restore','--config',restore_config],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    self.assertNotEqual(refused.returncode,0);self.assertNotIn(secret.encode(),refused.stdout+refused.stderr)
    self.assertEqual(sql(f'USE `{restore_name}`; SELECT total FROM documents;'),'123.45');self.assertEqual((restored/obj).read_bytes(),blob)
    # Real component releases use the same PM2/MySQL/Nginx host; UI must preserve the API PID.
    def component(target,commit,sequence):
     previous=client.data['current'];versions={**previous['versions'],target:commit};hashes={**previous['inputHashes'],target:('b' if target=='frontend' else 'c')*64}
     with tarfile.open(package/'ledger.tar.gz','w:gz',compresslevel=1) as tf:
      for name in (['web'] if target=='frontend' else ['api','migration','database','delivery']):
       tf.add(legacy/name,arcname=name,recursive=False)
       for path in sorted((legacy/name).rglob('*')):
        rel=path.relative_to(legacy).as_posix()
        if rel in ['web/version.json','api/dist/release-version.json']:
         data=json.dumps({'sha':commit}).encode();info=tarfile.TarInfo(rel);info.size=len(data);info.mode=0o644;tf.addfile(info,io.BytesIO(data))
        else:
         def regular(info):
          if info.islnk():info.type=tarfile.REGTYPE;info.linkname='';info.size=path.stat().st_size
          return info
         tf.add(path,arcname=rel,recursive=False,filter=regular)
     m.clear();m.update({**candidate,'target':target,'sha':commit,'versions':versions,'baseVersions':previous['versions'],'inputHashes':hashes,'id':'ledger-'+str(sequence)+'-'+commit[:12],'sequence':sequence,'deploymentId':42+sequence,'previousSha':previous['sha'],'archiveBytes':(package/'ledger.tar.gz').stat().st_size,'archiveSha256':sha(package/'ledger.tar.gz')})
     write_json(package/'release.json',m);sign(package/'release.json',signing,package/'release.sig')
    pid=json.loads(client.pm2('jlist'))[0]['pid'];schema=client.schema();backend_path=Path(client.data['current']['process']['cwd'])
    component('frontend','b'*40,2)
    self.assertEqual(client.tick()['status'],'deployed');self.assertEqual(json.loads(client.pm2('jlist'))[0]['pid'],pid)
    self.assertEqual(client.schema(),schema);self.assertEqual(len(list((root/'backups').glob('*.slbackup'))),1);self.assertFalse(Path(cfg['maintenanceFile']).exists())
    self.assertEqual(Path(client.data['current']['process']['cwd']),backend_path);client.health(candidate['sha'],'b'*40);client.edge_health(candidate['sha'],'b'*40)
    web_inode=web.lstat().st_ino;web_path=web.resolve();component('backend','c'*40,3)
    self.assertEqual(client.tick()['status'],'deployed');self.assertEqual(web.lstat().st_ino,web_inode);self.assertEqual(web.resolve(),web_path)
    self.assertNotEqual(json.loads(client.pm2('jlist'))[0]['pid'],pid);self.assertEqual(len(list((root/'backups').glob('*.slbackup'))),2)
    self.assertEqual(sql(f'USE `{db_name}`; SELECT total FROM documents;'),'123.45');client.health('c'*40,'b'*40);client.edge_health('c'*40,'b'*40)
    # Real backend startup failure preserves the unrelated frontend link and restores the former API.
    blocked=socket.socket();blocked.bind(('127.0.0.1',0));blocked.listen();cfg['port']=blocked.getsockname()[1];cfg['healthSeconds']=6
    m.update(id='ledger-4-'+m['sha'][:12],sequence=4,previousSha='c'*40,baseVersions=client.data['current']['versions'])
    write_json(package/'release.json',m);sign(package/'release.json',signing,package/'release.sig')
    try:
     failed=client.tick();self.assertEqual(failed['status'],'failed_restored');self.assertFalse(Path(cfg['maintenanceFile']).exists());client.health('c'*40,'b'*40);client.edge_health('c'*40,'b'*40)
     self.assertEqual(client.tick()['status'],'blocked_failed_release');self.assertEqual(sql(f'USE `{db_name}`; SELECT total FROM documents;'),'123.45')
    finally:blocked.close()
   finally:
    subprocess.run(['docker','rm','-f',nginx_name],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    subprocess.run([str(pm2),'kill'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    if created:sql(f"DROP DATABASE `{db_name}`; DROP DATABASE `{restore_name}`; DROP USER '{db_name}'@'%';")
    for k,v in old.items():
     if v is None:os.environ.pop(k,None)
     else:os.environ[k]=v
