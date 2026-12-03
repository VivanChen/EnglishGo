"""Generate the Word Clash fighters and stages with the OpenAI image API.

Fighters are transparent PNGs from the model, trimmed to the figure and saved
as square WebP; stages are wide opaque pictures. Everything lands in
public/images/word-clash/. Raw PNGs are cached in tmp/word-clash-art/ so a
rerun only pays for missing or changed images. The menu cover is composed
from a stage and two fighters, so it always matches the sprites.

    python scripts/generateWordClashArt.py            # missing images only
    python scripts/generateWordClashArt.py --only blaze,rooftop
    python scripts/generateWordClashArt.py --pack-only # reprocess cached PNGs
"""
import argparse
import base64
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / 'public' / 'images' / 'word-clash'
CACHE = ROOT / 'tmp' / 'word-clash-art'

FIGHTER_STYLE = ('Cute chibi animal martial-arts fighter for a children\'s arcade fighting game. Clean bold dark '
                 'outlines, vibrant cel-shaded colors with soft highlights, big expressive eyes, confident friendly '
                 'expression, dynamic ready-to-fight stance, full body, facing right in a three-quarter side view, '
                 'one single character centered, fully visible and not cropped, no text, no letters, no numbers, '
                 'no border, no ground shadow, transparent background.')

STAGE_STYLE = ('Background stage for a children\'s 2D arcade fighting game, wide side view, a flat open fighting '
               'floor across the lower third, bright cel-shaded painterly style with clean outlines, vivid but not '
               'busy so the fighters stand out in front of it, no characters, no people, no animals, no text, '
               'no letters, no logos.')

# (folder, id, prompt subject)
FIGHTERS = [
    ('fighters', 'blaze', 'Blaze: an orange-and-cream striped tiger kid wearing a red karate gi with a black belt, a red '
                          'headband with flame-shaped tips, fists wrapped in white tape, small flickers of fire around its fists.'),
    ('fighters', 'frost', 'Frost: a white and icy-blue arctic fox kid with a big fluffy tail, wearing a light-blue sleeveless '
                          'kung-fu outfit with snowflake trim and icy crystal bracers on its paws, a calm cool smile, a few tiny ice crystals floating near it.'),
    ('fighters', 'volt', 'Volt: a yellow rabbit kid with long ears and a zigzag lightning-bolt marking on its fur, wearing a '
                         'purple sporty fighting suit and fingerless gloves, little bright-blue electric sparks crackling around it, cheeky grin, bouncing on its toes.'),
    ('fighters', 'grove', 'Grove: a big friendly brown bear wearing a green sash belt made of leafy vines and a small pink flower '
                          'behind one ear, huge paws raised in a guard, strong and gentle.'),
    ('fighters', 'aero', 'Aero: a sky-blue and white hawk kid with feathered wings as arms, wearing a white wrap tunic and a '
                         'long teal scarf blowing in the wind, swirling white wind streaks around its feet, sharp but kind eyes.'),
    ('fighters', 'shade', 'Shade: a sleek black cat kid with glowing violet eyes, wearing a dark-purple ninja outfit with a long '
                          'scarf, a playful sly smile, little violet shadow wisps curling around its claws.'),
]

STAGES = [
    ('stages', 'rooftop', 'Sunset Rooftop: a flat city rooftop at sunset with water tanks, an antenna and strings of warm '
                          'bulb lights, an orange and pink sky with soft clouds, distant skyscraper silhouettes.'),
    ('stages', 'bamboo', 'Bamboo Dojo: a wooden dojo courtyard floor surrounded by tall green bamboo, red paper lanterns '
                         'hanging, cherry blossom petals drifting, soft morning light.'),
    ('stages', 'stars', 'Starlight Arena: a round flat stone arena floating among glowing clouds under a starry purple '
                        'night sky with a big moon and soft aurora ribbons.'),
]


def api_key():
    key = os.environ.get('OPENAI_API_KEY', '').strip()
    if key:
        return key
    for name in ('.env.local', '.env'):
        path = ROOT / name
        if path.is_file():
            for line in path.read_text(encoding='utf-8').splitlines():
                if '=' in line:
                    k, v = line.split('=', 1)
                    if k.strip().removeprefix('export ') == 'OPENAI_API_KEY':
                        return v.strip().strip('"\'')
    raise RuntimeError('OPENAI_API_KEY is not configured in the environment or .env.local.')


def prompt_for(entry):
    folder, _, subject = entry
    return f'{subject} {FIGHTER_STYLE if folder == "fighters" else STAGE_STYLE}'


def generate(entry, key, model, quality):
    folder, name = entry[0], entry[1]
    prompt = prompt_for(entry)
    fingerprint = hashlib.sha256(json.dumps([prompt, model, quality]).encode()).hexdigest()[:16]
    raw = CACHE / f'{folder}-{name}.png'
    meta = CACHE / f'{folder}-{name}.json'
    if raw.is_file() and meta.is_file() and json.loads(meta.read_text()).get('fingerprint') == fingerprint:
        return entry, 'cached'
    body = {'model': model, 'prompt': prompt, 'n': 1, 'quality': quality, 'output_format': 'png'}
    if folder == 'stages':
        body.update(size='1536x1024', background='opaque')
    else:
        body.update(size='1024x1024', background='transparent')
    request = urllib.request.Request('https://api.openai.com/v1/images/generations', data=json.dumps(body).encode(),
                                     headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=300) as response:
                data = json.loads(response.read())
            break
        except urllib.error.HTTPError as error:
            detail = error.read().decode('utf-8', 'replace')[:400]
            if error.code in (429, 500, 502, 503) and attempt < 2:
                time.sleep(8 * (attempt + 1))
                continue
            raise RuntimeError(f'{folder}/{name}: HTTP {error.code} {detail}') from None
    raw.write_bytes(base64.b64decode(data['data'][0]['b64_json']))
    meta.write_text(json.dumps({'fingerprint': fingerprint, 'model': model, 'quality': quality, 'prompt': prompt}, indent=1))
    return entry, 'generated'


def trimmed(raw):
    """The figure cropped out of its transparent canvas."""
    image = Image.open(raw).convert('RGBA')
    alpha = image.getchannel('A').point(lambda a: 0 if a < 12 else a)
    image.putalpha(alpha)
    return image.crop(alpha.getbbox() or (0, 0, *image.size))


def pack(entry):
    folder, name = entry[0], entry[1]
    raw = CACHE / f'{folder}-{name}.png'
    target = PUBLIC / folder
    target.mkdir(parents=True, exist_ok=True)
    out = target / f'{name}.webp'
    if folder == 'stages':
        Image.open(raw).convert('RGB').resize((1280, 853), Image.Resampling.LANCZOS).save(out, 'WEBP', quality=80, method=6)
        return out
    # Centre the figure in a square, standing on the bottom edge, so every
    # fighter shares the same footprint and stands on the stage floor.
    figure = trimmed(raw)
    side = int(max(figure.size) * 1.04)
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(figure, ((side - figure.width) // 2, side - figure.height))
    canvas.resize((512, 512), Image.Resampling.LANCZOS).save(out, 'WEBP', quality=86, method=6)
    return out


def pack_cover(left='blaze', right='frost', stage='rooftop'):
    """The game-island card: a stage with two fighters squaring up."""
    stage_raw = CACHE / f'stages-{stage}.png'
    if not all((CACHE / f'fighters-{name}.png').is_file() for name in (left, right)) or not stage_raw.is_file():
        return None
    cover = Image.open(stage_raw).convert('RGB').resize((1200, 800), Image.Resampling.LANCZOS)
    for name, x, flip in ((left, 330, False), (right, 870, True)):
        figure = trimmed(CACHE / f'fighters-{name}.png')
        scale = 520 / figure.height
        figure = figure.resize((int(figure.width * scale), 520), Image.Resampling.LANCZOS)
        if flip:
            figure = ImageOps.mirror(figure)
        cover.paste(figure, (x - figure.width // 2, 760 - figure.height), figure)
    out = PUBLIC / 'cover.webp'
    cover.save(out, 'WEBP', quality=80, method=6)
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', default='gpt-image-2.6-flare')
    parser.add_argument('--quality', choices=['low', 'medium', 'high'], default='medium')
    parser.add_argument('--only', default='')
    parser.add_argument('--concurrency', type=int, default=4)
    parser.add_argument('--pack-only', action='store_true')
    args = parser.parse_args()
    entries = FIGHTERS + STAGES
    if args.only:
        wanted = {item.strip() for item in args.only.split(',') if item.strip()}
        entries = [entry for entry in entries if entry[1] in wanted]
    CACHE.mkdir(parents=True, exist_ok=True)
    failures = []
    if not args.pack_only:
        key = api_key()
        with ThreadPoolExecutor(max_workers=max(1, min(args.concurrency, 6))) as pool:
            jobs = [pool.submit(generate, entry, key, args.model, args.quality) for entry in entries]
            for job in as_completed(jobs):
                try:
                    entry, status = job.result()
                    print(f'[{entry[0]}/{entry[1]}] {status}', flush=True)
                except Exception as error:  # keep going; report at the end
                    failures.append(str(error))
                    print(f'FAILED {error}', flush=True)
    for entry in entries:
        if (CACHE / f'{entry[0]}-{entry[1]}.png').is_file():
            out = pack(entry)
            print(f'packed {out.relative_to(ROOT)} {out.stat().st_size // 1024} KB', flush=True)
    cover = pack_cover()
    if cover:
        print(f'packed {cover.relative_to(ROOT)} {cover.stat().st_size // 1024} KB', flush=True)
    if failures:
        print(f'{len(failures)} failed', file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
