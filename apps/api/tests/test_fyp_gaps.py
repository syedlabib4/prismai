import asyncio
import base64
import io
import json
import zipfile
import pytest
from fastapi import HTTPException
from core import mask
import knowledge
import research_quality

def docx(xml):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, 'w') as archive:
        archive.writestr('word/document.xml', xml)
    return base64.b64encode(stream.getvalue()).decode()

def test_docx_extracts_paragraph_and_table_text():
    xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Approved source</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Revenue 42</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>'
    result = asyncio.run(knowledge.prepare({'name': 'source.docx', 'data': docx(xml)}))
    assert result['text'] == 'Approved source\nRevenue 42'
    assert result['parts'] and result['indexMode'] == 'keyword'

def test_docx_rejects_xml_entities():
    with pytest.raises(HTTPException):
        asyncio.run(knowledge.prepare({'name': 'source.docx', 'data': docx('<!DOCTYPE a [<!ENTITY x "secret">]><a>&x;</a>')}))

def test_contextual_names_without_masking_places():
    assert 'Ali Khan' not in mask('My name is Ali Khan. I live in Karachi.')
    assert 'Karachi' in mask('My name is Ali Khan. I live in Karachi.')
    assert 'Ali Khan' not in mask('mera naam Ali Khan hai')
    assert mask('Paris is the capital of France.') == 'Paris is the capital of France.'

def test_heldout_labels_never_train_router(tmp_path, monkeypatch):
    path = tmp_path / 'labels.json'
    monkeypatch.setattr(research_quality, 'PATH', path)
    labels = [{'provider': 'groq', 'caseId': str(i), 'correct': True} for i in range(5)]
    path.write_text(json.dumps({'reviewer': 'reviewer', 'split': 'held-out', 'labels': labels}))
    assert research_quality.quality_scores() == {}
    path.write_text(json.dumps({'reviewer': 'reviewer', 'split': 'development', 'labels': labels}))
    assert research_quality.quality_scores()['groq']['samples'] == 5

def test_quality_deduplicates_cases(tmp_path, monkeypatch):
    path = tmp_path / 'labels.json'
    monkeypatch.setattr(research_quality, 'PATH', path)
    path.write_text(json.dumps({'reviewer': 'reviewer', 'split': 'development', 'labels': [{'provider': 'groq', 'caseId': 'same', 'correct': True}] * 10}))
    assert research_quality.quality_scores() == {}
