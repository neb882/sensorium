# FX-101, for the builder alone: strips of what draw.mjs wrote, one block for each folder.
#   uv run python docs/work-orders/FX-101/strip.py OUT.jpg COLUMNS FOLDER ...
import sys,glob,json
from PIL import Image,ImageDraw
out,cols=sys.argv[1],int(sys.argv[2]); names=sys.argv[3:]
w,h=320,180
blocks=[]
for n in names:
    j=json.load(open(f'{n}/rows.json')); fs=sorted(glob.glob(f'{n}/*.jpg')); blocks.append((n,j,fs))
R=sum((len(b[2])+cols-1)//cols for b in blocks)
S=Image.new('RGB',(cols*w,R*(h+13)+12*len(blocks)),'white'); D=ImageDraw.Draw(S); y=0
for n,j,fs in blocks:
    D.text((3,y),f"{n}  close {j['info']['close']:.2f} shut {j['info']['shut']:.2f} flash {j['info']['count']['output']['worstArea']}",fill='red'); y+=12
    for i,f in enumerate(fs):
        x=(i%cols)*w; yy=y+(i//cols)*(h+13)
        S.paste(Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS),(x,yy+13)); r=j['rows'][i]
        D.text((x+3,yy+1),f"{r['rel']:.2f}s w{r['w']:.2f} rgb {r['m'][0]:.0f} {r['m'][1]:.0f} {r['m'][2]:.0f}",fill='black')
    y+=((len(fs)+cols-1)//cols)*(h+13)
S.save(out,quality=86); print(S.size)
