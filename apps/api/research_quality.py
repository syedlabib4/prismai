"""Load independently reviewed development labels, never public user feedback."""
import json
from pathlib import Path

PATH = Path(__file__).with_name('reviewed-quality.json')

def quality_scores():
    try:
        data = json.loads(PATH.read_text(encoding='utf-8'))
        rows = data['labels']
        if not data.get('reviewer') or data.get('split') != 'development' or not isinstance(rows, list):
            return {}
        totals = {}
        seen = set()
        for row in rows:
            if not isinstance(row.get('provider'), str) or row.get('correct') not in [True, False] or type(row.get('correct')) is not bool:
                continue
            key = (row['provider'], row.get('caseId'))
            if not key[1] or key in seen:
                continue
            seen.add(key)
            count, correct = totals.get(row['provider'], (0, 0))
            totals[row['provider']] = (count + 1, correct + int(row['correct']))
        return {p: {'samples': n, 'accuracy': (k + 1) / (n + 2)} for p, (n, k) in totals.items() if n >= 5}
    except (OSError, ValueError, KeyError, TypeError):
        return {}

def confidence_interval(correct, total):
    """95% Wilson interval for a binary measured outcome, not model truth confidence."""
    if total <= 0:
        return None
    z = 1.96
    p = correct / total
    denominator = 1 + z*z / total
    center = (p + z*z / (2*total)) / denominator
    margin = z * ((p*(1-p)/total + z*z/(4*total*total)) ** .5) / denominator
    return [max(0, center-margin), min(1, center+margin)]
