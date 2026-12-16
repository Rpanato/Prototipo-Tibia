from PIL import Image
import glob, os, json
import numpy as np
from scipy import ndimage

p=[x for x in glob.glob('vocacao/Terra boa/*.png') if '(2)' in x][0]
im=Image.open(p).convert('RGB'); W,H=im.size
arr=np.asarray(im).astype(np.int16)
panels={'arc':[0.318,0.367,0.416,0.465],'conj':[0.545,0.594,0.643,0.692]}
rows={'dir':0.205,'walk':0.375,'attack':0.535}
os.makedirs('vocacao/sprites',exist_ok=True)
out={}
for path,centers in panels.items():
  for row,yc in rows.items():
    for col in range(4):
      cx0=int((centers[col]-0.023)*W); cx1=int((centers[col]+0.023)*W)
      cy0=int((yc-0.068)*H); cy1=int((yc+0.068)*H)
      cell=arr[cy0:cy1,cx0:cx1]
      # background is very dark teal/black; sprite pixels are brighter or saturated
      mx=cell.max(axis=2); mn=cell.min(axis=2)
      mask=(mx>62)|((mx-mn)>38)
      # ignore top label strip and bottom rune glyph area in attack row
      mask[:int(mask.shape[0]*0.03),:]=False
      if row=='attack': mask[int(mask.shape[0]*0.80):,:]=False
      if row=='dir': mask[int(mask.shape[0]*0.82):,:]=False
      dil=ndimage.binary_dilation(mask,iterations=10)
      lab,n=ndimage.label(dil)
      if n==0: continue
      sizes=ndimage.sum(np.ones_like(lab),lab,range(1,n+1))
      # largest component that is tall (character), not text
      best=None
      for i,s in enumerate(sizes,1):
        ys,xs=np.where(lab==i); h=ys.max()-ys.min(); w=xs.max()-xs.min()
        score=s if h>120 else s*0.2
        if best is None or score>best[0]: best=(score,i,ys.min(),ys.max(),xs.min(),xs.max())
      _,i,ya,yb,xa,xb=best
      pad=8
      ya=max(0,ya-pad); yb=min(cell.shape[0]-1,yb+pad); xa=max(0,xa-pad); xb=min(cell.shape[1]-1,xb+pad)
      crop=cell[ya:yb+1,xa:xb+1].astype(np.float32)
      # alpha from distance to dark background colour
      bg=np.array([10,18,22],dtype=np.float32)
      dist=np.sqrt(((crop-bg)**2).sum(axis=2))
      alpha=np.clip((dist-8)/30,0,1)
      # keep only near the chosen component (dilated) to drop neighbours/text
      comp=ndimage.binary_dilation(lab[ya:yb+1,xa:xb+1]==i,iterations=10)
      filled=ndimage.binary_fill_holes(lab[ya:yb+1,xa:xb+1]==i)
      alpha=np.where(comp,alpha,0)
      alpha=np.where(filled,np.maximum(alpha,0.95),alpha)
      alpha=ndimage.gaussian_filter(alpha,0.8)
      rgba=np.dstack([crop,np.clip(alpha,0,1)*255]).astype(np.uint8)
      img=Image.fromarray(rgba,'RGBA')
      name=f'{path}_{row}_{col}'
      img.save(f'vocacao/sprites/{name}.png')
      out[name]=img.size
      print(name,img.size)
json.dump(out,open('vocacao/sprites/index.json','w'),indent=1)
