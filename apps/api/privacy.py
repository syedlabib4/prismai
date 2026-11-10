"""Mandatory prompt redaction. Detection is deterministic and runs before external calls."""
import re
import unicodedata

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
    value = re.sub(r"(?i)((?<![\w\[])\b(?:(?:my name is|full name is|with my name|under my name|my name|mera naam|mera nam)\s+|(?:full name|sender name|patient name|employee name|name)\s*[:=]\s*))([a-z][a-z '\u2019-]{1,79}?)(?=\s+(?:and|my|email|phone|please|hai|write|to|for|mera|meri)\b|[,;.!?\n]|$)", r"\1[NAME REDACTED]", value)
    value = re.sub(r"\b([Ii] am|[Ii]'m)\s+[A-Z][a-z]+(?:[ \t]+[A-Z][a-z]+){1,3}\b", r"\1 [NAME REDACTED]", value)
    value = re.sub(r"(?i)((?<![\w\[])\b(?:(?:my address is|home address is)\s+|(?:home address|postal address|address)\s*[:=]\s*))([a-z0-9][^\r\n,;.!?\[\]]{3,119})", r"\1[ADDRESS REDACTED]", value)
    value = re.sub(r"(?i)(\b(?:phone|mobile|telephone|contact number)(?:\s+(?:number|is))?\s*[:=]?\s*)(\+?\d[\d ()-]{6,20}\d)", r"\1[PHONE REDACTED]", value)
    value = re.sub(r"(?<![\w+])\d{5}-\d{7}-(\d)\b", lambda m: '*****-*******-' + m[1], value)
    value = re.sub(r"(?<![\w+])\d{12}(\d)(?!\d)", lambda m: '*****-*******-' + m[1], value)
    value = re.sub(r"(?<!\w)\+\d{1,3}[ .-]?(?:\(\d{1,4}\)[ .-]?)?\d[\d .-]{5,17}\d(?!\w)", lambda m: '[PHONE REDACTED]' if 7 <= len(re.findall(r'\d', m[0])) <= 15 else m[0], value)
    value = re.sub(r"(?<!\w)\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?!\w)", '[PHONE REDACTED]', value)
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

    def identity(match):
        candidate = match[2]
        if len(re.findall(r"\d", candidate)) >= 5 and re.match(r"[a-z]{0,5}\d", candidate, re.I):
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
