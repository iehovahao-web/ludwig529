"""Sync the owner's public Anna playlist without credentials or title guessing.

Append newly verified public playlist IDs. Failures preserve the last good snapshot.
This script does not deploy or modify YouTube.
"""
import xml.etree.ElementTree as ET
import datetime as dt
import json
import re
import urllib.request
import urllib.error
from pathlib import Path

CHANNEL = 'UCH7-Q5WBzE0G4BZdjtjOw-Q'
PLAYLIST = 'PLEBUD8yO9qkE'
SOURCE = 'https://www.youtube.com/playlist?list=' + PLAYLIST
DEST = Path(__file__).resolve().parents[1] / 'anna-videos.json'


def fetch(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read(8_000_000).decode('utf-8')


def embedded_json(html, name):
    match = re.search(r'(?:var\s+)?' + re.escape(name) + r'\s*=\s*', html)
    if not match:
        raise ValueError('YouTube page data unavailable; previous snapshot preserved')
    return json.JSONDecoder().raw_decode(html[match.end():])[0]


def objects(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from objects(child)
    elif isinstance(value, list):
        for child in value:
            yield from objects(child)


def playlist_ids(html):
    data = embedded_json(html, 'ytInitialData')
    title = data.get('metadata', {}).get('playlistMetadataRenderer', {}).get('title', '')
    if title != '我和安娜｜Me & Anna':
        raise ValueError('Unexpected playlist title; previous snapshot preserved')
    ids = []
    for obj in objects(data.get('contents', {})):
        endpoint = obj.get('reelWatchEndpoint', obj.get('watchEndpoint', {}))
        if endpoint.get('playlistId') == PLAYLIST:
            video_id = endpoint.get('videoId', '')
            if re.fullmatch(r'[A-Za-z0-9_-]{11}', video_id) and video_id not in ids:
                ids.append(video_id)
    if not ids:
        raise ValueError('Empty or unsupported playlist; previous snapshot preserved')
    # Never silently replace a complete collection with only its first page.
    if any('continuationItemRenderer' in obj for obj in objects(data.get('contents', {}))):
        raise ValueError('Playlist requires pagination; browser verification needed')
    return ids


def channel_items():
    # The public channel feed is a recent window, never a playlist or a deletion list.
    root = ET.fromstring(fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + CHANNEL))
    atom = '{http://www.w3.org/2005/Atom}'
    yt = '{http://www.youtube.com/xml/schemas/2015}'
    owner = 'https://www.youtube.com/channel/' + CHANNEL
    if (root.tag != atom + 'feed' or root.findtext(yt + 'channelId') not in (CHANNEL, CHANNEL[2:])
            or root.findtext(atom + 'author/' + atom + 'uri') != owner):
        raise ValueError('Unexpected public feed')
    result = {}
    for row in root.findall(atom + 'entry'):
        key = row.findtext(yt + 'videoId', '')
        if not re.fullmatch(r'[A-Za-z0-9_-]{11}', key):
            continue
        links = {a.get('href') for a in row.findall(atom + 'link') if a.get('rel') == 'alternate'}
        if (key in result or row.findtext(yt + 'channelId') != CHANNEL
                or row.findtext(atom + 'author/' + atom + 'uri') != owner
                or row.findtext(atom + 'id') != 'yt:video:' + key
                or not links.intersection({'https://www.youtube.com/watch?v=' + key,
                                           'https://www.youtube.com/shorts/' + key})):
            raise ValueError('Inconsistent public feed entry')
        result[key] = (row.findtext(atom + 'title', ''), row.findtext(atom + 'published', ''))
    return result


def public_item(video_id):
    data = embedded_json(fetch('https://www.youtube.com/watch?v=' + video_id), 'ytInitialPlayerResponse')
    status = data.get('playabilityStatus', {}).get('status')
    details = data.get('videoDetails', {})
    meta = data.get('microformat', {}).get('playerMicroformatRenderer', {})
    if status != 'OK':
        raise ValueError('playability ' + (status if status in ('LOGIN_REQUIRED', 'ERROR', 'UNPLAYABLE', 'AGE_CHECK_REQUIRED') else 'unknown'))
    if details.get('videoId') != video_id or meta.get('externalChannelId') != CHANNEL:
        raise ValueError('Unexpected video owner for ' + video_id)
    if meta.get('isUnlisted') is not False or details.get('isPrivate') or details.get('isUpcoming'):
        raise ValueError('Video is not confirmed public: ' + video_id)
    published = meta.get('publishDate', '')
    return make_item(video_id, details.get('title'), published)


def make_item(video_id, title, published):
    if not isinstance(title, str) or not title.strip():
        raise ValueError('Missing title')
    instant = dt.datetime.fromisoformat(published)
    if instant.tzinfo is None or instant > dt.datetime.now(dt.timezone.utc):
        raise ValueError('Missing or future publish time for ' + video_id)
    return {'id': video_id, 'title': title, 'published': instant.astimezone(dt.timezone(dt.timedelta(hours=9))).date().isoformat(),
            'published_at': instant.astimezone(dt.timezone.utc).isoformat(),
            'url': 'https://www.youtube.com/watch?v=' + video_id,
            'thumb': 'https://i.ytimg.com/vi/' + video_id + '/hqdefault.jpg',
            'series_source': SOURCE}


def main():
    old = json.loads(DEST.read_text())
    if old['source'] != SOURCE or not old['items']:
        raise ValueError('Unexpected baseline')
    items = {item['id']: item for item in old['items']}
    if len(items) != len(old['items']):
        raise ValueError('Duplicate baseline ID')
    ids = playlist_ids(fetch(SOURCE))
    if not set(ids).intersection(items) or len(ids) < old.get('public_playlist_verified_count', 0):
        raise ValueError('Incomplete or unrelated response, preserving snapshot')
    missing = [i for i in ids if i not in items]
    if not missing and old.get('automatic_updates_enabled') is True and old.get('complete_series_verified') is True:
        print('No additions;', len(ids), 'playlist IDs and', len(items), 'archived IDs')
        return
    try:
        feed = channel_items()
    except (OSError, ValueError, ET.ParseError) as exc:
        print('::warning::Channel feed unavailable: ' + type(exc).__name__)
        feed = {}
    added = 0
    for key in missing:
        try:
            if key in feed:
                item = make_item(key, *feed[key])
            else:
                item = public_item(key)
        except (OSError, ValueError, KeyError, TypeError, AttributeError, OverflowError) as exc:
            reason = type(exc).__name__
            if isinstance(exc, urllib.error.HTTPError):
                reason += ' ' + str(exc.code)
            elif type(exc) is ValueError and str(exc).startswith('playability '):
                reason = str(exc)
            print(f'::warning::Pending {key}: {reason}. Retry on next sync.')
            continue
        items[key] = item
        added += 1
    if missing and not added:
        raise ValueError('No new episode verified; snapshot preserved, retry next sync')
    complete = set(ids).issubset(items)
    new = dict(old, items=sorted(items.values(), key=lambda i: dt.datetime.fromisoformat(i['published_at']), reverse=True),
               fetched_at=dt.datetime.now(dt.timezone.utc).isoformat(),
               public_playlist_verified_count=len(ids) if complete else old.get('public_playlist_verified_count', 0),
               complete_series_verified=complete, automatic_updates_enabled=True,
               sync_method='public_playlist_and_channel_feed_or_public_watch')
    temp = DEST.with_suffix('.tmp')
    temp.write_text(json.dumps(new, ensure_ascii=False, indent=2) + '\n')
    temp.replace(DEST)
    print('Added', added, 'pending', len(missing) - added, 'total', len(items))


if __name__ == '__main__':
    main()
