import json
import asyncio
import subprocess
from pathlib import Path

import pytest
import httpx
from core import password_hash, password_matches, mask, calculate, calculations, validate_scene
from main import app

def test_passwords_match_the_existing_node_format():
    salt = '1234567890abcdef1234567890abcdef'
    encoded = password_hash('migration-test-password', salt)
    root = Path(__file__).resolve().parents[3]
    script = "const c=require('crypto');console.log(c.scryptSync('migration-test-password','1234567890abcdef1234567890abcdef',64,{N:131072,r:8,p:1,maxmem:256*1024*1024}).toString('hex'))"
    expected = subprocess.check_output(['node', '-e', script], text=True, cwd=root).strip()
    assert encoded == salt + ':' + expected
    assert password_matches('migration-test-password', encoded)
    assert not password_matches('wrong-password', encoded)

def test_sensitive_values_are_masked():
    assert mask('student@example.com') == '[EMAIL REDACTED]'
    assert mask('03001234567') == '[PHONE REDACTED]'
    assert mask('password=private123') == 'password=[SECRET REDACTED]'
    assert mask('4111 1111 1111 1111') == '[PAYMENT NUMBER REDACTED]'

def test_arithmetic_cannot_execute_code_or_allocate_huge_powers():
    assert calculate('(17 * 23) / 2') == 195.5
    assert calculations('17 * 23 = 392.')[0]['verdict'] == 'incorrect'
    assert calculations('The project code is ORCHID-42. 17 * 23 = 392.')[0]['verdict'] == 'incorrect'
    assert calculations('.5 * 2 = 1.')[0]['actual'] == 1
    for value in ['__import__("os")', 'x=5', '2^999999', '2**9', '[1,2]', '1/0', '9^12^12']:
        with pytest.raises((ValueError, SyntaxError, ZeroDivisionError, OverflowError)):
            calculate(value)

def test_scene_validation_bounds_untrusted_objects():
    assert validate_scene({'objects': [{'type': 'sphere'}]})['objects'][0]['type'] == 'sphere'
    with pytest.raises(ValueError):
        validate_scene({'objects': [{'type': 'script'}]})
    with pytest.raises(ValueError):
        validate_scene({'objects': [{'type': 'box', 'scale': [-1, 1, 1]}]})

def test_origin_rejection_happens_before_database_access():
    async def check():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://testserver') as client:
            response = await client.post('/api/session', json={}, headers={'origin': 'https://attacker.example'})
            assert response.status_code == 403
            assert response.json() == {'error': 'ORIGIN_REJECTED'}
    asyncio.run(check())

def test_fastapi_schema_lists_the_actual_application_endpoints():
    async def check():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://testserver') as client:
            response = await client.get('/api/openapi.json')
            assert response.status_code == 200
            for route in ['/api/chat', '/api/compare', '/api/documents', '/api/environments']:
                assert route in response.json()['paths']
            assert '/api/scenes' not in response.json()['paths']
            assert not any(path.startswith('/api/research') for path in response.json()['paths'])
            assert response.headers['x-prismai-backend'] == 'FastAPI'
    asyncio.run(check())
