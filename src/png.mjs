// Minimal native PNG codec for the 9×3 Row Contact witness: RGBA, 8-bit depth,
// filter type 0 on encode; all five standard filters accepted on decode.
import {deflateSync,inflateSync} from 'node:zlib';

const crcTable=(()=>{const table=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0;}return table;})();
function crc32(buffer){let crc=0xffffffff;for(const byte of buffer)crc=crcTable[(crc^byte)&0xff]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function chunk(type,data){const head=Buffer.alloc(8);head.writeUInt32BE(data.length,0);head.write(type,4);const body=Buffer.concat([head.subarray(4),data]);const check=Buffer.alloc(4);check.writeUInt32BE(crc32(body),0);return Buffer.concat([head,data,check]);}

export function encodePng(rgba,width,height) {
  if(rgba.length!==width*height*4)throw new RangeError('RGBA buffer must match the 9×3 witness dimensions.');
  const stride=width*4;
  const raw=Buffer.alloc((stride+1)*height);
  for(let row=0;row<height;row++){raw[row*(stride+1)]=0;rgba.copy(raw,row*(stride+1)+1,row*stride,(row+1)*stride);}
  const ihdr=Buffer.alloc(13);
  ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);
  ihdr[8]=8;ihdr[9]=6;ihdr[10]=0;ihdr[11]=0;ihdr[12]=0;
  return Buffer.concat([
    Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),
    chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}

export function decodePng(buffer) {
  if(!Buffer.isBuffer(buffer))buffer=Buffer.from(buffer);
  const sig=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
  if(buffer.length<8||!buffer.subarray(0,8).equals(sig))throw new RangeError('Not a native PNG witness.');
  let offset=8,width=0,height=0,bitDepth=0,colorType=0,idat=[];
  while(offset<buffer.length){
    if(offset+8>buffer.length)throw new RangeError('Witness PNG is truncated before its chunk header.');
    const length=buffer.readUInt32BE(offset);const type=buffer.toString('ascii',offset+4,offset+8);
    if(offset+12+length>buffer.length)throw new RangeError(`Witness PNG ${type} chunk is truncated.`);
    const data=buffer.subarray(offset+8,offset+8+length);
    if(crc32(Buffer.concat([Buffer.from(type),data]))!==buffer.readUInt32BE(offset+8+length))
      throw new RangeError('Witness PNG checksum is damaged.');
    if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);bitDepth=data[8];colorType=data[9];
      if(bitDepth!==8||colorType!==6)throw new RangeError('Only 8-bit RGBA 9×3 relay witnesses are supported.');}
    if(type==='IDAT')idat.push(data);
    if(type==='IEND')break;
    offset+=12+length;
  }
  if(!width||!height)throw new RangeError('Witness PNG has no image header.');
  const inflated=inflateSync(Buffer.concat(idat));
  const stride=width*4;const out=Buffer.alloc(stride*height);
  let pos=0;
  const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
  for(let row=0;row<height;row++){
    const filter=inflated[pos++];const start=row*stride;
    for(let x=0;x<stride;x++){
      const raw=inflated[pos++],a=x>=4?out[start+x-4]:0,b=row>0?out[start-stride+x]:0,c=(row>0&&x>=4)?out[start-stride+x-4]:0;
      out[start+x]=filter===0?raw:filter===1?(raw+a)&255:filter===2?(raw+b)&255:filter===3?(raw+((a+b)>>1))&255:filter===4?(raw+paeth(a,b,c))&255:(()=>{throw new RangeError('Unknown PNG filter in witness.');})();
    }
  }
  return {width,height,rgba:out};
}
