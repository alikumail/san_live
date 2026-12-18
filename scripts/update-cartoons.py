#!/usr/bin/env python3
"""
Refreshes the extra kids & cartoon channels in the Cartoons block.

Downloads iptv-org's kids playlist, checks every channel by fetching a real
piece of video, and keeps only the ones that are live right now. Result:
src/data/kidsChannels.json (rebuild the app afterwards).

    python3 scripts/update-cartoons.py
"""
import json
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

PLAYLIST = 'https://iptv-org.github.io/iptv/categories/kids.m3u'
OUT = Path(__file__).resolve().parent.parent / 'src' / 'data' / 'kidsChannels.json'
# Not for children, even though they appear in kids/animation lists
BLOCKED = re.compile(r'adult|south park|horror|\bxxx\b|18\+', re.I)
TIMEOUT = 10
COUNTRIES = {
    'us': 'USA', 'uk': 'UK', 'gb': 'UK', 'ca': 'Canada', 'au': 'Australia', 'in': 'India', 'pk': 'Pakistan',
    'de': 'Germany', 'at': 'Austria', 'ch': 'Switzerland', 'fr': 'France', 'it': 'Italy', 'es': 'Spain',
    'pt': 'Portugal', 'br': 'Brazil', 'mx': 'Mexico', 'ar': 'Argentina', 'cl': 'Chile', 'pe': 'Peru',
    'ru': 'Russia', 'ua': 'Ukraine', 'pl': 'Poland', 'ro': 'Romania', 'tr': 'Turkey', 'ir': 'Iran',
    'sa': 'Saudi Arabia', 'ae': 'UAE', 'eg': 'Egypt', 'cn': 'China', 'jp': 'Japan', 'kr': 'Korea',
    'id': 'Indonesia', 'vn': 'Vietnam', 'th': 'Thailand', 'il': 'Israel', 'nl': 'Netherlands',
}


def get(url, headers):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', **headers})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return r.geturl(), r.read(400_000)


def is_live(ch):
    """True if the stream's playlist leads to a video segment that downloads."""
    url = ch['url']
    try:
        for _ in range(3):
            final, body = get(url, ch['headers'])
            text = body.decode('utf-8', 'replace')
            if not text.lstrip().startswith('#EXTM3U'):
                return len(body) > 10_000  # direct video stream or DASH: some data arrived
            uris = [l.strip() for l in text.splitlines() if l.strip() and not l.startswith('#')]
            if not uris:
                return False
            if '#EXT-X-STREAM-INF' in text:
                url = urllib.parse.urljoin(final, uris[0])
                continue
            _, seg = get(urllib.parse.urljoin(final, uris[-1]), ch['headers'])
            return len(seg) > 1000
    except Exception:
        return False
    return False


def parse(text):
    channels, pending = [], None
    for line in text.splitlines():
        line = line.strip()
        if line.startswith('#EXTINF'):
            attrs = dict(re.findall(r'([\w-]+)="([^"]*)"', line))
            country = re.search(r'\.([a-z]{2})@', attrs.get('tvg-id', ''))
            pending = {
                'name': line.rsplit(',', 1)[-1].strip(),
                'logo': attrs.get('tvg-logo', ''),
                'country': COUNTRIES.get(country.group(1), country.group(1).upper()) if country else 'Other',
                'headers': {},
            }
            if attrs.get('http-user-agent'):
                pending['headers']['User-Agent'] = attrs['http-user-agent']
            if attrs.get('http-referrer'):
                pending['headers']['Referer'] = attrs['http-referrer']
        elif line.startswith('#EXTVLCOPT:') and pending:
            key, _, value = line[11:].partition('=')
            name = {'http-user-agent': 'User-Agent', 'http-referrer': 'Referer', 'http-origin': 'Origin'}.get(key.lower())
            if name:
                pending['headers'][name] = value
        elif line and not line.startswith('#') and pending:
            pending['url'] = line
            channels.append(pending)
            pending = None
    return channels


def main():
    text = urllib.request.urlopen(PLAYLIST, timeout=30).read().decode('utf-8', 'replace')
    seen, candidates = set(), []
    for ch in parse(text):
        if ch['url'] in seen or BLOCKED.search(ch['name']):
            continue
        seen.add(ch['url'])
        candidates.append(ch)
    print(f'Checking {len(candidates)} channels…', file=sys.stderr)
    with ThreadPoolExecutor(max_workers=24) as pool:
        live = [ch for ch, ok in zip(candidates, pool.map(is_live, candidates)) if ok]
    for ch in live:
        # "Name (720p) [Not 24/7]" -> "Name"
        ch['name'] = re.sub(r'\s*\(\d+[pi]\)|\s*\[[^\]]*\]', '', ch['name']).strip()
    live.sort(key=lambda c: (c['country'] != 'Pakistan', c['country'] != 'India', c['country'] != 'USA', c['country'] != 'UK', c['country'], c['name'].lower()))
    OUT.write_text(json.dumps(live, ensure_ascii=False, indent=1) + '\n')
    print(f'{len(live)} live channels saved to {OUT}', file=sys.stderr)


if __name__ == '__main__':
    main()
