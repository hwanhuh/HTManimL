// Plain values make steps easy to diff, generate from data, and serialize.
export const rect = (id,x,y,w,h,options={}) => ({type:'rect',id,x,y,w,h,...options});
export const circle = (id,x,y,r,options={}) => ({type:'circle',id,x,y,r,...options});
export const text = (id,x,y,value,options={}) => ({type:'text',id,x,y,value,...options});
export const line = (id,x1,y1,x2,y2,options={}) => ({type:'line',id,x1,y1,x2,y2,...options});
export const path = (id,d,options={}) => ({type:'path',id,d,...options});
export const polyline = (id,points,options={}) => ({type:'polyline',id,points,...options});
export const link = (id,source,target,options={}) => ({type:'link',id,source,target,...options});
export const math = (id,x,y,value,options={}) => ({type:'math',id,x,y,value,...options});
export const tex = String.raw;
export const numberText = (id,x,y,value,options={}) => text(id,x,y,String(value),{...options,number:value});
export const image = (id,x,y,w,h,src,options={}) => ({type:'image',id,x,y,w,h,src,...options});
