from pathlib import Path
import ctypes as ct, json
D=Path(__file__).resolve().parent
a=json.loads((D.parent/'T-102-bang-mau-pixel/palette-a.json').read_text())
colors=[c['hex'] for c in a['colors']]+sum(a['giois'].values(),[])+['#3A2A3F']
C=dict(zip("abcdpvuizjywk",[colors[i] for i in (0,1,2,3,31,35,23,33,34,36,29,32,28)]))
C.update({"#":"#3A2A3F","W":"#FFF8E8","P":colors[30]})
import ast
source=ast.parse((D.parent/"T-075-nha-chinh-phuc-v3/c-build.py").read_text())
raw={n.targets[0].id:n.value.value for n in source.body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ("male","female")}
male,female=raw["male"],raw["female"]
lib=ct.CDLL('/opt/homebrew/lib/libcairo.2.dylib')
I,F,A,S=ct.c_int,ct.c_double,ct.c_void_p,ct.c_char_p
def fn(name,out,*args):
    f=getattr(lib,'cairo_'+name)
    f.restype=out
    f.argtypes=args
    return f
C.update(dict(zip('KYMLERUSFTBHNVGI',"""
#FFF1CF #FFC342 #C18A2D #815029
#FF792E #D74720 #983421 #612732
#FFD19A #DA8854 #884932 #482B2A
#D6C8AC #95816D #62534B #312128
""".split())))
C['0']='#000000'
C['w']='#FFF9ED'
# Grids include a reserved margin for the one-texel contour.
def outline(grid):
    rows=grid.split()
    if rows[0].strip('.'):
        rows.insert(0,'.'*14)
        del rows[18]
    rows.append('.'*14)
    assert len(rows)==22 and all(len(r)==14 and r[0]==r[-1]=='.' for r in rows)
    def ink(x,y):
        return 0<=x<14 and 0<=y<22 and rows[y][x]!='.'
    return [''.join(c if c!='.' else '#' if any(ink(x+i,y+j) for i,j in
            ((1,0),(-1,0),(0,1),(0,-1))) else '.' for x,c in enumerate(r)) for y,r in enumerate(rows)]
sets=[[outline(v) for v in t.split('/')] for t in (male,female)]
rgb=fn('set_source_rgb',None,A,F,F,F)
box=fn('rectangle',None,A,F,F,F,F)
fill=fn('fill',None,A)
def color(k,g=False):
    values=[b/255 for b in bytes.fromhex(C[k][1:])]
    if g: values=[sum(x*y for x,y in zip(values,(.2126,.7152,.0722)))]*3
    rgb(cr,*values)
def rect(x,y,w,h,k,g=False):
    color(k,g)
    box(cr,x,y,w,h)
    fill(cr)
def runs(x,y,row,z,g):
    for k in row:
        if k!='.':rect(x,y,z,z,k,g)
        x+=z
def draw(x,b,rows,z,g=False):
    for i,r in enumerate(rows):runs(x-len(r)*z//2,b+(i-len(rows))*z,r,z,g)
def label(x,y,t,n,k='#',center=False):
    color(k)
    fn('set_font_size',None,A,F)(cr,n)
    ext=(F*6)()
    fn('text_extents',None,A,S,A)(cr,t.encode(),ext)
    if center:x-=round(ext[2]/2+ext[0])
    assert x>=0 and x+ext[2]<=width,t
    fn('move_to',None,A,F,F)(cr,x,y)
    fn('show_text',None,A,S)(cr,t.encode())
def start(w,h):
    global cr,s,width
    width=w
    s=fn('image_surface_create',A,I,I,I)(0,w,h)
    cr=fn('create',A,A)(s)
    fn('select_font_face',None,A,S,I,I)(cr,b'Arial',0,1)
def save(name):
    assert fn('surface_write_to_png',I,A,S)(s,str(D/(name+'.png')).encode())==0
    fn('destroy',None,A)(cr)
    fn('surface_destroy',None,A)(s)

# Rows start at y=1. A dot cuts fabric away, a space preserves the base.
hats={
'ar':["      ab","     abbc","    YYYbcdd","   YYMMMMML","  aabbbccddd"," cccdddLLLLL"],
'ah':["   p     p","   uvYYYvu","   vYMMMLv","   iMMLLLi","  upHHHHLLpu","  vviiyuiivv"],
'br':["       a","    aabc","   aabbbcd","  abbccbbcd"," abcdaabccdd"," cdabccddcdd"],
'bh':["    u   p","    vp upv","   uivpvii","   puiiivu","  uuvvyyvvi","  viiiivvii"],
'cr':["      y","     ayb","    aaybc","   aabybcc"," aabbcybccdd"," yyyMMMMMLLL"],
'ch':["       ppv","     puuv","    puuvvi","   puuvvvii","  puvviivvii","  uviHHHHivi"]}
coats={
'ar':["   ab  abc","  abc  bccd"," abcd  cccdd"," cd    d  dd","          cd","           d"],
'ah':["  p      p","  up   puvu"," puv   uvvip"," vv    ii iv","          vu","          i"],
'br':["   ab  abc","  aabcabbcd"," abcdaabccdd"," cdabccdbccd","  bcdabccdd","  cdabcdbcd","  dabccddcd","   cd dd  d"],
'bh':["   pu  uvv","  puvvpuvvi"," uviupviiuvi"," vi ivvui iv","  uviiyivvi","  viiuyuiii","  iuvvivvii","  viiviivi","  i  i  i"],
'cr':["  aab  abbc"," abbcdybcccd"," bccbbabbccd"," ddcbbbbbccd","   dccbccd","    dcbdcd","     dcd","      d"],
'ch':[" p pu  uv p"," upuvyyvupu"," vuuiyyiuuv"," ii ivvi ii","   ivuuvvi","  uviuivvvi","  viiuiivvi"," uviiuiivvii"," viiiv  ivvi"," i        ii"]}
backs={
'ar':["   aabbccd","  abbccbcdd"," abbcbbccddd"," cdccdcdd dd","    d d   cd","           d"],
'ah':["  p      p","  upuuuvpvu"," puvviuvvvip"," vv iyyii iv","     iv   vu","          i"],
'br':["   aabbccd","  abbacbbcd"," abcdabccbdd"," cdaabcdccdd","  bccabdccd","  cdabcdbcd","  dabccddcd","   cd dd  d"],
'bh':["   puuuvvi","  puvvpuvvi"," uviupviiuvi"," viuvvvvuiiv","  uviyiyvvi","  viiuyuiii","  iuvvivvii","  viiviivi","  i  i  i"],
'cr':["  aabbbcccd"," abbcbbcbccd"," bccbyyybccd"," ddcbbybbccd","   dccbccd","    dcbdcd","     dcd","      d"],
'ch':[" p puuuvv p"," upuvvvvupu"," vuuivviuuv"," ii iyyi ii","   iyuuyvi","  uviuyiivi","  viiuyuivi"," uviiuiivvii"," viiiv  ivvi"," i        ii"]}
def costume(style,g,d):
    rows=(male,female)[g].split('/')[d].split()
    if not g:
        rows.insert(0,'.'*14)
        del rows[18]
    grid=[list(r) for r in rows]+[list('.'*14)]
    def patch(y,x,line):
        for i,k in enumerate(line,x):
            if k!=' ':grid[y][13-i if d%2 else i]=k
    for y,line in enumerate(hats[style],1):
        grid[y]=list('.'*14)
        patch(y,0,line)
    if g:
        patch(5,10,'ER')
        patch(6,9,'RUR')
    if style=='ch':
        for y in (7,8,9):
            patch(y,2,'u')
            patch(y,10,'vi')
        if d>=2:
            patch(7,3,'uvvvvii')
            patch(8,3,'vuvvii')
            patch(9,4,'viivi')
    for y,line in enumerate((backs if d>=2 else coats)[style],10):
        if style[0]!='a':
            for x in range(1,13):
                if y<16 or x in (1,2,11,12):grid[y][x]='.'
        patch(y,0,line)
    if style[0]!='a':
        patch(13,1,'FT' if g else 'NV')
        patch(13,10,'TB' if g else 'VG')
        if d<2:
            patch(10,4,'KK' if g else 'ER')
            patch(11,4,'YR' if g else 'RY')
            patch(12,5,'Y')
        if style=='cr':
            patch(14,2,'HL')
            patch(14,9,'MH')
            patch(15,3,'H')
            patch(15,9,'H')
    if g:
        patch(9,9,'HB')
        patch(10,9,'BH')
        patch(11,9,'RY')
        patch(12,9,'H')
    # Keep highlights on world left even when the silhouette flips.
    if d%2:
        for y in range(1,18):
            if y in (7,8,9):continue
            for x in range(1,7):
                for ramp in ('abcd','puvi','KYML'):
                    l,r=grid[y][x],grid[y][13-x]
                    if l in ramp and r in ramp and ramp.index(l)>ramp.index(r):
                        grid[y][x],grid[y][13-x]=r,l
    return contour(grid)

def contour(grid):
    h,w=len(grid),len(grid[0])
    return [''.join(k if k!='.' else '#' if any(0<=a<w and 0<=b<h and grid[b][a]!='.'
            for a,b in ((x-1,y),(x+1,y),(x,y-1),(x,y+1))) else '.'
            for x,k in enumerate(row)) for y,row in enumerate(grid)]

def icon(lines):
    grid=[list('.'*16) for _ in range(16)]
    for y,row in enumerate(lines.split(),1):
        x=(16-len(row))//2
        grid[y][x:x+len(row)]=row
    return contour(grid)
icons=[icon(t) for t in [
'YYM Y.L MLM YYYYMM YYKKKKMML YKHHKHHHML YKHKKKRKHHML YKHKRREKKHML MKHRRyPPKHLL MHKKPPKKKHLL MHHKPKKHHLL MHHHKHHHLL MMLLLLLL LLLL',
'YYYY Y..M M..L YYYYYY YYMMMMMML LLHHHHHHLL MERRRRRL MEyKKyRL MyKKKKEL MyKKKyEL MEyyyERL LRRRRRRL YMMMMMMLL LLLLLL',
'YYYY KKKKKKKMMM KNNNNNNNML KKKKKKKKML abbcccccccdL abbcKKccccdL abbcKYKcccdL abbcKKccccdL abbcYccLLLLL abbccccLYYML abbccccLLLLL abbcccccccdL cdddddRRdddL RR']]

titles={'a':('Thêm lớp','Choàng Mầm Non','Giáp Vai Thạch Anh'),
        'b':('Chất liệu và màu sắc','Tơi Lá Gối Tầng','Vải Gai Dệt Lửa'),
        'c':('Đổi dáng','Nón Tán Rừng','Trùm Rễ Đêm')}
regions=['Khởi đầu','Rừng Mưa Ngược','Hang Rễ Gai']
sex=['Nam','Nữ']
def ground(x,y,cave):
    for j in range(70):
        for i in range(98):
            u,v=(i+j*2)//22,(i-j*2)//22
            k=('iuiuiu' if cave else 'babbbc')[(u+3*v)%6]
            if cave:
                if min(abs(i-25),abs(i-73)) + abs(j-35)//5 < 24:
                    k='u'
                if j<4 or j>66:k='z' if k=='i' else 'i'
                t=i-((j//4*3)%7)
                if t in (1,2,3,89,90,91): k='p' if t in (2,90) else 'v'
                if t in (4,92) and j%17==0:k='y'
            elif (i+j//7*9)%31 in ([1,3] if j%9==2 else [2] if j%9==3 else []):k='a'
            rect(x+i*4,y+j*4,4,4,k)
    for mid in (100,292):
        for j,n in enumerate([9,13,16,17,14,10]):
            rect(x+mid-4*n-12+4*j,y+248+j*4,n*8,4,'z' if cave else 'd')

gear=['.H..H. ..HH.. .YMM. YKREL MKPKL .LLL.',
      '.HH. .YY. MKKL MyEL .LL.',
      '.KKKM abccL ccYML ddLLL']
def dressed(sprite):
    grid=list(map(list,sprite))
    for (x,y),pattern in zip([(3,10),(9,13),(1,15)],gear):
        for j,row in enumerate(pattern.split(),y):
            for i,k in enumerate(row,x):
                if k!='.':grid[j][i]=k
    return grid

def preview(key,views):
    start(1360,1136)
    rect(0,0,width,1136,'W')
    rect(32,28,8,68,'R')
    label(56,46,'DẤU CHÂN VẠN GIỚI    /    T-105    •    NHÀ CHINH PHỤC',18,'d')
    label(54,94,key.upper()+'   /   '+titles[key][0],40)
    label(974,88,'Trước trái   /   Sau phải    •    12×',21,'d')
    for i,name in enumerate(['Người Lang Thang',*titles[key][1:]]):
        x=120+408*i
        rect(x,116,392,90,'#')
        label(x+196,143,regions[i].upper(),17,'y',True)
        label(x+196,178,name,26,'W',True)
        for g in range(2):
            y=196+292*g
            if i==0:
                rect(32,y,76,280,'d')
                label(70,y+148,sex[g].upper(),21,'W',True)
            ground(x,y,i==2)
            for m,d in enumerate((0,3)):
                draw(x+100+m*192,y+272,views[i][g][d],12)
    rect(32,792,1296,2,'M')
    label(32,837,'Phụ kiện dò dấu',29)
    label(32,866,'HUD   /   16 × 16 texel',18,'d')
    for i,(name,loc) in enumerate(zip(['La bàn','Đèn','Sổ dò dấu'],['Trước ngực','Bên hông','Đai lưng'])):
        x=132+208*i
        draw(x,1024,icons[i],8)
        label(x,1059,name,23,'#',True)
        label(x,1088,loc,18,'d',True)
    rect(666,822,2,270,'g')
    label(710,837,'Khi đeo đủ bộ',29)
    for x,idx,g in [(844,0,0),(1152,1,1)]:
        draw(x,1054,dressed(views[idx][g][0]),9)
        label(x,1092,['Người Lang Thang',titles[key][1]][idx],20,'d',True)
    save(key+'-preview')

C['g']=colors[4]
for key in titles:
    views=[sets]
    data={'cell':[14,22],'directions':['trước trái','trước phải','sau trái','sau phải'],
          'hud':{'file':key+'-icon.png','cell':[16,16],'columns':['La bàn','Đèn','Sổ dò dấu'],
                 'centers_x':[96,288,480],'rows':[{'scale':z,'center_y':y} for z,y in [(1,16),(4,72),(12,208)]]},'sets':[]}
    for i,zone in enumerate(['khoi-dau','rung-mua','hang-gai']):
        if i:views.append([[costume(key+zone[0],g,d) for d in range(4)] for g in range(2)])
        for g,gender in enumerate(['nam','nu']):
            stem=key+'-'+gender+'-'+zone
            if i:
                for z,suffix in [(1,'-1x'),(12,'')]:
                    start(56*z,22*z)
                    for d,sprite in enumerate(views[i][g]):draw((7+14*d)*z,22*z,sprite,z)
                    save(stem+suffix)
            data['sets'].append(dict(id=stem,name=titles[key][i] if i else 'Người Lang Thang',
                gender=sex[g],region=regions[i],sheet=stem+'.png' if i else '../T-075-nha-chinh-phuc-v3/c-'+gender+'.png',
                scale=12,dev=stem+'-1x.png' if i else None,
                cells=[[x,232,168,264] for x in (140,524,908,1292)] if not i else [[168*d,0,168,264] for d in range(4)],
                palette=[C[k] for k in ('','abcd','puvi')[i]] if i else [colors[j] for j in ([20,21,15] if not g else [21,8,15])]))
    start(576,312)
    for z,y in [(1,16),(4,72),(12,208)]:
        for j,sprite in enumerate(icons):draw(96+192*j,y+8*z,sprite,z)
    save(key+'-icon')
    preview(key,views)
    (D/(key+'-bo.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
