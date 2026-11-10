"""Deterministic URL checks. No remote fetching or reputation guarantee."""
import ipaddress
import re
import unicodedata
from urllib.parse import unquote, urlsplit
from core import fail

MAX_ATTACHMENTS = 5

def unsafe_url(value):
    value = ''.join(c for c in unicodedata.normalize('NFKC', value) if unicodedata.category(c) != 'Cf')
    for _ in range(2):
        value = unquote(value)
    try:
        parsed = urlsplit(value)
        if parsed.scheme.lower() not in ('http', 'https'):
            return True
        host = (parsed.hostname or '').lower().rstrip('.')
        host = host.encode('idna').decode('ascii')
        if not host or parsed.username is not None or parsed.password is not None or '\\' in value:
            return True
        if host == 'localhost' or host.endswith(('.localhost', '.local', '.internal')):
            return True
        try:
            if not ipaddress.ip_address(host).is_global:
                return True
        except ValueError:
            # Reject ambiguous integer/octal/hex address representations.
            if re.fullmatch(r'[0-9.]+', host) or host.startswith('0x'):
                return True
        if any(label.startswith('xn--') for label in host.split('.')):
            return True
        if host in ('bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd'):
            return True
        if re.search(r'(?:javascript|data|file|vbscript)\s*:', value, re.I):
            return True
        if re.search(r'\.(?:exe|bat|cmd|ps1|scr|msi|sh)(?:[?#/]|$)', parsed.path, re.I):
            return True
        return False
    except (ValueError, UnicodeError):
        return True

def validate_urls(text):
    normalized = unicodedata.normalize('NFKC', str(text))
    normalized = ''.join(c for c in normalized if unicodedata.category(c) != 'Cf')
    for _ in range(2):
        normalized = unquote(normalized)
    urls = re.findall(r'(?:https?://|(?:javascript|data|file|vbscript):|www\.)[^\s<>"\x27]+', normalized, re.I)
    for url in urls:
        url = url.rstrip('.,;!')
        if unsafe_url('https://' + url if url.lower().startswith('www.') else url):
            fail(400, 'This message contains a blocked or suspicious link. Remove it, or use a direct public HTTPS link without credentials or executable downloads.')

def attachments(value, required=False):
    if value is None and not required:
        return []
    if not isinstance(value, list) or len(value) > MAX_ATTACHMENTS or any(not isinstance(x, str) or not x for x in value) or len(set(value)) != len(value):
        fail(400, 'Attach up to five distinct files per message.')
    return value
