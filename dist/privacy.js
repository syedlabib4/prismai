(function () {
  const words =
    [
      "zero",
      "oh",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "sifar",
      "ek",
      "aik",
      "do",
      "teen",
      "char",
      "chaar",
      "panch",
      "paanch",
      "che",
      "chay",
      "saat",
      "aath",
      "nau",
      "صفر",
      "ایک",
      "دو",
      "تین",
      "چار",
      "پانچ",
      "چھ",
      "سات",
      "آٹھ",
      "نو",
    ]
      .sort((a, b) => b.length - a.length)
      .join("|") + "|\\d";
  const spoken = new RegExp(
    "(?<![\\p{L}\\p{N}_])(?:" +
      words +
      ")(?:[\\s,._/\\-]+(?:" +
      words +
      ")){4,}(?![\\p{L}\\p{N}_])",
    "giu",
  );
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
    text = text.replace(spoken, "[IDENTITY NUMBER REDACTED]");
    text = text.replace(
      /(\b(?:cnic|nicop|aadhaar|aadhar|ssn|sin|nino|passport|national\s+(?:id|identity|insurance)|social\s+security|identity\s+(?:card|number)|id\s+(?:card|number)|dni|nie|cpf|curp|pan|nif|tckn|citizen(?:ship)?\s+(?:id|number)|tax\s+(?:id|number)|residence\s+permit|iqama|emirates\s+id|b[ -]?form)\b(?:\s+(?:card|number|no\.?))?(?:\s+(?:is|hai))?\s*[:=#-]?\s*)([a-z0-9][a-z0-9 /_-]{2,38})/gi,
      (value, label, candidate) =>
        /\d/.test(candidate) ? label + "[IDENTITY NUMBER REDACTED]" : value,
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
