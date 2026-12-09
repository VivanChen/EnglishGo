"""Generate the Skybook (天書三國) artwork with the OpenAI image API.

Portraits, map sprites and terrain decorations are transparent PNGs from the
model, trimmed and saved as WebP standing on the bottom edge; backgrounds are
wide opaque pictures. Everything lands in public/images/skybook/. Raw PNGs are
cached in tmp/skybook-art/ so a rerun only pays for missing or changed images.
The arcade cover is composed from the title art.

    python scripts/generateSkybookArt.py            # missing images only
    python scripts/generateSkybookArt.py --only liubei,peach
    python scripts/generateSkybookArt.py --pack-only # reprocess cached PNGs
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

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / 'public' / 'images' / 'skybook'
CACHE = ROOT / 'tmp' / 'skybook-art'

ART = ('Original character design in a painterly Chinese ink-outline and soft watercolor style with warm muted '
       'colors and gentle cel shading, for a teen historical strategy game set in the late Eastern Han dynasty. ')

PORTRAIT_STYLE = (ART + 'Bust portrait from the chest up, three-quarter view facing right, expressive face, one single '
                  'character centered and not cropped at the head, no text, no letters, no frame, no border, '
                  'transparent background.')

SPRITE_STYLE = ('Cute chibi super-deformed game map unit, about two and a half heads tall, big head, readable '
                'silhouette, bold dark ink outline with soft watercolor shading, full body standing on the ground, '
                'three-quarter view facing right, one single figure centered and fully visible, no text, no letters, '
                'no ground shadow, no base, transparent background.')

DECOR_STYLE = ('Single terrain decoration for a classic tactics game map, seen from a high three-quarter top-down '
               'angle, compact and fitting inside one square map tile, painterly ink outline and soft watercolor '
               'colors, no characters, no text, no ground plane, no shadow, transparent background.')

SCENE_STYLE = ('Wide cinematic background illustration for a visual-novel story scene, painterly ink and watercolor, '
               'warm muted palette, soft light, plenty of calm space in the lower third for dialogue, no text, '
               'no letters, no logos, no watermark.')

LIUBEI = ('Liu Bei as a kind earnest handsome young man of about twenty-four with natural slightly long earlobes, '
          'gentle determined eyes, '
          'a black topknot tied with a plain dark cloth, a simple beige and green Han-dynasty robe with a light brown '
          'leather chest guard')
GUANYU = ('Guan Yu as a tall dignified man with a deep red face, narrow phoenix eyes, thick eyebrows and a very long '
          'flowing black beard, a green headscarf, a green robe over dark green lamellar armor')
ZHANGFEI = ('Zhang Fei as a burly loud cheerful man with big round fierce eyes, a bristly spiky black beard like '
            'tiger whiskers, a black head wrap, black and dark bronze armor with a tiger-face belt buckle')
# Jian Yong, Liu Bei's friend from boyhood and his first follower. Blue, not
# ochre: anything yellow reads as a Yellow Turban on the map.
JIANYONG = ('Jian Yong as a lanky easy-going young man of about twenty-four with a sly good-humoured grin, '
            'narrow smiling eyes and a thin moustache, black hair in a loose topknot tied with a slate-blue cloth, '
            'a plain slate-blue and brown scholar\'s robe with a light leather bracer on his left forearm')
HERO_M = ('a modern Taiwanese junior high school boy of fifteen, short black hair, a white short-sleeved school shirt '
          'with a navy school badge, navy trousers, a navy backpack strap over one shoulder, curious brave expression')
HERO_F = ('a modern Taiwanese junior high school girl of fifteen, shoulder-length black hair with a small star hair '
          'clip, a white short-sleeved school shirt with a navy school badge, a navy pleated skirt, a navy backpack '
          'strap over one shoulder, curious brave expression')
ZOUJING = ('Zou Jing, a middle-aged Han imperial army colonel with a neat moustache, red and black lamellar armor, '
           'a crested helmet and a red cape, stern but fair')
CHENG = ('Cheng Yuanzhi, a thick-set fierce rebel general with a yellow headband, a short black beard, yellow and '
         'brown leather armor with yellow cloth, an arrogant grin')
DENGMAO = ('Deng Mao, a lean wiry rebel officer with a yellow headband, a scar across his cheek, a thin moustache, '
           'patched brown armor with yellow cloth, a sly look')
LEIHU = ('Lei Hu, a bald bandit chief with a bushy beard, a yellow headband tied around his forehead, a sleeveless '
         'brown vest, a big bully grin')
GUANHAI = ('Guan Hai, a towering fierce Yellow Turban rebel chieftain with a wild black mane of hair under a yellow '
           'headband, a thick jaw beard, heavy yellow and black iron armor with a tiger pelt over one shoulder, a '
           'fearsome confident glare')
GONGJING = ('Gong Jing, the elderly Han-dynasty governor of Qingzhou, a thin dignified official with a grey goatee, a '
            'black official hat, dark red official robes over light armor, tired but grateful eyes')
LUZHI = ('Lu Zhi, a tall dignified Han-dynasty general and Confucian scholar in his fifties with a long grey-streaked '
         'beard, a black scholar official hat, dark blue robes over silver-grey armor, wise stern eyes')
HUANGFUSONG = ('Huangfu Song, a seasoned Han imperial general in his fifties with a square jaw and a short grey beard, '
               'a red-plumed helmet, crimson and bronze lamellar armor with a red cape, calm commanding eyes')
CAOCAO = ('Cao Cao as an ambitious sharp-witted young Han cavalry officer of about thirty, of modest height, narrow '
          'intelligent eyes, a long neat black beard, a black cap, dark crimson and black lamellar armor with a red '
          'cloak, a confident sly half smile')
ZHANGLIANG = ('Zhang Liang, a gaunt intense Yellow Turban Taoist warlord with a yellow cloth crown, long loose black '
              'hair, a pointed black beard, a yellow robe with red and black Taoist talisman patterns over light '
              'armor, burning zealous eyes')
BOCAI = ('Bo Cai, a stocky battle-hardened Yellow Turban rebel commander with a yellow headband, a broad flat nose, a '
         'thick black beard, brown leather and iron armor with yellow cloth, a scowl')
DONGZHUO = ('Dong Zhuo, a big heavy-set arrogant Han frontier general in his forties from the far northwest, a broad '
            'fleshy face, small sharp eyes, a thick curly black beard, a black official cap with a gold ornament, '
            'heavy black and gold scale armor with a dark fur collar, a haughty sneer')
ZHANGJIAO = ('Zhang Jiao, the gaunt elderly founder of the Yellow Turban Taoist sect in his sixties, long white-streaked '
             'hair and a long thin white beard, deep-set calm glowing eyes, a tall golden-yellow Taoist crown, flowing '
             'yellow and white robes embroidered with red talismans and a yin-yang sign, a mysterious sad smile')
ZHANGBAO = ('Zhang Bao, a wiry sinister Yellow Turban sorcerer of about forty, wild black hair under a yellow cloth '
            'crown, a forked black beard, dark purple and yellow robes with black talisman patterns, a menacing smile')
ZHUJUN = ('Zhu Jun, a stern blunt Han imperial general in his late forties with a long face, a neat black beard '
          'touched with grey, a black helmet with a red tassel, dark iron and red lamellar armor, a no-nonsense look')
GAOSHENG = ('Gao Sheng, a brash young Yellow Turban rebel officer with a yellow headband, a black topknot, a thin '
            'moustache, yellow and dark leather armor, a cocky grin')
HANZHONG = ('Han Zhong, a weary desperate Yellow Turban rebel chief in his thirties with a yellow headband, a tired '
            'gaunt face, a short scruffy beard, dented yellow and brown lamellar armor, eyes full of grim resolve')
ZHAOHONG = ('Zhao Hong, a fierce proud Yellow Turban rebel warlord of about forty with a yellow cloth turban, a thick '
            'black beard, heavy yellow-lacquered lamellar armor with a dark red cape, a scornful sneer')
SUNZHONG = ('Sun Zhong, a sly nervous Yellow Turban rebel chief with a yellow headband over a balding head, a thin '
            'drooping moustache, shifty eyes, a yellow quilted armor vest over brown clothes')
SUNJIAN = ('Sun Jian, the bold handsome Tiger of Jiangdong in his late twenties, a strong jaw, a short neat beard, '
           'a red headscarf tied under a bronze helmet, red and black lamellar armor with tiger-stripe trim, a fearless grin')

PORTRAITS = [
    ('portraits', 'liubei', LIUBEI + '.'),
    ('portraits', 'guanyu', GUANYU + '.'),
    ('portraits', 'zhangfei', ZHANGFEI + '.'),
    ('portraits', 'hero_m', HERO_M + ', holding a softly glowing golden book against the chest.'),
    ('portraits', 'hero_f', HERO_F + ', holding a softly glowing golden book against the chest.'),
    ('portraits', 'zoujing', ZOUJING + '.'),
    ('portraits', 'jianyong', JIANYONG + ', a small crossbow slung on his back.'),
    ('portraits', 'cheng', CHENG + '.'),
    ('portraits', 'dengmao', DENGMAO + '.'),
    ('portraits', 'leihu', LEIHU + '.'),
    ('portraits', 'rebel', 'A young Yellow Turban rebel foot soldier with a yellow headband, simple patched brown '
                           'peasant clothes, nervous but stubborn face.'),
    ('portraits', 'taoist', 'A Yellow Turban Taoist sorcerer with a yellow robe covered in red talismans, a yellow '
                            'cloth hat, a thin long beard, mysterious narrow eyes.'),
    ('portraits', 'villager', 'An elderly Han-dynasty farmer villager with a grey beard, a woven straw hat on his '
                              'back and plain hemp clothes, worried kind face.'),
    ('portraits', 'farmgirl', 'A young Han-dynasty village girl of about twelve with two hair buns, plain light-blue '
                              'hemp clothes, frightened but brave face.'),
    ('portraits', 'guanhai', GUANHAI + '.'),
    ('portraits', 'gongjing', GONGJING + '.'),
    ('portraits', 'han_soldier', 'A young Han imperial army soldier in red lamellar armor and a small round helmet, '
                                 'steady loyal face.'),
    ('portraits', 'luzhi', LUZHI + '.'),
    ('portraits', 'huangfusong', HUANGFUSONG + '.'),
    ('portraits', 'caocao', CAOCAO + '.'),
    ('portraits', 'zhangliang', ZHANGLIANG + '.'),
    ('portraits', 'bocai', BOCAI + '.'),
    ('portraits', 'dongzhuo', DONGZHUO + '.'),
    ('portraits', 'zhangjiao', ZHANGJIAO + '.'),
    ('portraits', 'zhangbao', ZHANGBAO + '.'),
    ('portraits', 'zhujun', ZHUJUN + '.'),
    ('portraits', 'gaosheng', GAOSHENG + '.'),
    ('portraits', 'hanzhong', HANZHONG + '.'),
    ('portraits', 'zhaohong', ZHAOHONG + '.'),
    ('portraits', 'sunzhong', SUNZHONG + '.'),
    ('portraits', 'sunjian', SUNJIAN + '.'),
    ('portraits', 'wu_soldier', 'A young soldier from the lower Yangtze region in red and black leather armor with a '
                                'red headscarf, sunburnt determined face.'),
]

SPRITES = [
    ('units', 'liubei', LIUBEI + ', holding a pair of straight twin swords.'),
    ('units', 'guanyu', GUANYU + ', riding a tall red-brown warhorse and holding a long crescent-moon glaive.'),
    ('units', 'zhangfei', ZHANGFEI + ', on foot, holding a very long spear with a wavy serpent-shaped blade.'),
    ('units', 'hero_m', HERO_M + ', holding up an open glowing golden book.'),
    ('units', 'hero_f', HERO_F + ', holding up an open glowing golden book.'),
    ('units', 'zoujing', ZOUJING + ', riding a white warhorse and holding a spear.'),
    ('units', 'jianyong', JIANYONG + ', on foot, holding a light wooden crossbow, a rolled bamboo scroll tucked into his belt.'),
    ('units', 'han_rider', 'A Han imperial army cavalryman in red lamellar armor and a red-plumed helmet riding a '
                           'brown horse and holding a spear.'),
    ('units', 'han_archer', 'A Han imperial army crossbowman in red lamellar armor and a small helmet, holding a '
                            'crossbow.'),
    ('units', 'yt_soldier', 'A Yellow Turban rebel foot soldier with a yellow headband, patched brown clothes, a '
                            'wooden shield and a crude spear.'),
    ('units', 'yt_archer', 'A Yellow Turban rebel archer with a yellow headband, patched brown clothes, holding a '
                           'short bow.'),
    ('units', 'yt_rider', 'A Yellow Turban rebel rider with a yellow headband and yellow cloth armor riding a '
                          'scruffy grey horse and holding a spear.'),
    ('units', 'yt_taoist', 'A Yellow Turban Taoist sorcerer in a yellow robe with red talismans, holding a '
                           'peach-wood sword and a paper talisman.'),
    ('units', 'yt_brute', 'A huge muscular Yellow Turban brute with a yellow headband, bare arms, holding a giant '
                          'wooden club.'),
    ('units', 'cheng', CHENG + ', riding a black warhorse and holding a heavy broad saber.'),
    ('units', 'dengmao', DENGMAO + ', riding a dun horse and holding a spear.'),
    ('units', 'leihu', LEIHU + ', on foot, holding a big axe.'),
    ('units', 'villager', 'An elderly Han-dynasty farmer with a grey beard, a woven straw hat on his back and plain '
                          'hemp clothes, carrying a small cloth bundle, worried face.'),
    ('units', 'farmgirl', 'A young Han-dynasty village girl of about twelve with two hair buns, plain light-blue hemp '
                          'clothes, hugging a small basket of grain, frightened but brave.'),
    ('units', 'refugee', 'A thin hungry famine refugee peasant with a torn yellow cloth tied on his head, ragged grey '
                         'clothes, holding a farming hoe like a weapon, tired sad face.'),
    ('units', 'guanhai', GUANHAI + ', on foot, holding a huge heavy long-handled iron saber.'),
    ('units', 'han_soldier', 'A Han imperial army spearman in red lamellar armor and a small helmet, holding a round '
                             'shield and a spear.'),
    ('units', 'caocao', CAOCAO + ', riding a dark bay warhorse and holding a straight long sword.'),
    ('units', 'zhangliang', ZHANGLIANG + ', on foot, holding a peach-wood sword and a glowing paper talisman.'),
    ('units', 'bocai', BOCAI + ', riding a brown warhorse and holding a long spear.'),
    ('units', 'dongzhuo', DONGZHUO + ', riding a huge black warhorse and holding a heavy broad saber, a torn cape.'),
    ('units', 'zhangjiao', ZHANGJIAO + ', on foot, leaning on a tall staff with jingling rings and holding an old '
                                       'glowing book.'),
    ('units', 'zhangbao', ZHANGBAO + ', on foot, holding a black sword high while yellow paper talismans swirl '
                                     'around him.'),
    ('units', 'gaosheng', GAOSHENG + ', riding a grey warhorse and holding a long curved saber.'),
    ('units', 'liang_rider', 'A frontier cavalryman of the far northwest in dark brown leather and iron scale armor '
                             'with a fur hat, riding a stocky shaggy steppe horse and holding a lance.'),
    ('units', 'hanzhong', HANZHONG + ', on foot, holding a notched broad saber and a battered round shield.'),
    ('units', 'zhaohong', ZHAOHONG + ', riding a big chestnut warhorse and holding a long spear.'),
    ('units', 'sunzhong', SUNZHONG + ', on foot, holding a heavy curved saber.'),
    ('units', 'sunjian', SUNJIAN + ', on foot, holding an old bronze-hilted saber high, a coiled climbing rope over one '
                                   'shoulder.'),
    ('units', 'wu_soldier', 'A soldier from the lower Yangtze region in red and black leather armor with a red '
                            'headscarf, holding a round shield and a short spear.'),
    ('units', 'paper_soldier', 'A spooky but cute magic soldier cut and folded from yellow paper and straw, a flat '
                               'paper body with red ink talisman markings, a blank paper face with two painted dot '
                               'eyes, holding a paper sword, its paper edges fluttering.'),
]

DECOR = [
    ('decor', 'forest', 'A tight cluster of three leafy green deciduous trees.'),
    ('decor', 'hill', 'A low rounded grassy hill with a few stones and tufts of grass.'),
    ('decor', 'mountain', 'A steep rocky grey-brown mountain peak with a little green moss.'),
    ('decor', 'village', 'A small Han-dynasty farmhouse with mud-brick walls, a thatched roof and a little fence.'),
    ('decor', 'ruins', 'A burned-down small farmhouse with a collapsed charred thatched roof and wisps of smoke.'),
    ('decor', 'camp', 'A rebel army camp tent made of patched yellow cloth with a tall yellow banner on a pole and a '
                      'wooden palisade.'),
    ('decor', 'bigtree', 'One large old gnarled tree with a wide green crown on a small grassy hill.'),
    ('decor', 'wall', 'A short straight section of a grey brick and rammed-earth Han-dynasty city wall with '
                      'crenellated battlements on top, wider than it is tall, plain and even from left to right so '
                      'sections can line up side by side.'),
    ('decor', 'gate', 'A Han-dynasty city gate: a short grey brick wall section with a big arched wooden gate door '
                      'with iron studs and a small dark tiled gate-tower roof above it, two little red banners.'),
    ('decor', 'grass', 'A dense clump of tall dry golden-yellow autumn grass and reeds, thick and wild, wider than it '
                       'is tall.'),
    ('decor', 'blaze', 'Bright orange and yellow flames roaring up from a patch of burning dry grass, with a few sparks '
                       'and a wisp of dark smoke, no logs.'),
    ('decor', 'altar', 'A small square stone Taoist sorcery altar with a bronze incense burner pouring out swirling dark '
                       'purple smoke, three short poles with yellow paper talismans fluttering, a yellow cloth on top.'),
    ('decor', 'shut', 'A Han-dynasty city gate shut tight: a short grey brick wall section with a big arched wooden gate '
                      'door barred by a thick timber beam, iron studs, a small dark tiled gate-tower roof above it, one '
                      'torn yellow rebel banner.'),
    ('decor', 'brokenaltar', 'A toppled broken small square stone Taoist altar, a knocked-over bronze incense burner, '
                             'snapped poles and torn yellow paper talismans scattered on the ground, no smoke.'),
]

SCENES = [
    ('scenes', 'study', 'A modern Taiwanese student desk in a small bedroom at night: a desk lamp, an open history '
                        'textbook about the Three Kingdoms, a worn English vocabulary book, rain streaking the window '
                        'and a lightning flash outside, cozy but mysterious mood, no people.'),
    ('scenes', 'village', 'The outskirts of a small Han-dynasty farming village in northern China at dusk: thatched '
                          'mud-brick houses, a dirt road, wheat fields, smoke rising in the distance and tiny yellow '
                          'banners on the far horizon, no people.'),
    ('scenes', 'market', 'A busy-looking but empty Han-dynasty county town street by a city gate in daylight: wooden '
                         'shops, a tavern with a cloth banner, a notice board with a posted proclamation scroll, no '
                         'people.'),
    ('scenes', 'peach', 'A peach orchard in full pink bloom in soft spring sunlight, a small stone altar with incense '
                        'smoke and offerings of wine cups, drifting petals, no people.'),
    ('scenes', 'tent', 'Inside a Han-dynasty army command tent at night: a low wooden table with a bamboo-strip map, '
                       'candles, weapon racks, red banners, no people.'),
    ('scenes', 'daxing', 'A wide mountain valley battlefield in ancient China: rocky slopes with countless yellow '
                         'rebel banners on the hills, a small camp with red banners on the plain in the foreground, '
                         'dramatic clouds at sunrise, no close-up people.'),
    ('scenes', 'title', 'Key art: a peach orchard in full bloom at golden hour on a hill, three ancient heroes seen '
                        'from behind as dark silhouettes standing together, and beside them a modern teenager '
                        'silhouette holding up an open book that glows with golden light and floating letters of '
                        'light, epic and warm.'),
    ('scenes', 'qingzhou', 'A walled Han-dynasty city on a wide plain under siege at dawn: long grey city walls with a '
                           'gate tower and red banners, countless yellow rebel banners and tents camped around it, low '
                           'wooded hills with a narrow valley road in the foreground, thin smoke rising, no close-up '
                           'people.'),
    ('scenes', 'yingchuan', 'A vast plain of tall dry golden grass at night under a bright moon: countless yellow rebel '
                            'tents and banners camped deep in the grass, a strong wind bending the grass, a few '
                            'campfires glowing, a distant walled town on the horizon, no close-up people.'),
    ('scenes', 'guangzong', 'A wide yellow-earth plain outside a walled Han-dynasty city in hazy afternoon light: a '
                            'broken imperial army camp with fallen red banners in the middle distance, a dusty road '
                            'and a small river with a wooden bridge, countless yellow rebel banners pouring out of the '
                            'far city gate under clouds of dust, no close-up people.'),
    ('scenes', 'wancheng', 'A high-walled Han-dynasty city on a river plain at dusk: tall grey walls with a barred south '
                           'gate and a gate tower flying yellow rebel banners, imperial red-banner camps with siege ladders '
                           'and a battering ram on the plain, an open road leading away from the quiet east gate, smoke '
                           'rising, no close-up people.'),
    ('scenes', 'quyang', 'A rocky valley in ancient China under a sky of swirling black clouds and purple lightning: a '
                         'Taoist altar with yellow banners on a hilltop, dark wind blowing sand and paper talismans '
                         'through the air, an eerie mood, a small imperial camp with red banners in the foreground, '
                         'no close-up people.'),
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


STYLE = {'portraits': PORTRAIT_STYLE, 'units': SPRITE_STYLE, 'decor': DECOR_STYLE, 'scenes': SCENE_STYLE}


def prompt_for(entry):
    folder, _, subject = entry
    return f'{subject} {STYLE[folder]}'


def generate(entry, key, model, quality):
    folder, name = entry[0], entry[1]
    prompt = prompt_for(entry)
    fingerprint = hashlib.sha256(json.dumps([prompt, model, quality]).encode()).hexdigest()[:16]
    raw = CACHE / f'{folder}-{name}.png'
    meta = CACHE / f'{folder}-{name}.json'
    if raw.is_file() and meta.is_file() and json.loads(meta.read_text()).get('fingerprint') == fingerprint:
        return entry, 'cached'
    body = {'model': model, 'prompt': prompt, 'n': 1, 'quality': quality, 'output_format': 'png'}
    if folder == 'scenes':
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
        except (urllib.error.URLError, TimeoutError) as error:
            if attempt < 2:
                time.sleep(8 * (attempt + 1))
                continue
            raise RuntimeError(f'{folder}/{name}: {error}') from None
    raw.write_bytes(base64.b64decode(data['data'][0]['b64_json']))
    meta.write_text(json.dumps({'fingerprint': fingerprint, 'model': model, 'quality': quality, 'prompt': prompt}, indent=1))
    return entry, 'generated'


def trimmed(raw):
    """The figure cropped out of its transparent canvas."""
    image = Image.open(raw).convert('RGBA')
    alpha = image.getchannel('A').point(lambda a: 0 if a < 12 else a)
    image.putalpha(alpha)
    return image.crop(alpha.getbbox() or (0, 0, *image.size))


SIZES = {'portraits': 512, 'units': 256, 'decor': 256}


def pack(entry):
    folder, name = entry[0], entry[1]
    raw = CACHE / f'{folder}-{name}.png'
    target = PUBLIC / folder
    target.mkdir(parents=True, exist_ok=True)
    out = target / f'{name}.webp'
    if folder == 'scenes':
        Image.open(raw).convert('RGB').resize((1280, 853), Image.Resampling.LANCZOS).save(out, 'WEBP', quality=80, method=6)
        return out
    # Centre the figure in a square, standing on the bottom edge, so every
    # unit and portrait shares the same footprint.
    figure = trimmed(raw)
    side = int(max(figure.size) * 1.04)
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(figure, ((side - figure.width) // 2, side - figure.height))
    size = SIZES[folder]
    canvas.resize((size, size), Image.Resampling.LANCZOS).save(out, 'WEBP', quality=86, method=6)
    return out


def pack_cover():
    """The game-island card: the title art cropped to the card's shape."""
    raw = CACHE / 'scenes-title.png'
    if not raw.is_file():
        return None
    image = Image.open(raw).convert('RGB')
    width, height = image.size
    crop_h = int(width * 2 / 3)
    top = max(0, (height - crop_h) // 2)
    out = PUBLIC / 'cover.webp'
    image.crop((0, top, width, top + crop_h)).resize((1200, 800), Image.Resampling.LANCZOS).save(out, 'WEBP', quality=80, method=6)
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', default='gpt-image-2.6-flare')
    parser.add_argument('--quality', choices=['low', 'medium', 'high'], default='medium')
    parser.add_argument('--only', default='')
    parser.add_argument('--concurrency', type=int, default=5)
    parser.add_argument('--pack-only', action='store_true')
    args = parser.parse_args()
    entries = PORTRAITS + SPRITES + DECOR + SCENES
    if args.only:
        wanted = {item.strip() for item in args.only.split(',') if item.strip()}
        entries = [entry for entry in entries if entry[1] in wanted or f'{entry[0]}/{entry[1]}' in wanted]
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
