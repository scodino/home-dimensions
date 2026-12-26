import sys,struct
d=open(sys.argv[1],'rb').read()
assert d[:10]==b'NIBArchive'
h=struct.unpack('<10I',d[10:50])
_,_,nobj,oobj,nkey,okey,nval,oval,ncls,ocls=h
def vi(p):
    r=0;s=0
    while True:
        b=d[p];p+=1
        r|=(b&0x7f)<<s;s+=7
        if b&0x80:return r,p
p=oobj;objs=[]
for _ in range(nobj):
    a,p=vi(p);b,p=vi(p);c,p=vi(p);objs.append((a,b,c))
p=okey;keys=[]
for _ in range(nkey):
    n,p=vi(p);keys.append(d[p:p+n].decode('utf8','replace'));p+=n
p=oval;vals=[]
for _ in range(nval):
    k,p=vi(p);t=d[p];p+=1
    if t in(0,):v=d[p];p+=1
    elif t==1:v=struct.unpack('<h',d[p:p+2])[0];p+=2
    elif t==2:v=struct.unpack('<i',d[p:p+4])[0];p+=4
    elif t==3:v=struct.unpack('<q',d[p:p+8])[0];p+=8
    elif t==4:v=False
    elif t==5:v=True
    elif t==6:v=struct.unpack('<f',d[p:p+4])[0];p+=4
    elif t==7:v=struct.unpack('<d',d[p:p+8])[0];p+=8
    elif t==8:n,p=vi(p);v=d[p:p+n];p+=n
    elif t==9:v=None
    elif t==10:v=('ref',struct.unpack('<I',d[p:p+4])[0]);p+=4
    else:raise Exception(t)
    vals.append((keys[k],v))
p=ocls;cls=[]
for _ in range(ncls):
    n,p=vi(p);e,p=vi(p);p+=4*e;cls.append(d[p:p+n].rstrip(b'\0').decode());p+=n
def get(i):
    c,f,n=objs[i];return cls[c],dict(vals[f:f+n])
def s(v):
    if isinstance(v,tuple):
        c,o=get(v[1]);b=o.get('NS.bytes');return b.decode('utf8','replace') if isinstance(b,bytes) else ''
    return ''
out=[]
for i in range(nobj):
    c,o=get(i)
    if 'NSKeyEquiv' in o:
        k=s(o['NSKeyEquiv'])
        if k:
            m=o.get('NSKeyEquivModMask',0) or 0
            mod=''.join(x for b,x in((1<<18,'ctrl '),(1<<19,'alt '),(1<<17,'shift '),(1<<20,'cmd ')) if m&b)
            out.append((mod+(k if k.isprintable() else repr(k)),s(o.get('NSTitle'))))
for x in sorted(set(out)):print(x[0],'|',x[1])
