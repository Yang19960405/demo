"""Run from repository root after the documented browser checks. No production data."""
from pathlib import Path
from PIL import Image, ImageDraw
import html, json, shutil
root=Path('docs/design/warm-ui-v2-20261203')
evidence=Path('.cache/delivery/warm-ui-v2/final')
pages=root/'implementation/pages';pages.mkdir(exist_ok=True)
for file in (evidence/'all-pages').glob('*.png'):
    if file.stem.endswith('-375') or file.stem.startswith('navigation-'):shutil.copy2(file,pages/file.name)
shutil.copy2(evidence/'all-pages/coverage.json',root/'coverage.json')
core={1:'home-unrecorded',2:'ledger',3:'goods',4:'report-home',5:'manage',6:'login',29:'expense',36:'reports'}
mapping=json.loads((root/'page-map.json').read_text())
for m in mapping[:40]:
    number=m['frame'];actual=(root/'implementation'/f'{core[number]}-375.png') if number in core else pages/f'{m["route"]}-375.png'
    source=Image.open(root/m['source']).convert('RGB').crop((0,28,375,800));app=Image.open(actual).convert('RGB')
    if app.size!=(375,772):raise ValueError(f'Wrong viewport: {actual}: {app.size}')
    pair=Image.new('RGB',(766,806),'#ece9e5');pair.paste(source,(0,30));pair.paste(app,(391,30));draw=ImageDraw.Draw(pair)
    draw.text((10,8),'DESIGN / 375 x 772',fill='#111');draw.text((401,8),'IMPLEMENTATION / 375 x 772',fill='#111')
    pair.save(root/'comparisons'/f'page-{number:02}.png');m['implementation']=str(actual.relative_to(root))
for name,n in [('home',1),('ledger',2),('goods',3),('report-home',4),('manage',5),('login',6),('expense',29),('reports',36)]:
    shutil.copy2(root/'comparisons'/f'page-{n:02}.png',root/'comparisons'/f'{name}-final.png')
for name,box in [('expense',(16,285,359,580)),('manage',(16,110,359,602)),('login',(16,20,359,310))]:
    im=Image.open(root/'comparisons'/f'{name}-final.png');a=im.crop((box[0],box[1]+30,box[2],box[3]+30));b=im.crop((box[0]+391,box[1]+30,box[2]+391,box[3]+30))
    zoom=Image.new('RGB',(a.width*2+16,a.height),'#ece9e5');zoom.paste(a,(0,0));zoom.paste(b,(a.width+16,0));zoom.resize((zoom.width*2,zoom.height*2)).save(root/'comparisons'/f'{name}-detail-2x.png')
for k in range(0,40,6):
    contact=Image.new('RGB',(1020,1644),'#ece9e5');draw=ImageDraw.Draw(contact)
    for j,m in enumerate(mapping[k:min(40,k+6)]):
        frame=m['frame'];im=Image.open(root/'comparisons'/f'page-{frame:02}.png');im.thumbnail((500,526));x=(j%2)*510;y=(j//2)*548;contact.paste(im,(x,y));draw.text((x+8,y+526),f'FRAME {frame}',fill='#111')
    contact.save(root/'comparisons'/f'contact-{k//6}.png')
states=root/'implementation/states';states.mkdir(exist_ok=True)
extras={41:root/'implementation/category-375.png',42:evidence/'iter06/purchase-entry-mobile.png',43:evidence/'iter06/purchase-review-mobile.png',44:evidence/'iter13/02-ready-file.png',45:evidence/'iter13/11-generation-failure.png',46:evidence/'all-pages/navigation-disabled.png'}
for frame,file in extras.items():
    dest=states/f'{frame:02}-{file.name}';shutil.copy2(file,dest);im=Image.open(dest);mapping[frame-1]['implementation']=str(dest.relative_to(root));mapping[frame-1]['implementationPixels']=list(im.size);mapping[frame-1]['note']='实际状态证据；除分类弹层外尺寸与原稿不同，不用于逐像素对照'
(root/'page-map.json').write_text(json.dumps(mapping,ensure_ascii=False,indent=2)+'\n')
style='body{margin:0;padding:24px;background:#fdfbf7;color:#1d1d1f;font:16px/1.6 system-ui}h1{font-size:22px}p{color:#7a7069}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:24px}figure{margin:0}img{display:block;width:100%;height:auto;border:1px solid #ede2d6;border-radius:12px}figcaption{font-size:14px;margin:8px 0}a{color:#c2410c}'
def page(title,description,figures):return f'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title><style>{style}</style><h1>{title}</h1><p>{description}</p><main class="grid">{figures}</main></html>'
body=''.join(f'<figure><a href="page-{m["frame"]:02}.png"><img loading="lazy" src="page-{m["frame"]:02}.png" alt="{html.escape(m["caption"])} 对照"></a><figcaption>{html.escape(m["caption"])}</figcaption></figure>' for m in mapping[:40])
(root/'comparisons/index.html').write_text(page('新版页面对照','左：用户原稿；右：实际浏览器。动态数据及必要业务字段不同，不能当作逐像素全量通过。',body))
files=sorted((root/'implementation').glob('*-375.png'))+sorted(pages.glob('*-375.png'))+sorted(states.glob('*.png'))+list((root/'implementation').glob('text-200*.png'))+list((root/'implementation').glob('landscape*.png'))
body=''.join(f'<figure><a href="{f.relative_to(root/"implementation")}"><img loading="lazy" src="{f.relative_to(root/"implementation")}" alt="{f.stem}"></a><figcaption>{f.stem}</figcaption></figure>' for f in files)
(root/'implementation/index.html').write_text(page('新版实际页面','本地浏览器截图 · 隔离测试数据 · 未发布；交互状态图保留实际尺寸。',body))
print(json.dumps({'comparisonPages':40,'actualScreenshots':len(files),'referenceFrames':len(mapping)}))
