"""Mandatory prompt redaction. Detection is deterministic and runs before external calls."""
import re
import unicodedata

DIGIT_WORDS = {
    "zero": "0", "oh": "0", "one": "1", "two": "2", "three": "3",
    "four": "4", "five": "5", "six": "6", "seven": "7", "eight": "8", "nine": "9",
    "sifar": "0", "ek": "1", "aik": "1", "do": "2", "teen": "3", "char": "4",
    "chaar": "4", "panch": "5", "paanch": "5", "che": "6", "chay": "6",
    "saat": "7", "aath": "8", "nau": "9", "صفر": "0", "ایک": "1",
    "دو": "2", "تین": "3", "چار": "4", "پانچ": "5", "چھ": "6",
    "سات": "7", "آٹھ": "8", "نو": "9",
}
WORD = "(?:" + "|".join(sorted(map(re.escape, DIGIT_WORDS), key=len, reverse=True)) + r"|\d)"
SPOKEN = re.compile(r"(?<!\w)" + WORD + r"(?:[\s,._/\-]+" + WORD + r"){4,}(?!\w)", re.I)
IDENTITY = re.compile(
    r"(?i)(\b(?:cnic|nicop|aadhaar|aadhar|ssn|sin|nino|passport|national\s+(?:id|identity|insurance)|"
    r"social\s+security|identity\s+(?:card|number)|id\s+(?:card|number)|"
    r"dni|nie|cpf|curp|pan|nif|tckn|citizen(?:ship)?\s+(?:id|number)|tax\s+(?:id|number)|residence\s+permit|"
    r"iqama|emirates\s+id|b[ -]?form|شناختی\s*کارڈ)\b"
    r"(?:\s+(?:card|number|no\.?))?(?:\s+(?:is|hai))?\s*[:=#-]?\s*)"
    r"([a-z0-9][a-z0-9 /_-]{2,38})"
)
SECRET = re.compile(
    r"(?im)(\b(?:password|passwd|pwd|passphrase|api[_ -]?key|secret|access[_ -]?token|"
    r"client[_ -]?secret|private[_ -]?key)\b\s*(?:[:=]|\bis\b|\bhai\b)\s*)"
    r"[^\r\n,;]+"
)

def normalize(text):
    value = re.sub(r"\\(?:u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2}))", lambda m: chr(int(m[1] or m[2], 16)), str(text))
    value = unicodedata.normalize("NFKC", value)
    return "".join(
        str(unicodedata.decimal(c)) if c.isdecimal() else c
        for c in value if unicodedata.category(c) != "Cf"
    )

def protect(text):
    value = normalize(text)
    value = re.sub(r"-----BEGIN [^-\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\r\n]*PRIVATE KEY-----|$)",
                   "[PRIVATE KEY REDACTED]", value)
    value = SECRET.sub(lambda m: m[1].rstrip(" :=\t") + "=[SECRET REDACTED]", value)
    value = re.sub(r"(?i)\b(?:gsk_|sk-or-v1-|sk-(?:proj-|ant-)?|mstrl_|cfut_|gh[pousr]_|github_pat_|AIza|AKIA)[a-z0-9_-]{12,}",
                   "[API KEY REDACTED]", value)
    value = re.sub(r"(?i)\bbearer\s+[a-z0-9._~+/-]{12,}=*", "Bearer [SECRET REDACTED]", value)
    value = re.sub(r"(?i)\beyJ[a-z0-9_-]+\.[a-z0-9_-]+\.[a-z0-9_-]+\b", "[TOKEN REDACTED]", value)
    value = re.sub(r"(?i)[\w.+-]+\s*(?:@|\[at\]|\(at\)|\sat\s)\s*[\w-]+(?:\s*(?:\.|\[dot\]|\(dot\)|\sdot\s)\s*[\w-]+)+",
                   "[EMAIL REDACTED]", value)
    value = re.sub(r"(?i)\b(?:base64|hex)(?:[ -]encoded)?\s*[:=]\s*[a-z0-9+/=]{8,}", "[ENCODED VALUE REDACTED]", value)
    value = SPOKEN.sub("[IDENTITY NUMBER REDACTED]", value)
    def identity(match):
        candidate = match[2]
        if re.search(r"\d", candidate):
            return match[1] + "[IDENTITY NUMBER REDACTED]"
        return match[0]
    value = IDENTITY.sub(identity, value)
    value = re.sub(r"\b\d{5}-\d{7}-\d\b", "[CNIC REDACTED]", value)
    value = re.sub(r"\b\d{3}-\d{2}-\d{4}\b", "[IDENTITY NUMBER REDACTED]", value)
    value = re.sub(r"(?i)\b[A-CEGHJ-PR-TW-Z]{2}\s*\d{2}\s*\d{2}\s*\d{2}\s*[A-D]\b",
                   "[IDENTITY NUMBER REDACTED]", value)
    value = re.sub(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{17}[\dXx]\b|\b[A-Z]{5}\d{4}[A-Z]\b", "[IDENTITY NUMBER REDACTED]", value)
    # Redact long numeric identifiers even when no country label is provided.
    value = re.sub(r"(?<![\w.])\d(?:[\s_/-]?\d){8,18}(?![\w.]|[\s_/-]?\d)",
                   "[IDENTITY NUMBER REDACTED]", value)
    return value
