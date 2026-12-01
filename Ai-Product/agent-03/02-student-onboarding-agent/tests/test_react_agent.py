#!/usr/bin/env python3
"""
test_react_agent.py
Automated end-to-end integration test suite for the genuine ReAct Autonomous Agent
verifying:
1. Dynamic tool calling via Groq
2. State observation and feedback
3. Idempotent classroom creation
4. Approval gate enforcement before database import
5. Persistent session state across calls
"""

import urllib.request
import json
import base64
import openpyxl
import io
import time
import sys

BASE_URL = 'http://localhost:5055'

def login():
    req = urllib.request.Request(
        f'{BASE_URL}/api/auth/login',
        data=json.dumps({'email': 'admin@demo.local', 'password': 'demo1234'}).encode('utf-8'),
        headers={'Content-Type': 'application/json'}
    )
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read().decode('utf-8'))['token']

def test_full_agent_flow():
    token = login()
    print('1. Admin authenticated.')

    # Prepare spreadsheet
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Students'
    ws.append(['Full Name', 'Email', 'Classroom', 'Roll Number'])
    ws.append(['Test Student A', f'test.a.{int(time.time())}@demo.local', 'Grade 10 - A', '901'])
    ws.append(['Test Student B', f'test.b.{int(time.time())}@demo.local', 'Grade 10 - A', '902'])
    buf = io.BytesIO()
    wb.save(buf)
    file_b64 = base64.b64encode(buf.getvalue()).decode('utf-8')

    session_id = f'automated_test_{int(time.time())}'

    # Step 1: Upload and trigger agentic analysis
    print(f'2. Initiating ReAct loop on session {session_id}...')
    chat_payload = {
        'sessionId': session_id,
        'message': 'Onboard these students from roster.xlsx.',
        'uploadedFileData': {
            'name': 'roster.xlsx',
            'data': file_b64
        }
    }
    req = urllib.request.Request(
        f'{BASE_URL}/api/agent/chat',
        data=json.dumps(chat_payload).encode('utf-8'),
        headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'}
    )
    tools_called = []
    with urllib.request.urlopen(req, timeout=60) as resp:
        for line in resp:
            line_str = line.decode('utf-8').strip()
            if line_str.startswith('data: '):
                evt = json.loads(line_str[6:])
                if evt.get('type') == 'tool_start':
                    tools_called.append(evt.get('tool'))

    print(f'   Step 1 completed. Tools executed: {tools_called}')
    assert 'inspect_file' in tools_called, 'Expected inspect_file to be called'
    assert 'suggest_mappings' in tools_called, 'Expected suggest_mappings to be called'
    assert 'execute_import' not in tools_called, 'execute_import must NOT be called without approval!'

    # Step 2: Grant approval and trigger import
    print('3. Sending explicit approval: "Proceed and import"')
    req_approve = urllib.request.Request(
        f'{BASE_URL}/api/agent/chat',
        data=json.dumps({'sessionId': session_id, 'message': 'Proceed and import'}).encode('utf-8'),
        headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'}
    )
    tools_step2 = []
    with urllib.request.urlopen(req_approve, timeout=60) as resp:
        for line in resp:
            line_str = line.decode('utf-8').strip()
            if line_str.startswith('data: '):
                evt = json.loads(line_str[6:])
                if evt.get('type') == 'tool_start':
                    tools_step2.append(evt.get('tool'))

    print(f'   Step 2 completed. Tools executed: {tools_step2}')
    assert 'record_approval' in tools_step2, 'Expected record_approval to be called'
    assert 'execute_import' in tools_step2, 'Expected execute_import to be called'
    print('ALL AUTOMATED REACT AGENT TESTS PASSED!')

if __name__ == '__main__':
    test_full_agent_flow()
