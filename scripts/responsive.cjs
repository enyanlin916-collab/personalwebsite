// Generate responsive versions in a separate directory. Only read originals.
const sharp = require('sharp');
const fs = require('node:fs');
const path = require('node:path');
const root = 'web-images/responsive';
fs.mkdirSync(root, {recursive:true});
const lookup = folder => Object.fromEntries(fs.readdirSync(folder).map(f=>[f.toLowerCase(), path.join(folder,f)]));
const photos = lookup('photos'), home = lookup('.');
const files = new Set();
for (const name of fs.readdirSync('.').filter(n=>n.endsWith('.html'))) {
 const s = fs.readFileSync(name,'utf8');
 for (const m of s.matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/gi)) files.add(m[1]);
 for (const m of s.matchAll(/'(mobile\d\d.png)'/g)) files.add(m[1]);
}
function sourceFor(src) {
 const f = path.basename(src);
 if (src.startsWith('web-images/gallery/')) return photos[f];
 if (src.startsWith('web-images/home/')) return home[f];
 return src;
}
const result = {};
async function encode(src) {
 const input = sourceFor(src);
 const originalBytes = fs.statSync(src).size;
 const heic = fs.readFileSync(input).subarray(4,12).toString('ascii').match(/^ftyp(heic|heix|hevc|hevx|mif1|msf1)/);
 let data = input;
 if (heic) {
  const decoded = await require('heic-decode')({buffer:fs.readFileSync(input)});
  data = await sharp(Buffer.from(decoded.data),{raw:{width:decoded.width,height:decoded.height,channels:4}}).png().toBuffer();
 }
 const meta = await sharp(data).metadata();
 const rotated = [5,6,7,8].includes(meta.orientation);
 const w = rotated ? meta.height : meta.width, h = rotated ? meta.width : meta.height;
 let id = path.parse(src).name;
 if (src==='sketch.heic') id = 'brand-sketch';
 if (/[^a-zA-Z0-9-]/.test(id)) id = ({'拼貼':'collage','如果我可以在任何地方休息':'rest','茶壺':'teapot'})[id];
 if (!id) throw Error(src);
 const gallery = src.startsWith('web-images/gallery/');
 const photo = src.startsWith('web-images/home/');
 const design = /^(napoli|ui-|mobile|components|persona|journey|problems|wireframe|layout|post|triple|ta-screen|illustrator|ai\.|final\.|u2)/.test(src);
 const logo = /^u2/.test(src);
 const cover = src.endsWith('cover.png');
 const hero = src==='composite.png';
 let widths = gallery ? (/^hero/.test(id) ? [600,960] : [640]) : photo ? [600,1000] : cover ? [640,960] : hero ? [1080,2160] : design ? [960,1920] : [800,1600];
 if (/^mobile|^wireframe/.test(src)) widths=[1080];
 let variants=[];
 for (const width of [...new Set(widths.map(x=>Math.min(w,x,Math.floor(w*14800/h))))]) {
  let dest = root+'/'+id+'-'+width+'.webp';
  let image = sharp(data).rotate().resize({width,withoutEnlargement:true});
  const buffer = await image.webp({quality:logo?94:design?92:gallery?86:88,effort:5,smartSubsample:true,alphaQuality:100}).toBuffer();
  const check = await sharp(buffer).metadata();
  if (check.width!==width || Math.abs(check.height - h*width/w)>1.1 || (meta.hasAlpha&&!check.hasAlpha&&!(await sharp(data).stats()).isOpaque)) throw Error('Dimension or transparency error '+src);
  if (!heic && buffer.length>=originalBytes*.98) continue;
  if (fs.existsSync(dest)) throw Error('Duplicate target '+dest);
  fs.writeFileSync(dest,buffer);
  variants.push({url:dest,w:width,h:check.height,bytes:buffer.length});
 }
 const largest=variants.at(-1);
 if (!largest || (!gallery && largest.w<Math.min(w,widths.at(-1),Math.floor(w*14800/h)))) variants.push({url:src,w,h,bytes:originalBytes});
 result[src]={w,h,bytes:originalBytes,variants};
 console.log(src, originalBytes, variants.map(v=>v.bytes));
}
(async()=>{
 for (const src of files) {try{await encode(src)}catch(e){console.error('Error for '+src, e.message);process.exitCode=1}}
 fs.writeFileSync(root+'/sizes.json',JSON.stringify(result,null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1});
