(function(){
  function mask(text){return String(text).replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[EMAIL REDACTED]').replace(/\b\d{5}-\d{7}-\d\b/g,'[CNIC REDACTED]').replace(/(?:\+92|0)3\d{2}[- ]?\d{7}\b/g,'[PHONE REDACTED]')
    .replace(/\b(?:gsk_|sk-or-v1-|mstrl_|cfut_)[A-Za-z0-9_-]{16,}/g,'[API KEY REDACTED]')
    .replace(/\b(password|api[_ -]?key|secret|access[_ -]?token)\s*[:=]\s*["']?[^\s"']{6,}["']?/gi,'$1=[SECRET REDACTED]')
    .replace(/\b(?:\d[ -]?){12,18}\d\b/g,value=>{const digits=value.replace(/\D/g,'');let sum=0;for(let i=digits.length-1,j=0;i>=0;i--,j++){let n=Number(digits[i]);if(j%2){n*=2;if(n>9)n-=9}sum+=n}return sum%10===0?'[PAYMENT NUMBER REDACTED]':value});}
  if(typeof module!=='undefined'&&module.exports)module.exports=mask;
  if(typeof window!=='undefined')window.prismMask=mask;
})();
