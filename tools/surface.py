"""Reconstruct the visible cortex relief and its back from the approved silhouette."""
import cv2 as cv, numpy as np, sys
im=cv.imread('dist/assets/brain.webp',cv.IMREAD_UNCHANGED)
w,h=193,145
sample=cv.resize(im,(w,h),interpolation=cv.INTER_AREA)
mask=(sample[:,:,3]>70).astype('uint8')
dist=cv.distanceTransform(mask,cv.DIST_L2,5)
y,x=np.mgrid[0:h,0:w]
lum=cv.cvtColor(sample[:,:,:3],cv.COLOR_BGR2GRAY).astype(float)/255
fold=cv.GaussianBlur(lum,(0,0),1.25)-cv.GaussianBlur(lum,(0,0),4.7)
# Rounded silhouette and shallow ridges following the actual glass folds.
depth=.285*np.sqrt(np.clip(dist/53,0,1))+.078*fold
depth*=np.clip(dist/3,0,1)
depth=cv.GaussianBlur(depth,(0,0),.9)
support=cv.dilate(mask,np.ones((5,5),np.uint8))
boundary=support-cv.erode(support,np.ones((3,3),np.uint8),borderType=cv.BORDER_CONSTANT,borderValue=0)
depth[boundary!=0]=0
verts=[];faces=[];front={}
for sign in [1,-1]:
 ids={}
 for j,i in zip(*np.nonzero(support)):
  if sign<0 and boundary[j,i]:ids[j,i]=front[j,i];continue
  ids[j,i]=len(verts)
  verts.append((i*65535//(w-1),j*65535//(h-1),round(32768+sign*depth[j,i]*65535),0))
 if sign==1:front=ids
 for j,i in ids:
  if (j+1,i+1) not in ids:continue
  a,b=ids[j,i],ids[j+1,i+1]
  if (j,i+1) in ids:faces.append((a,b,ids[j,i+1])[::sign])
  if (j+1,i) in ids:faces.append((a,ids[j+1,i],b)[::sign])
out=sys.stdout.buffer
out.write(np.array([len(verts),len(faces)*3],'<u4').tobytes())
out.write(np.array(verts,'<u2').tobytes());out.write(np.array(faces,'<u4').tobytes())
