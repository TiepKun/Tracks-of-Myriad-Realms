import sys, os
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
BREATH=[120,100,90,70,60,60,60,70,80,90,110,110]
HERO={'idle':BREATH,'di':[30]*16,'chay':[30,30,30,20,20,20,30,30,30,30,20,20,20,30]}
PET={'idle':BREATH,'di':[40,40,40,30,30,40,40,40,40,40,40,30,30,40,40,40]}
def load(name,n): return [Image.open(f'{src}/T-152-{name}-{i:02d}.png').convert('RGB') for i in range(n)]
clips={}
for b in ['nam','nu']:
  for g,ms in HERO.items(): clips[f'{b}-{g}']=(load(f'{b}-{g}',len(ms)),ms)
for p in ['nam-o','oc-bac-thang','bo-den','cu-la-ban']:
  for g,ms in PET.items(): clips[f'{p}-{g}']=(load(f'{p}-{g}',len(ms)),ms)
for k,(fr,ms) in clips.items():
  fr[0].save(f'{out}/{k}.gif',save_all=True,append_images=fr[1:],duration=ms,loop=0,optimize=True)
  w,h=fr[0].size; s=0.5; tw,th=int(w*s),int(h*s); cols=min(len(fr),8); rows=(len(fr)+cols-1)//cols
  sheet=Image.new('RGB',(cols*tw,rows*(th+14)),(24,20,28)); d=ImageDraw.Draw(sheet)
  for i,f in enumerate(fr):
    x,y=(i%cols)*tw,(i//cols)*(th+14); sheet.paste(f.resize((tw,th),Image.NEAREST),(x,y+14)); d.text((x+4,y+1),f'{i}  {ms[i]}ms',fill=(255,220,180))
  sheet.save(f'{out}/{k}-khung.png')
def tong(keys,name,labels):
  T=1
  import math
  for k in keys: T=T*sum(clips[k][1])//math.gcd(T,sum(clips[k][1]))
  w,h=clips[keys[0]][0][0].size; s=0.5; tw,th=int(w*s),int(h*s)
  frames=[]
  for t in range(0,T,10):
    im=Image.new('RGB',(tw*len(keys),th+16),(24,20,28)); d=ImageDraw.Draw(im)
    for j,k in enumerate(keys):
      fr,ms=clips[k]; tt=t%sum(ms); i=0
      while tt>=ms[i]: tt-=ms[i]; i+=1
      im.paste(fr[i].resize((tw,th),Image.NEAREST),(j*tw,16)); d.text((j*tw+4,2),labels[j],fill=(255,220,180))
    frames.append(im)
  frames[0].save(f'{out}/{name}.gif',save_all=True,append_images=frames[1:],duration=10,loop=0,optimize=True)
tong(['nam-di','nam-chay','nu-di','nu-chay'],'tong-nguoi-di-chay',['Nam di 480ms','Nam chay 360ms','Nu di','Nu chay'])
tong(['nam-idle','nu-idle','nam-o-idle','cu-la-ban-idle'],'tong-dung-yen',['Nam dung','Nu dung','Nam O dung','Cu dung'])
tong(['nam-o-di','oc-bac-thang-di','bo-den-di','cu-la-ban-di'],'tong-pet-di',['Nam O di 600ms','Oc Bac Thang','Bo Den','Cu La Ban'])
print('ok', len(os.listdir(out)))
