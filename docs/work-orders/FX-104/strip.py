# FX-104, for the builder alone: strips of what draw.mjs wrote, one block for each folder.
#   uv run python docs/work-orders/FX-104/strip.py OUT.jpg COLUMNS WIDTH FOLDER ...
import sys,glob,json
from PIL import Image,ImageDraw
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); names=sys.argv[4:]
blocks=[(n,json.load(open(f'{n}/rows.json')),sorted(glob.glob(f'{n}/*.jpg'))) for n in names]
im=Image.open(blocks[0][2][0]); h=round(w*im.height/im.width)
R=sum((len(b[2])+cols-1)//cols for b in blocks)
S=Image.new('RGB',(cols*w,R*(h+13)+12*len(blocks)),'white'); D=ImageDraw.Draw(S); y=0
for n,j,fs in blocks:
    D.text((3,y),f"{n}  i {j['o']['i']} v {j['o']['v']}",fill='red'); y+=12
    for i,f in enumerate(fs):
        x=(i%cols)*w; yy=y+(i//cols)*(h+13)
        S.paste(Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS),(x,yy+13)); r=j['rows'][i]
        D.text((x+3,yy+1),f"{r['sec']:.2f}s at {r['now']:.2f}",fill='black')
    y+=((len(fs)+cols-1)//cols)*(h+13)
S.save(out,quality=86); print(S.size)
