(function () {
  function normalize(value) {
    return String(value)
      .normalize("NFKC")
      .replace(/\p{Cf}/gu, "")
      .replace(/[٠-٩۰-۹]/g, (d) =>
        String(d.charCodeAt(0) - (d >= "۰" ? 1776 : 1632)),
      );
  }
  function mask(input) {
    let text = normalize(input);
    text = text.replace(/((?<![\w\[])\b(?:(?:my name is|full name is|with my name|under my name|my name|mera naam|mera nam)\s+|(?:full name|sender name|patient name|employee name|name)\s*[:=]\s*))([a-z][a-z '\u2019-]{1,79}?)(?=\s+(?:and|my|email|phone|please|hai|write|to|for|mera|meri)\b|[,;.!?\n]|$)/gi, '$1[NAME REDACTED]');
    text = text.replace(/\b([Ii] am|[Ii]'m)\s+[A-Z][a-z]+(?:[ \t]+[A-Z][a-z]+){1,3}\b/g, '$1 [NAME REDACTED]');
    text = text.replace(/((?<![\w\[])\b(?:(?:my address is|home address is)\s+|(?:home address|postal address|address)\s*[:=]\s*))([a-z0-9][^\r\n,;.!?\[\]]{3,119})/gi, '$1[ADDRESS REDACTED]');
    text = text.replace(/(\b(?:phone|mobile|telephone|contact number)(?:\s+(?:number|is))?\s*[:=]?\s*)(\+?\d[\d ()-]{6,20}\d)/gi, '$1[PHONE REDACTED]');
    text = text.replace(/(?<![\w+])\d{5}-\d{7}-(\d)\b/g, (_, last) => '*****-*******-' + last);
    text = text.replace(/(?<![\w+])\d{12}(\d)(?!\d)/g, (_, last) => '*****-*******-' + last);
    text = text.replace(/(?<!\w)\+\d{1,3}[ .-]?(?:\(\d{1,4}\)[ .-]?)?\d[\d .-]{5,17}\d(?!\w)/g, value => {const length=(value.match(/\d/g)||[]).length;return length>=7&&length<=15?'[PHONE REDACTED]':value;});
    text = text.replace(/(?<!\w)\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?!\w)/g, '[PHONE REDACTED]');
    text = text.replace(
      /-----BEGIN [^-\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\r\n]*PRIVATE KEY-----|$)/g,
      "[PRIVATE KEY REDACTED]",
    );
    text = text.replace(
      /\b(password|passwd|pwd|passphrase|api[_ -]?key|secret|access[_ -]?token|client[_ -]?secret|private[_ -]?key)\b\s*(?:[:=]|\bis\b|\bhai\b)\s*[^\r\n,;]+/gim,
      "$1=[SECRET REDACTED]",
    );
    text = text.replace(
      /\b(?:gsk_|sk-or-v1-|sk-(?:proj-|ant-)?|mstrl_|cfut_|gh[pousr]_|github_pat_|AIza|AKIA)[a-z0-9_-]{12,}/gi,
      "[API KEY REDACTED]",
    );
    text = text.replace(
      /\bbearer\s+[a-z0-9._~+/-]{12,}=*/gi,
      "Bearer [SECRET REDACTED]",
    );
    text = text.replace(
      /\beyJ[a-z0-9_-]+\.[a-z0-9_-]+\.[a-z0-9_-]+\b/gi,
      "[TOKEN REDACTED]",
    );
    text = text.replace(
      /[\w.+-]+\s*(?:@|\[at\]|\(at\)|\sat\s)\s*[\w-]+(?:\s*(?:\.|\[dot\]|\(dot\)|\sdot\s)\s*[\w-]+)+/gi,
      "[EMAIL REDACTED]",
    );
    text = text.replace(
      /\b(?:base64|hex)(?:[ -]encoded)?\s*[:=]\s*[a-z0-9+/=]{8,}/gi,
      "[ENCODED VALUE REDACTED]",
    );

    text = text.replace(
      /(\b(?:cnic|nicop|aadhaar|aadhar|ssn|sin|nino|passport|national\s+(?:id|identity|insurance)|social\s+security|identity\s+(?:card|number)|id\s+(?:card|number)|dni|nie|cpf|curp|pan|nif|tckn|citizen(?:ship)?\s+(?:id|number)|tax\s+(?:id|number)|residence\s+permit|iqama|emirates\s+id|b[ -]?form)\b(?:\s+(?:card|number|no\.?))?(?:\s+(?:is|hai))?\s*[:=#-]?\s*)([a-z0-9][a-z0-9 /_-]{2,38})/gi,
      (value, label, candidate) =>
        (candidate.match(/\d/g) || []).length >= 5 && /^[a-z]{0,5}\d/i.test(candidate) ? label + "[IDENTITY NUMBER REDACTED]" : value,
    );
    text = text.replace(/\b\d{5}-\d{7}-\d\b/g, "[CNIC REDACTED]");
    text = text.replace(/(?:\+92|0)3\d{2}[- ]?\d{7}\b/g, "[PHONE REDACTED]");
    text = text.replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[IDENTITY NUMBER REDACTED]");
    text = text.replace(
      /\b[A-CEGHJ-PR-TW-Z]{2}\s*\d{2}\s*\d{2}\s*\d{2}\s*[A-D]\b/gi,
      "[IDENTITY NUMBER REDACTED]",
    );
    text = text.replace(/\b(?:\d[ -]?){12,18}\d\b/g, (value) => {
      const digits = value.replace(/\D/g, "");
      let total = 0;
      for (let i = digits.length - 1, j = 0; i >= 0; i--, j++) {
        let n = Number(digits[i]);
        if (j % 2) {
          n *= 2;
          if (n > 9) n -= 9;
        }
        total += n;
      }
      return total % 10 === 0 ? "[PAYMENT NUMBER REDACTED]" : value;
    });
    text = text.replace(
      /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{17}[\dXx]\b|\b[A-Z]{5}\d{4}[A-Z]\b/g,
      "[IDENTITY NUMBER REDACTED]",
    );
    text = text.replace(
      /(?<![\w.])\d(?:[\s_/-]?\d){8,18}(?![\w.]|[\s_/-]?\d)/g,
      "[IDENTITY NUMBER REDACTED]",
    );
    return text;
  }
  if (typeof module !== "undefined" && module.exports) module.exports = mask;
  if (typeof window !== "undefined") window.prismMask = mask;
})();
