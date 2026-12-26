"""Primitives shared by the Unreal editor and the browser exporter."""
def face(k,c,*ps,s=1): batches[k].face(c,ps,s)
def box(k,c,x,y,z,w,d,h,a=0):
    X=cos(a)*w*.5;Y=sin(a)*w*.5;U=-sin(a)*d*.5;T=cos(a)*d*.5
    base=[(x+i*X+j*U,y+i*Y+j*T,z) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    top=[(r,t,z+h) for r,t,_ in base]
    face(k,c,*top)
    if h>0:
        for i in range(4):face(k,c,base[i-1],base[i],top[i],top[i-1],s=.92 if i%2 else .84)
        if z>.2:face(k,c,*base[::-1],s=.58)
def link(k,c,A,B,z,w,h=.001):
    x,y=A;X,Y=B
    box(k,c,(x+X)/2,(y+Y)/2,z,hypot(Y-y,X-x),w,h,atan2(Y-y,X-x))
def at(x,y,a,i,j):
    return x+i*cos(a)-j*sin(a),y+i*sin(a)+j*cos(a)
def pole(k,c,x,y,z,r,h,n=8,lean=0):
    def pt(i,t):
        ang=i*2*pi/n
        return x+lean*t+r*cos(ang),y+r*sin(ang),z+h*t
    for i in range(n):
        face(k,c,pt(i,0),pt(i+1,0),pt(i+1,1),pt(i,1))
        face(k,c,(x+lean,y,z+h),pt(i,1),pt(i+1,1))
