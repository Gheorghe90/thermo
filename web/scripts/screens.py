"""Takes README screenshots of the website with sample data (no eModul account needed).

Run from web/ after `npm run build` and while `npx vite preview --port 4173` is running:
    python scripts/screens.py
Writes PNGs to ../docs/screens/.
"""
import json
import re
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[2] / 'docs' / 'screens'
OUT.mkdir(parents=True, exist_ok=True)
URL = 'http://localhost:4173'

MODULES = [
    {'udid': 'home', 'name': 'My Home', 'type': 'zones_controller', 'default': True},
    {'udid': 'boiler', 'name': 'Boiler room', 'type': 'pellet', 'default': False},
]


def zone(i, name, icon, cur, target, heating, hum):
    return {
        'zone': {'id': i, 'currentTemperature': cur, 'setTemperature': target, 'humidity': hum,
                 'flags': {'relayState': 'on' if heating else 'off', 'algorithm': 'heating', 'minOneWindowOpen': False},
                 'zoneState': 'zoneOn', 'visibility': True, 'batteryLevel': 92},
        'description': {'id': 100 + i, 'name': name, 'styleIcon': icon},
        'mode': {'id': 200 + i, 'mode': 'constantTemp'},
    }


MODULE = {
    'zones': {'elements': [
        zone(1, 'Living room', 'living_room', 214, 220, True, 46),
        zone(2, 'Bedroom', 'bedroom', 201, 200, False, 51),
        zone(3, 'Kids room', 'children', 210, 210, False, 48),
        zone(4, 'Bathroom', 'bathroom', 226, 240, True, 63),
        zone(5, 'Kitchen', 'kitchen', 205, 205, False, 44),
    ]},
    'tiles': [
        {'id': 1, 'visibility': True, 'params': {'description': 'Boiler flow', 'currentTemp': 540, 'workingStatus': True}},
        {'id': 2, 'visibility': True, 'params': {'description': 'Hot water', 'currentTemp': 480}},
        {'id': 3, 'visibility': True, 'params': {'description': 'Outdoor sensor', 'currentTemp': 30}},
        {'id': 4, 'visibility': True, 'params': {'description': 'Central heating pump', 'workingStatus': True}},
    ],
}

ALARMS = [
    {'id': 3, 'type': 'warning', 'description': 'Window open in Bedroom: heating paused', 'date': '2026-12-03 09:10:00'},
    {'id': 2, 'type': 'alarm', 'description': 'Kids room sensor battery low (12%)', 'date': '2026-12-02 18:45:00'},
    {'id': 1, 'type': 'notification', 'description': 'Hot water reached 55°', 'date': '2026-12-02 07:02:00', 'confirmed': True},
]


def history():
    now = int(time.time()) // 3600 * 3600
    def pts(base, amp, phase):
        return [{'x': time.strftime('%Y%m%d%H%M', time.localtime(now - (24 - i) * 3600)),
                 'y': round(base + amp * ((((i + phase) % 12) - 6) / 6) ** 2 - amp / 2, 1)} for i in range(25)]
    return {'data': {'history': {
        '|&^4fdkl|Living room': pts(21.4, 1.2, 0),
        '|&^4fdkl|Bedroom': pts(20.0, 0.8, 3),
        '|&^4fdkl|Bathroom': pts(22.6, 1.4, 6),
    }}}


def handle(route):
    path = route.request.url.split('/api/', 1)[1]
    if path == 'authentication':
        body = {'authenticated': True, 'user_id': 1, 'token': 'demo'}
    elif re.fullmatch(r'users/\d+/modules', path):
        body = MODULES
    elif re.fullmatch(r'users/\d+/modules/[^/]+', path):
        body = MODULE
    elif 'alarm_history' in path:
        body = ALARMS
    elif 'statistics' in path:
        body = history()
    else:
        body = {'data': {}}
    route.fulfill(status=200, content_type='application/json', body=json.dumps(body))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, w, h, scale in [('desktop', 1440, 900, 1), ('phone', 390, 844, 2)]:
            ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale)
            page = ctx.new_page()
            page.route('**/api/**', handle)
            page.goto(URL + '/')
            page.wait_for_timeout(800)
            page.screenshot(path=OUT / f'{name}-signin.png')
            page.get_by_role('button', name='Try the demo account').click()
            page.wait_for_timeout(1500)
            page.screenshot(path=OUT / f'{name}-home.png')
            if name == 'phone':
                page.goto(URL + '/room/1')
                page.wait_for_timeout(1200)
                page.screenshot(path=OUT / 'phone-room.png')
            for route in ('history', 'alerts'):
                page.goto(f'{URL}/{route}')
                page.wait_for_timeout(1200)
                page.screenshot(path=OUT / f'{name}-{route}.png')
            ctx.close()
        browser.close()
    print('screens written to', OUT)


if __name__ == '__main__':
    main()
