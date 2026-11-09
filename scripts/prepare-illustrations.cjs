// One-time asset optimization. Usage: node scripts/prepare-illustrations.cjs name source.png [...]
const fs = require("node:fs/promises"), path = require("node:path"), sharp = require("sharp");
(async () => {
  const args = process.argv.slice(2), folder = path.resolve(__dirname,"../dist/illustrations");
  await fs.mkdir(folder,{recursive:true});
  for(let i=0;i<args.length;i+=2) {
    const name=args[i], source=args[i+1];
    if(!["projects","library","creative","slides"].includes(name)||!source)throw Error("Expected illustration name and source PNG");
    const output=path.join(folder,name+".webp");
    await sharp(source).resize({width:640,height:640,fit:"inside",withoutEnlargement:true}).webp({quality:86,alphaQuality:100,effort:5}).toFile(output);
    const metadata=await sharp(output).metadata(),stat=await fs.stat(output);
    if(!metadata.hasAlpha)throw Error("Transparent alpha was lost: "+name);
    console.log(name+": "+metadata.width+"×"+metadata.height+", "+Math.round(stat.size/1024)+" KB, transparent WebP");
  }
})().catch(error=>{console.error(error);process.exit(1)});
