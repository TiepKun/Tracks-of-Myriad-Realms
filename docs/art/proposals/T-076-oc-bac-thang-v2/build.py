"""Run with python3 build.py. Uses the T-103 drawing helpers without its output loop."""
from pathlib import Path
out = Path(__file__).resolve().parent
src = out.parent/'T-103-pet-pixel/b-build.py'
ref = {'__file__':str(src)}
exec(compile(src.read_text().split('for n,p in enumerate(pets):')[0],str(src),'exec'),ref)
C,colors,grass,label,rect,runs,view,pets,dirs,human,fn,A,I,F,S = (
    ref[k] for k in 'C colors grass label rect runs view pets dirs human fn A I F S'.split())
C.update({k:colors[i] for k,i in zip('efijx',[5,7,15,36,22])})
person = human[:9]+[human[8]]*2+human[9:14]+[human[14]]*4+human[14:]
assert len(person)==22
# Left views. Right views below repaint the lighting and the exposed shell facets.
art = [
("""
........####..
.......#kggl#.
.j#..###oofi#.
.#..j#bkggglf#
.#..##loffofi#
..####kgglRRc#
.#kwkt#ofofki#
#k#k#kt#ffoii#
#kwkwkt######.
.#tktktetkete#
..#eeeeeeeff#.
...#########..
""","""
........####..
.......#kggl#.
.j#..###ooif#.
.#..j#kggglb#.
.#..##ofooff#.
..###RRkggglc#
.#ttekofofiff#
#tkt#oofffofi#
#ttt#fiffofii#
.#ete#######t#
..#eeeteeetf#.
...#########..
"""),
("""
.......b..j...
........cjyj..
.......###j#..
.j#.j##kglfo#.
.#..##ofgkglf#
..###kggoffoi#
.#kkkt#olf#ki#
#kw#kw#tfkglf#
#k##k##tklofi#
.#kktkt#oofi#.
..#teketeetef#
...##########.
""","""
.......b..j...
........cjyj..
.......###j#..
.j#.j##kglof#.
.#..#kgfofflf#
..###o#kgl#ki#
.#tt#lfokfofi#
#tkt#ofiffkgl#
#ttt#kgggglof#
.#ete#ofofoi#.
..#eetekeeef#.
...#########..
"""),
("""
..P#......#w#.
.#...P#..#kPl#
#...#...##oif#
#...#..#wkglc#
.#..#..#Pofcf#
..####wkggcfi#
.#kkktPolcofi#
#k#k#kt#cffi#.
#kwkwkt#####..
.#ttktefeftet#
..#eeefefeff#.
...#########..
""","""
..P#......#w#.
.#...P#..#kPl#
#...#...##cif#
#...#..#kgclP#
.#..#..#ocffw#
..####kgggcll#
.#tt#wofofoci#
#tkt#Pffifcfi#
#ttt#iifccii#.
.#tet#######e#
..#eeefefeft#.
...#########..
""")]
# Right-facing visible rows, in screen coordinates. Keep the buds, blossom
# and crystals on their own side as the animal turns.
right = [
    ("""
..####........
.#kggl#.......
.#ooff###..#j.
#kgggllb#j..#.
#ofofffi##..#.
#cRRkggl####..
#fkoffo#kkkt#.
#foiff#tk#k#t#
""".split(), """
..####........
.#kggl#.......
.#ooff###..#j.
.#bkggll#j..#.
.#ofoffi##..#.
#ckgggRR####..
#loffofkkttt#.
#ofoifoff#tkt#
""".split()),
    ("""
...j..b.......
..jyjc........
..#j###.......
.#olgkl##j.#j.
#kgglfof##..#.
#offikggl###..
#lk#fof#kkkt#.
#kglfftw#kw#t#
#oflgkt##k##t#
""".split(), """
...j..b.......
..jyjc........
..#j###.......
.#olkgg##j.#j.
#kloffogl#..#.
#lk#kgl#f###..
#offkfofl#tt#.
#kglffifo#tkt#
#olgggggl#ttt#
""".split()),
    ("""
.#w#......#P..
#kPl#..#P...#.
#oof##...#...#
#ckglw#..#...#
#fcofP#..#..#.
#oocggkw####..
#ofocglPkttt#.
.#ofic#tk#k#t#
""".split(), """
.#w#......#P..
#kPl#..#P...#.
#olc##...#...#
#Pkcgl#..#...#
#wfocf#..#..#.
#kglcggl####..
#ocoffoow#tt#.
#oocfiffP#tkt#
""".split()),
]
def snail(n,i):
    rows=art[n][i//2].split()
    if i%2:
        rows=[r[::-1] for r in rows]
        patch=right[n][i//2]
        rows[:len(patch)]=patch
    assert len(rows)==12
    for r in rows: assert len(r)==14,(n,i,r,len(r))
    return rows
rgb=fn('set_source_rgb',None,A,F,F,F)
box=fn('rectangle',None,A,F,F,F,F)
fill=fn('fill',None,A)
def start(w=1600,h=1000):
    global surface,ctx
    surface=fn('image_surface_create',A,I,I,I)(1,w,h)
    ctx=fn('create',A,A)(surface)
    rect(0,0,w,h,'w')
def paint(x,y,w,h,key,gray=False):
    col=bytes.fromhex(C[key][1:])
    if gray: col=[round(sum(a*b for a,b in zip(col,(.2126,.7152,.0722))))]*3
    rgb(ctx,*(v/255 for v in col))
    box(ctx,x,y,w,h)
    fill(ctx)
ref['rect']=rect=paint
def save(name):
    path=out/(letter+'-'+name+'.png')
    status=fn('surface_write_to_png',I,A,S)(surface,str(path).encode())
    if status: raise OSError(path,status)
    fn('destroy',None,A)(ctx)
    fn('surface_destroy',None,A)(surface)
    if name=='preview': assert path.stat().st_size<1500000
def draw(x,y,rows,z,gray=False):
    for j,r in enumerate(rows):
        runs(x-len(r)*z//2,y+(j-len(rows))*z,r,z,gray)
def mid(x,y,s,size=22,key='#'):
    label(x,y,s,size,key,True)
def header(title,w=1600):
    rect(40,32,12,100,accent)
    label(74,55,'DẤU CHÂN VẠN GIỚI     /     T-076     •     VÒNG 2',19,'d')
    label(72,117,title,46)
    rect(w-176,36,136,44,'#')
    mid(w-108,66,letter.upper()+'   /   02',21,'w')
def tab(x,y,w,s):
    rect(x-w//2,y,w,48,'#')
    mid(x,y+32,s,22,'w')
info=[
('Tháp Triện','Ba tầng vuông','Ba tầng vỏ thu nhỏ dần, mỗi tầng có gờ mật ong và nét triện nâu.',
 'Rêu ôm chân nấm đỏ trên bậc thấp. Hai nụ hồng khẽ rung ở đầu râu.','j'),
('Vườn Xoắn','Ba vòng lệch tâm','Mép kem cuộn vào tâm vỏ, chia đường xoắn thành ba bậc có đốm tròn.',
 'Đôi mắt đen lớn nằm dưới mầm lá và bông hoa hồng trên đỉnh vỏ.','o'),
('Thềm Ngọc','Ba bậc chạy chéo','Dây leo vòng qua ba bậc đá. Tinh thể đánh dấu từng mép bậc khi Dựng Bậc.',
 'Hạt sáng trên đôi râu cong cùng màu với đá. Vạch nâu chạy dọc thân mềm.','P')]
notes=[]
for n,(title,short,line1,line2,accent) in enumerate(info):
    letter='abc'[n]
    name='Ốc Bậc Thang  /  '+title
    notes.append('\n'.join([letter.upper()+' · '+name,line1,line2]))
    rows=[snail(n,i) for i in range(4)]
    group=[person,rows[0]]+[view(p,0) for p in pets]
    names=['Nhà Chinh Phục','Ốc Bậc Thang']+[p[1] for p in pets]
    start()
    header(name)
    label(920,114,short,24,'d')
    for i,r in enumerate(rows):
        x=224+384*i
        tab(x,164,368,dirs[i])
        rect(x-184,212,368,304,'k')
        draw(x-98,492,person,12)
        draw(x+74,492,r,12)
        rect(x-172,492,344,4,'g')
        for j in range(2):
            cx=x-96+192*j
            mid(cx,558,['Màu  /  1×','Thang xám  /  1×'][j],19,'d')
            grass(cx-88,576,176,124,j)
            draw(cx-34,682,person,4,j)
            draw(cx+30,682,r,4,j)
    mid(800,747,line1,24,'d')
    rect(40,776,1520,2,'o')
    label(40,825,'MÀU SPRITE',22)
    label(300,825,line2,19,'d')
    label(1200,825,'12 px / texel   •   1× = 4 px',20)
    keys=list(dict.fromkeys(''.join(''.join(r) for r in rows).replace('.','')))
    step=1520//len(keys)
    for j,k in enumerate(keys):
        x=40+step*j
        rect(x,860,step-8,48,'#')
        rect(x+1,861,step-10,46,k)
        mid(x+(step-8)//2,944,C[k],min(17,step//6))
    save('oc')
    start()
    header(name)
    label(914,115,'So kích thước  /  Trước trái',24,'d')
    for j,(s,r) in enumerate(zip(names,group)):
        x=192+304*j
        tab(x,168,292,s)
        grass(x-146,216,292,408)
        draw(x,596,r,16)
        mid(x,667,f'{len(r)} texel',22,'d')
        grass(x-146,696,292,144)
        draw(x,812,r,4)
    rect(40,880,1520,80,'#')
    mid(394,929,'Trên  /  4×      •      Dưới  /  1×',24,'w')
    mid(1110,929,'Ốc cao 12 / 22 texel  ≈  0,55 lần Nhà Chinh Phục',23,'w')
    save('so-pet')
    start(1200,868)
    header(name,1200)
    for i,r in enumerate(rows):
        x=180+i*280
        tab(x,164,268,dirs[i])
        rect(x-134,212,268,236,'k')
        draw(x,426,r,16)
    label(48,495,line1,23)
    label(48,532,line2,23)
    rect(40,566,1120,2,'o')
    label(46,612,'CÙNG HƯỚNG TRƯỚC TRÁI    /    PHÓNG 2×',19,'d')
    grass(40,634,1120,156)
    for i,r in enumerate(group[1:]):
        x=180+280*i
        draw(x,758,r,8)
        mid(x,832,names[i+1],22)
    save('preview')
(out/'ghi-chu.txt').write_text('\n\n'.join(notes)+'\n')
