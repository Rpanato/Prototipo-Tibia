from PIL import Image
import json
# sheet order in prancha: Norte,Sul,Leste,Oeste -> game dir 0=N,1=E,2=S,3=W
frames={}
for path in ['arc','conj']:
    for gi,ci in enumerate([0,2,1,3]):
        frames[f'{path}_dir_{gi}']=f'vocacao/sprites/{path}_dir_{ci}.png'
    for i in range(4):
        frames[f'{path}_walk_{i}']=f'vocacao/sprites/{path}_walk_{i}.png'
        frames[f'{path}_attack_{i}']=f'vocacao/sprites/{path}_attack_{i}.png'
H=46
imgs={}
for k,p in frames.items():
    im=Image.open(p).convert('RGBA')
    w=round(im.width*H/im.height)
    imgs[k]=im.resize((w,H),Image.LANCZOS)
cols=6; cellw=40; cellh=48
rows=(len(imgs)+cols-1)//cols
sheet=Image.new('RGBA',(cols*cellw,rows*cellh),(0,0,0,0))
meta={}
for i,(k,im) in enumerate(imgs.items()):
    x=(i%cols)*cellw; y=(i//cols)*cellh
    ox=x+(cellw-im.width)//2; oy=y+cellh-H
    sheet.paste(im,(ox,oy),im)
    meta[k]=[ox,oy,im.width,H]
sheet.save('vocacao-sheet.png',optimize=True)
json.dump(meta,open('vocacao-sheet.json','w'))
print(sheet.size, len(meta))
# preview enlarged on cave-like bg
prev=Image.new('RGB',(cols*cellw*3,rows*cellh*3),(60,50,40))
big=sheet.resize((sheet.width*3,sheet.height*3),Image.NEAREST)
prev.paste(big,(0,0),big); prev.save('/tmp/voc_preview.png')
