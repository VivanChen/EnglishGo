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

BATTLE_STYLE = ('Side-view stage backdrop for a close-up battle scene in a tactics game, seen from a low camera at '
                'standing height, painterly ink and watercolor Three Kingdoms storybook style, warm muted palette, '
                'the horizon a little above the middle, a broad flat open strip of ground across the whole lower '
                'third with nothing standing on it, scenery kept to the background and the far left and right edges, '
                'no people, no animals, no weapons, no text, no letters, no logos, no watermark.')

VFX_STYLE = ('Brilliant luminous magical effect artwork for a close-up battle animation in a painterly Three Kingdoms '
             'storybook tactics game, glowing light with soft painterly edges, one single subject centered and fully '
             'visible with room around it, no people, no text, no letters, no frame, no border, no ground, '
             'transparent background.')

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

# Chapter 4: the inspector at Anxi, and Zhang Chun's revolt with the Wuhuan in You province.
DUYOU = ('A pompous fat middle-aged Han-dynasty government inspector with a smug haughty sneer, small greedy eyes, a '
         'thin pointed moustache and goatee, a black official gauze cap with stiff side wings, a rich crimson and gold '
         'brocade robe stretched over a big round belly, a carved jade hook on his belt')
ZHANGCHUN = ('Zhang Chun, a proud ambitious rebel warlord of about forty-five who calls himself the General Who Fills '
             'the Heavens, a hard face with a long black beard, black-lacquered lamellar armor with gold trim, a dark '
             'wolf-fur mantle over his shoulders, a tall helmet with a black plume')
QIULIJU = ('Qiuliju, a weathered dignified chieftain of the Wuhuan steppe people in his fifties, a shaved crown with '
           'two long grey braids at the sides, a drooping grey moustache, a tall fur-trimmed felt hat, a fur-lined '
           'leather coat with bronze plaques, wise wary eyes')
WUHUAN = ('A young Wuhuan steppe horse archer with a partly shaved head and thin braids, a fur-trimmed felt cap, a '
          'brown leather coat with a sheepskin collar, a quiver of arrows at his hip')
LIUYU = ('Liu Yu, the gentle wise elderly Han governor of You province in his sixties, a long neat white beard, a '
         'kind calm face, a tall black official hat, plain dark blue scholar-official robes with no ornaments')
ZCSOLDIER = ('A rebel foot soldier of Zhang Chun\'s army in black leather armor with a black headscarf, a hard '
             'scarred face')

# Chapter 5: the coalition against Dong Zhuo, Hua Xiong at Sishui and Lü Bu at Hulao.
HUAXIONG = ('Hua Xiong, a towering ferocious human Xiliang general of about forty with a big square head and a broad '
            'scowling face, a thick bristling black beard, heavy eyebrows, a dark iron helmet with a red horsehair '
            'tassel, black iron lamellar armor with bronze plates, a dark red cloak')
HUZHEN = ('Hu Zhen, a stern scheming Xiliang officer in his forties with narrow eyes, a thin moustache and a short '
          'pointed beard, overlapping dark iron fish-scale armor, a dark green cloak, a plain iron helmet')
LUBU = ('Lu Bu, the peerless warrior, a strikingly handsome tall young general of about thirty with a cold proud '
        'arrogant gaze, a purple-gold hair crown with three prongs and two very long pheasant tail feathers curving '
        'back, a red brocade battle robe embroidered with a hundred flowers, a gleaming armor of interlinked plates '
        'with a fierce beast-face chest guard, a lion-head belt buckle')
GONGSUNZAN = ('Gongsun Zan, the White Horse General, a tall handsome northern Han commander in his late thirties, a '
              'clean strong face with a short neat beard, bright silver-white lamellar armor, a white cloak, a silver '
              'helmet with a white tassel')
BAIMA = ('A Han cavalry archer of the White Horse Volunteers in white-lacquered leather armor with a white cloak and '
         'a white headscarf, a quiver of white-fletched arrows at his hip')
XLSOLDIER = ('A tough Xiliang soldier from the far northwest frontier in dark brown leather and iron scale armor with '
             'a black headscarf, a weathered sunburnt face with a scruffy beard')
YUANSHAO = ('Yuan Shao, the noble handsome leader of the coalition of lords in his forties, dignified but vain, a neat '
            'long black beard, a tall golden official crown, gold-trimmed armor under a rich deep purple brocade cloak')
YUANSHU = ('Yuan Shu, an arrogant spoiled nobleman in his late thirties with a sneering haughty face and a thin '
           'moustache, a jeweled golden headpiece, a flashy gold and green brocade robe over gilded armor')

# Chapter 6: Gongsun Zan against Yuan Shao at the Pan River and Jie Bridge, and
# Zhao Yun. Yuan Shao's Hebei army wears deep indigo, apart from every other side.
ZHAOYUN = ('Zhao Yun, a strikingly handsome heroic young general of about twenty, tall and upright, bright brave '
           'eyes under strong dark eyebrows, a calm resolute expression, black hair in a topknot tied with a white '
           'ribbon, polished silver-white scale armor over a white robe, a flowing white cape')
WENCHOU = ('Wen Chou, a hulking ferocious northern Han general of about forty with a broad brutal face, a thick '
           'black beard, small fierce eyes, a heavy dark bronze helmet with a black plume, dark bronze and black plate '
           'armor with a bear pelt across his shoulders')
QUYI = ('Qu Yi, a hard veteran commander from the western frontier in his forties with a lean scarred face, a short '
        'grizzled beard and narrow cold eyes, a plain iron helmet, dark iron lamellar armor over deep indigo cloth, a '
        'deep indigo cloak')
HEBEI = ('A soldier of Yuan Shao\'s Hebei army in deep indigo cloth under iron lamellar armor with a deep indigo '
         'headscarf, a plain stern face')
TIANFENG = ('Tian Feng, an upright stern scholar-advisor in his fifties with a long grey beard and worried earnest '
            'eyes, a black scholar\'s cap, a plain dark indigo official robe')

# Chapter 7: Taishi Ci and Kong Rong at Beihai, and Cao Cao's revenge on Xuzhou.
# Cao Cao's army mourns his father: white ribbons and sashes over black armour.
TAISHICI = ('Taishi Ci, a tall lean heroic archer-warrior of about twenty-eight from the eastern coast, sharp keen '
            'hawk-like eyes, a short neat black beard, black hair in a topknot under a dark teal headband, light dark '
            'teal leather and scale armor, a quiver of long arrows on his back')
KONGRONG = ('Kong Rong, a dignified upright Confucian official in his early forties, a long thin black beard, kind but '
            'stubborn eyes, a tall black official hat, a deep blue scholar-official robe with a sword belt')
MIZHU = ('Mi Zhu, a wealthy gentle merchant-official of about thirty-five, a round friendly face with a neat short '
         'moustache, a fine pale gold silk robe with brocade trim, a black scholar cap')
TAOQIAN = ('Tao Qian, the frail kindly elderly governor of Xu province in his sixties, a long white beard and white '
           'hair, a tired gentle face, a tall black official hat, a dark green official robe')
XIAHOUDUN = ('Xiahou Dun, a fierce tough loyal general of about thirty-five with both eyes bright and bold, a square '
             'rugged face with a thick short black beard, a black iron helmet tied with a white mourning ribbon, black '
             'lacquered lamellar armor under a white mourning cloak')
YUJIN = ('Yu Jin, a strict stern disciplined general of about forty, a long severe face with a neat goatee and cold '
         'narrow eyes, a black iron helmet tied with a white mourning ribbon, neat black lacquered lamellar armor with a '
         'white mourning sash')
CCSOLDIER = ('A soldier of Cao Cao\'s army in black lacquered leather armor with a white mourning headscarf and a white '
             'mourning sash, a grim determined face')

# Chapter 8: Xuzhou thrice offered, Ji Ling at Xuyi and Lü Bu's night raid on
# Xiapi. Yuan Shu's Huainan army wears plum purple with bronze (never yellow);
# Lü Bu's Bingzhou men dark grey iron with crimson cords; Cao Bao's Danyang
# men dark grey quilted cloth with rust-brown headscarves.
JILING = ('Ji Ling, the top general of the Huainan army, a big powerful man of about forty with a broad fierce face, '
          'a thick black beard, heavy eyebrows, a bronze helmet with a plum-purple plume, plum-purple and bronze '
          'lamellar armor, a plum-purple cloak')
XUNZHENG = ('Xun Zheng, a cocky boastful young vanguard officer of the Huainan army with a pointed chin, a thin '
            'moustache and a smug grin, plum-purple and bronze lamellar armor, a plume on his bronze helmet')
HNSOLDIER = ('A soldier of the Huainan army in plum-purple cloth under bronze-trimmed lamellar armor with a '
             'plum-purple headscarf, a plain stolid face')
GAOSHUN = ('Gao Shun, a stern silent incorruptible commander of the Trap-Breaking Camp in his late thirties, a hard '
           'square face with short stubble and grave steady eyes, heavy dark grey iron plate armor laced with crimson '
           'cords, a heavy iron helmet')
ZHANGLIAO = ('Zhang Liao, a calm capable young cavalry general of about twenty-seven with keen steady eyes, a strong '
             'jaw and a neat short black beard, dark grey iron lamellar armor with crimson trim, a crimson cloak, an '
             'iron helmet with a crimson tassel')
CHENGONG = ('Chen Gong, a sharp shrewd scholar-strategist in his forties with a thin intense face, a long narrow black '
            'beard and clever restless eyes, a black scholar\'s cap, a dark grey robe with crimson trim')
CAOBAO = ('Cao Bao, a sulky resentful middle-aged Danyang officer with a puffy red face, a scraggly beard and a '
          'bitter scowl, red whip welts on one cheek, dark grey quilted cloth armor with rust-brown trim, a '
          'rust-brown headscarf')
DYSOLDIER = ('A tough Danyang soldier from the southern hills in dark grey quilted cloth armor with a rust-brown '
             'headscarf, a lean weathered face')
BZSOLDIER = ('A fierce Bingzhou soldier from the northern frontier in dark grey iron lamellar armor laced with crimson '
             'cords, a grey wolf-fur collar, a dark iron helmet, a hard scarred face')
CHENDENG = ('Chen Deng, a bold clever local gentleman-official of Xuzhou in his early thirties with bright lively eyes '
            'and a neat moustache, a black scholar-official hat, a teal-green robe over light leather armor')
GANFUREN = ('Lady Gan, a gentle graceful young woman of about twenty-two with fair skin and calm kind eyes, black hair '
            'in an elegant bun with a jade hairpin, a pale rose Han-dynasty robe with wide sleeves')
MIFUREN = ('Lady Mi, a bright spirited young woman of about twenty with a round friendly face and lively eyes, black '
           'hair in a high bun with small gold ornaments, a pale gold silk Han-dynasty robe with wide sleeves')

# Chapter 9: the White Gate Tower. Lü Bu's officers in the Bingzhou dark grey
# iron and crimson; Guo Jia in Cao Cao's dark blue and black.
CAOXING = ('Cao Xing, a wiry sharp-eyed archer officer of Lu Bu in his early thirties with a narrow face, a thin '
           'moustache and a sly confident half-smile, dark grey iron lamellar armor laced with crimson cords over a '
           'dark green hunting tunic, a leather quiver of arrows on his back')
HOUCHENG = ('Hou Cheng, a weathered horse-master officer of Lu Bu in his forties with a long tired face, a drooping '
            'moustache, sad resentful eyes and red whip welts on his neck, dark grey iron lamellar armor laced with '
            'crimson cords under a brown leather horse-keeper\'s apron')
SONGXIAN = ('Song Xian, a stocky blunt middle-aged gate captain of Lu Bu with a heavy square jaw, a short bristly '
            'grey-flecked beard and a sullen frown, dark grey iron lamellar armor laced with crimson cords, a dark '
            'iron helmet')
WEIXU = ('Wei Xu, Lu Bu\'s nervous brother-in-law, a thin young officer of about twenty-eight with a long face, worried '
         'darting eyes and a wispy beard, rather too-fine dark grey iron armor with crimson silk cords and a crimson '
         'sash')
GUOJIA = ('Guo Jia, Cao Cao\'s brilliant young strategist of about twenty-eight, a pale clever handsome face with a '
          'playful knowing smile and bright quick eyes, a slightly untidy topknot under a black scholar\'s cap, a '
          'loose dark blue robe with black trim, holding a small wine gourd')

# Chapter 10: Heroes over warm wine. The young Emperor Xian and his loyal
# in-law Dong Cheng at Xu; Cao Cao's officers in black lacquer and dark blue;
# Yuan Shu's starving Huainan army.
XIANDI = ('Emperor Xian of Han, a thin pale gentle young emperor of about eighteen with a delicate sad face, anxious '
          'gentle eyes and no beard, a black imperial mianguan crown with a flat board and dangling strings of jade '
          'beads, a black and deep red imperial dragon robe that looks a little too big for him')
DONGCHENG = ('Dong Cheng, a loyal anxious imperial in-law general in his fifties with a lined careworn face, a long '
             'grey-streaked beard and earnest worried eyes, a black official cap, a deep crimson court robe with a '
             'jade belt')
ZHULING = ('Zhu Ling, a steady watchful officer of Cao Cao in his late thirties with a long calm face, a trimmed black '
           'beard and wary measuring eyes, black lacquered lamellar armor with dark blue trim, a black iron helmet '
           'with a dark blue tassel')
CHEZHOU = ('Che Zhou, Cao Cao\'s haughty governor of Xuzhou in his forties with a heavy fleshy face, a thick black '
           'moustache, narrow suspicious eyes and a proud scowl, black lacquered lamellar armor with gold trim under '
           'a dark blue cloak, a black iron helmet with a red tassel')
HNHUNGRY = ('A starving Huainan soldier, gaunt and hollow-cheeked with sunken tired eyes, torn and faded plum-purple '
            'cloth over battered bronze-trimmed lamellar armor, a ragged plum-purple headscarf')

# Chapter 11: the Three Terms on the Hill. Cao Cao's officers in black
# lacquer and dark blue: Liu Dai and Wang Zhong, sent against Xuzhou; Xu
# Huang and Xu Chu, who ring the hill; and Xun Yu, who reads the wind.
LIUDAI = ('Liu Dai, a cautious nervous Cao Cao officer in his forties with a soft round face, a neat thin black beard '
          'and worried darting eyes, black lacquered lamellar armor with dark blue trim over a dark blue robe, a black '
          'iron helmet with a small dark blue tassel')
WANGZHONG = ('Wang Zhong, a stocky blustering Cao Cao officer in his late thirties with a broad red face, a bushy short '
             'black beard and startled round eyes, black lacquered lamellar armor with dark blue trim, a black iron '
             'helmet')
XUHUANG = ('Xu Huang, a steady stern Cao Cao general of about forty with a lean weathered face, a short neat black beard '
           'and calm serious eyes, heavy black lacquered lamellar armor with bronze trim, a black iron helmet with a dark '
           'blue plume')
XUCHU = ('Xu Chu, a huge burly bodyguard general of about thirty-five with a massive round head, a thick neck, a wild '
         'short black beard and a fierce simple glare, bare muscular arms, black iron scale armor over a dark blue '
         'tunic, a black headband')
XUNYU = ('Xun Yu, Cao Cao\'s wise dignified chief advisor of about thirty-six with a handsome refined calm face, a neat '
         'long black beard and thoughtful gentle eyes, a black scholar\'s cap, an elegant dark blue robe with black '
         'trim, holding a jade tablet')

# Chapter 12: Yuan Shao's great general at the White Horse ferry, in Hebei's
# crimson and gold. Chapter 13: Cao Cao's officers at the passes on Guan Yu's
# road north, and the old monk of the Zhenguo temple who warns him.
YANLIANG = ('Yan Liang, a towering proud Hebei general of about forty with a fierce broad face, a thick curly black '
            'beard and haughty narrow eyes, ornate golden lamellar armor with a roaring golden lion face on the chest '
            'over a deep crimson robe, a golden helmet with a tall red plume')
KONGXIU = ('Kong Xiu, a stubborn officious pass commander in his forties with a long thin face, a sparse pointed black '
           'beard and suspicious narrowed eyes, black lacquered lamellar armor with dark blue trim, a black iron helmet')
HANFU = ('Han Fu, a crafty grey-haired city governor of about fifty with a lean shrewd face, a neat grey goatee and sly '
         'eyes, a dark blue official robe under a black lacquered breastplate, a black official\'s cap')
MENGTAN = ('Meng Tan, a brash wiry Cao Cao officer of about thirty with a sharp grinning face, a short black mustache and '
           'restless eyes, light black leather lamellar armor with dark blue trim, a dark blue headscarf')
BIANXI = ('Bian Xi, a smooth-talking cunning pass commander in his late thirties with a smiling round face that hides '
          'cold eyes, a trim black mustache, black iron scale armor over a dark blue robe, a black iron helmet')
PUQING = ('Pujing, a kind wise elderly Buddhist monk of about seventy with a shaved head, long white eyebrows, a gentle '
          'wrinkled smiling face, a plain saffron-brown monk\'s robe and a long string of dark wooden prayer beads')

# Chapter 14: Cao Cao's old general who rides after Guan Yu to Gucheng, his
# flag-bearer, and the two who join Guan Yu on the road: Zhou Cang of Wolong
# Mountain and Guan Ping. Chapter 15: the Runan captains Liu Pi and Gong Du
# (once Yellow Turbans, so no yellow on them now), the Hebei generals who went
# over to Cao Cao at Guandu, Liu Bei's envoy Sun Qian and Liu Biao of Jingzhou.
CAIYANG = ('Cai Yang, a grizzled boastful veteran Cao Cao general of about fifty-five with a weathered angry face, a '
           'bushy grey-streaked beard and flaring nostrils, heavy black iron lamellar armor with dark blue trim and a '
           'black cape, a black iron helmet with a white tassel')
ZHOUCANG = ('Zhou Cang, a swarthy rugged loyal mountain warrior of about thirty with a dark weathered face, a thick curly '
            'black beard, wild bushy eyebrows and an honest fierce grin, a dark brown headscarf, battered leather and '
            'iron armor over a coarse dark green tunic, bare muscular forearms')
GUANPING = ('Guan Ping, an earnest brave young man of about eighteen with a fair handsome face, bright steady eyes and '
            'thick dark eyebrows, a green headband, light green lamellar armor over a pale green robe')
LIUPI = ('Liu Pi, a battle-scarred former rebel captain of about forty with a lean weathered honest face, a scruffy short '
         'beard, a pale scar across one cheek, a faded dark brown headscarf, patched dark brown leather armor')
GONGDU = ('Gong Du, a burly cheerful former rebel captain of about thirty-five with a broad round face, a bushy black '
          'beard and a big laugh, a dark red headscarf, patched brown leather and iron armor')
ZHANGHE = ('Zhang He, a capable elegant veteran general of about thirty-five with a sharp clever handsome face, a neat '
           'thin black mustache and goatee, calm keen eyes, polished dark steel lamellar armor with dark blue trim and '
           'a dark blue cape, a steel helmet with a black plume')
GAOLAN = ('Gao Lan, a big rough general of about forty with a broad heavy face, a thick black beard and a fierce scowl, '
          'heavy dark iron armor with faded crimson trim under a new black cloak, a dark iron helmet')
SUNQIAN = ('Sun Qian, Liu Bei\'s loyal envoy, a polite cultured scholar of about forty with a kind narrow face, a neat '
           'long black beard, a black scholar\'s cap and a plain dark green robe, holding a bamboo scroll')
LIUBIAO = ('Liu Biao, the governor of Jingzhou, a dignified elegant elderly gentleman of about sixty with a handsome long '
           'face, a long silvery beard, gentle but hesitant eyes, a tall black official\'s cap and a rich purple and gold '
           'brocade robe')

# Chapter 16: Jingzhou. The Jiangxia rebels Zhang Wu (on the Dilu horse) and
# Chen Sun, Liu Biao's Jingzhou army, Cai Mao who plots at Xiangyang, Yi Ji who
# warns Liu Bei, and the hermit Sima Hui, the Water Mirror. Chapter 17: Xu Shu
# (calling himself Shan Fu), and Cao Ren and Li Dian with their eight-gate formation.
ZHANGWU = ('Zhang Wu, an arrogant swaggering rebel general of Jiangxia of about thirty-five with a proud sneering face, '
           'a short pointed black beard, dark purple lamellar armor with tarnished bronze trim, a purple headscarf')
CHENSUN = ('Chen Sun, a burly greedy rebel captain of Jiangxia of about forty with a coarse heavy face, a thick bristly '
           'black beard and small greedy eyes, dented dark purple-trimmed iron armor, a purple headscarf')
JZSOLDIER = ('A soldier of the Jingzhou army in dark purple-brown lacquered leather armor with a purple headscarf, a '
             'stern face')
CAIMAO = ('Cai Mao, a scheming haughty Jingzhou commander of about forty with a thin sharp face, narrow suspicious eyes, '
          'a neat black mustache, rich dark purple scale armor with gold trim over a purple robe, a black helmet with a '
          'purple crest')
YIJI = ('Yi Ji, a gentle honest Jingzhou scholar-official of about thirty-five with a kind clever face, a short neat '
        'black beard and worried earnest eyes, a black scholar\'s cap and a plain blue-grey robe')
SIMAHUI = ('Sima Hui, the hermit sage called the Water Mirror, a serene old scholar of about sixty with a long flowing '
           'white beard, bright amused wise eyes and a gentle smile, a simple undyed hemp robe, a plain cloth cap, '
           'holding a smooth wooden walking staff')
XUSHU = ('Xu Shu, a lean upright scholar-swordsman of about thirty with a sharp intelligent face, a short black beard, '
         'steady earnest eyes, a dark blue silk headscarf, a plain dark blue scholar\'s robe with a straight sword '
         'belted at his side')
CAOREN = ('Cao Ren, Cao Cao\'s tough cousin, a steady veteran general of about forty with a square stern face, a thick '
          'short black beard, heavy black iron lamellar armor with dark blue trim and a black cape, a black iron helmet '
          'with a red plume')
LIDIAN = ('Li Dian, a calm thoughtful young Cao Cao general of about thirty with a refined scholarly face and a neat '
          'short beard, black lamellar armor over a dark blue robe, a black iron helmet')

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
    ('portraits', 'duyou', DUYOU + '.'),
    ('portraits', 'zhangchun', ZHANGCHUN + '.'),
    ('portraits', 'qiuliju', QIULIJU + '.'),
    ('portraits', 'wuhuan_rider', WUHUAN + ', fierce proud face.'),
    ('portraits', 'zc_soldier', ZCSOLDIER + '.'),
    ('portraits', 'liuyu', LIUYU + '.'),
    ('portraits', 'huaxiong', HUAXIONG + '.'),
    ('portraits', 'huzhen', HUZHEN + '.'),
    ('portraits', 'lubu', LUBU + '.'),
    ('portraits', 'gongsunzan', GONGSUNZAN + '.'),
    ('portraits', 'baima', BAIMA + ', a proud young face.'),
    ('portraits', 'xl_soldier', XLSOLDIER + '.'),
    ('portraits', 'yuanshao', YUANSHAO + '.'),
    ('portraits', 'yuanshu', YUANSHU + '.'),
    ('portraits', 'zhaoyun', ZHAOYUN + '.'),
    ('portraits', 'wenchou', WENCHOU + '.'),
    ('portraits', 'quyi', QUYI + '.'),
    ('portraits', 'ys_soldier', HEBEI + '.'),
    ('portraits', 'tianfeng', TIANFENG + '.'),
    ('portraits', 'taishici', TAISHICI + '.'),
    ('portraits', 'kongrong', KONGRONG + '.'),
    ('portraits', 'mizhu', MIZHU + '.'),
    ('portraits', 'taoqian', TAOQIAN + '.'),
    ('portraits', 'xiahoudun', XIAHOUDUN + '.'),
    ('portraits', 'yujin', YUJIN + '.'),
    ('portraits', 'cc_soldier', CCSOLDIER + '.'),
    ('portraits', 'jiling', JILING + '.'),
    ('portraits', 'xunzheng', XUNZHENG + '.'),
    ('portraits', 'hn_soldier', HNSOLDIER + '.'),
    ('portraits', 'gaoshun', GAOSHUN + '.'),
    ('portraits', 'zhangliao', ZHANGLIAO + '.'),
    ('portraits', 'chengong', CHENGONG + '.'),
    ('portraits', 'caobao', CAOBAO + '.'),
    ('portraits', 'dy_soldier', DYSOLDIER + '.'),
    ('portraits', 'bz_soldier', BZSOLDIER + '.'),
    ('portraits', 'chendeng', CHENDENG + '.'),
    ('portraits', 'ganfuren', GANFUREN + '.'),
    ('portraits', 'mifuren', MIFUREN + '.'),
    ('portraits', 'caoxing', CAOXING + '.'),
    ('portraits', 'houcheng', HOUCHENG + '.'),
    ('portraits', 'songxian', SONGXIAN + '.'),
    ('portraits', 'weixu', WEIXU + '.'),
    ('portraits', 'guojia', GUOJIA + '.'),
    ('portraits', 'xiandi', XIANDI + '.'),
    ('portraits', 'dongcheng', DONGCHENG + '.'),
    ('portraits', 'zhuling', ZHULING + '.'),
    ('portraits', 'chezhou', CHEZHOU + '.'),
    ('portraits', 'liudai', LIUDAI + '.'),
    ('portraits', 'wangzhong', WANGZHONG + '.'),
    ('portraits', 'xuhuang', XUHUANG + '.'),
    ('portraits', 'xuchu', XUCHU + '.'),
    ('portraits', 'xunyu', XUNYU + '.'),
    ('portraits', 'yanliang', YANLIANG + '.'),
    ('portraits', 'kongxiu', KONGXIU + '.'),
    ('portraits', 'hanfu', HANFU + '.'),
    ('portraits', 'mengtan', MENGTAN + '.'),
    ('portraits', 'caiyang', CAIYANG + '.'),
    ('portraits', 'zhoucang', ZHOUCANG + '.'),
    ('portraits', 'guanping', GUANPING + '.'),
    ('portraits', 'liupi', LIUPI + '.'),
    ('portraits', 'gongdu', GONGDU + '.'),
    ('portraits', 'zhanghe', ZHANGHE + '.'),
    ('portraits', 'gaolan', GAOLAN + '.'),
    ('portraits', 'sunqian', SUNQIAN + '.'),
    ('portraits', 'liubiao', LIUBIAO + '.'),
    ('portraits', 'zhangwu', ZHANGWU + '.'),
    ('portraits', 'chensun', CHENSUN + '.'),
    ('portraits', 'jz_soldier', JZSOLDIER + '.'),
    ('portraits', 'caimao', CAIMAO + '.'),
    ('portraits', 'yiji', YIJI + '.'),
    ('portraits', 'simahui', SIMAHUI + '.'),
    ('portraits', 'xushu', XUSHU + '.'),
    ('portraits', 'caoren', CAOREN + '.'),
    ('portraits', 'lidian', LIDIAN + '.'),
    ('portraits', 'bianxi', BIANXI + '.'),
    ('portraits', 'puqing', PUQING + '.'),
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
    ('units', 'duyou', DUYOU + ', on foot, waving a rolled bamboo-slip document and pointing in outrage.'),
    ('units', 'zhangchun', ZHANGCHUN + ', riding a big black warhorse and holding a long heavy lance.'),
    ('units', 'qiuliju', QIULIJU + ', riding a stocky shaggy dun steppe pony and holding a short recurved bow.'),
    ('units', 'wuhuan_rider', WUHUAN + ', riding a small shaggy brown steppe pony and drawing a short recurved bow.'),
    ('units', 'zc_soldier', ZCSOLDIER + ', holding a long spear and a rectangular black wooden shield.'),
    ('units', 'huaxiong', HUAXIONG + ', riding a big dark bay warhorse and holding a huge broad-bladed heavy saber.'),
    ('units', 'huzhen', HUZHEN + ', on foot, holding a long iron halberd.'),
    ('units', 'lubu', LUBU + ', riding Red Hare, a magnificent fiery red warhorse, and holding a long halberd with a '
                             'crescent-moon side blade.'),
    ('units', 'gongsunzan', GONGSUNZAN + ', riding a white warhorse and holding a long double-ended iron spear.'),
    ('units', 'baima', BAIMA + ', riding a white horse and drawing a short recurved bow.'),
    ('units', 'xl_soldier', XLSOLDIER + ', holding a long spear and a round leather shield.'),
    ('units', 'xl_archer', XLSOLDIER + ', holding a heavy wooden crossbow.'),
    ('units', 'paper_soldier', 'A spooky but cute magic soldier cut and folded from yellow paper and straw, a flat '
                               'paper body with red ink talisman markings, a blank paper face with two painted dot '
                               'eyes, holding a paper sword, its paper edges fluttering.'),
    ('units', 'zhaoyun', ZHAOYUN + ', riding a white warhorse and holding a long silver spear with a red tassel.'),
    ('units', 'wenchou', WENCHOU + ', riding a big black warhorse and holding a long heavy spear.'),
    ('units', 'quyi', QUYI + ', on foot, holding a straight sword and a huge rectangular wooden shield.'),
    ('units', 'yuanshao', YUANSHAO + ', on foot, holding a jeweled long sword.'),
    ('units', 'ys_soldier', HEBEI + ', holding a long spear and a round deep indigo shield.'),
    ('units', 'ys_rider', HEBEI + ', riding a brown warhorse and holding a long lance.'),
    ('units', 'ys_archer', HEBEI + ', drawing a longbow.'),
    ('units', 'xiandeng', HEBEI + ', a vanguard crossbowman crouching behind a huge tall rectangular wooden pavise '
                                  'shield studded with stuck arrows, aiming a heavy crossbow over its top.'),
    ('units', 'taishici', TAISHICI + ', riding a chestnut warhorse and drawing a big longbow.'),
    ('units', 'kongrong', KONGRONG + ', on foot, holding a straight sword.'),
    ('units', 'xiahoudun', XIAHOUDUN + ', riding a black warhorse and holding a long spear.'),
    ('units', 'yujin', YUJIN + ', on foot, holding a broad sword and a black round shield.'),
    ('units', 'cc_soldier', CCSOLDIER + ', holding a long spear and a black round shield.'),
    ('units', 'cc_rider', CCSOLDIER + ', riding a dark brown warhorse and holding a long lance.'),
    ('units', 'cc_archer', CCSOLDIER + ', drawing a longbow.'),
    ('units', 'jiling', JILING + ', riding a big dark bay warhorse and holding a long three-pointed double-edged glaive.'),
    ('units', 'xunzheng', XUNZHENG + ', riding a brown warhorse and holding a long spear.'),
    ('units', 'hn_soldier', HNSOLDIER + ', holding a long spear and a round plum-purple shield.'),
    ('units', 'hn_halberd', HNSOLDIER + ', bracing a very long halberd low and forward like a wall against cavalry.'),
    ('units', 'hn_archer', HNSOLDIER + ', drawing a longbow.'),
    ('units', 'hn_rider', HNSOLDIER + ', riding a brown warhorse and holding a long lance.'),
    ('units', 'gaoshun', GAOSHUN + ', on foot, holding a straight broad blade and a big round iron-rimmed shield.'),
    ('units', 'xianzhen', BZSOLDIER + ', an elite Trap-Breaking Camp foot soldier with a full iron face guard, holding a '
                                      'straight broad blade and a big round iron-rimmed shield.'),
    ('units', 'zhangliao', ZHANGLIAO + ', riding a grey warhorse and holding a long hooked halberd.'),
    ('units', 'caobao', CAOBAO + ', on foot, holding a heavy saber.'),
    ('units', 'dy_soldier', DYSOLDIER + ', holding a long spear and a round dark grey shield.'),
    ('units', 'dy_archer', DYSOLDIER + ', aiming a heavy wooden crossbow.'),
    ('units', 'bz_rider', BZSOLDIER + ', a wolf rider on a shaggy grey northern horse holding a long lance.'),
    ('units', 'chendeng', CHENDENG + ', on foot, drawing a longbow.'),
    ('units', 'ganfuren', GANFUREN + ', standing with her hands folded in her sleeves.'),
    ('units', 'mifuren', MIFUREN + ', standing and holding a small lantern.'),
    ('units', 'caoxing', CAOXING + ', on foot, drawing a long dark recurve bow.'),
    ('units', 'bz_archer', BZSOLDIER + ', drawing a long recurve bow.'),
    ('units', 'houcheng', HOUCHENG + ', riding a brown warhorse and holding a long spear.'),
    ('units', 'songxian', SONGXIAN + ', on foot, holding a broad saber and a round dark iron shield.'),
    ('units', 'weixu', WEIXU + ', on foot, holding a thin straight saber.'),
    ('units', 'yuanshu', YUANSHU + ', on foot, holding a jeweled ceremonial sword and wearing a tall golden crown.'),
    ('units', 'hn_hungry', HNHUNGRY + ', leaning wearily on a broken spear.'),
    ('units', 'zhuling', ZHULING + ', riding a black warhorse and holding a long lance.'),
    ('units', 'chezhou', CHEZHOU + ', riding a dark brown warhorse and holding a long spear with a red tassel.'),
    ('units', 'liudai', LIUDAI + ', riding a brown warhorse and holding a straight sword.'),
    ('units', 'xuhuang', XUHUANG + ', riding a black warhorse and holding a huge long-handled battle axe.'),
    ('units', 'xuchu', XUCHU + ', on foot, holding a huge heavy broad saber.'),
    ('units', 'yanliang', YANLIANG + ', riding a big dappled grey warhorse and holding a long heavy-bladed glaive.'),
    ('units', 'kongxiu', KONGXIU + ', riding a brown warhorse and holding a long spear.'),
    ('units', 'hanfu', HANFU + ', on foot, drawing a dark recurve bow with an arrow nocked.'),
    ('units', 'mengtan', MENGTAN + ', riding a chestnut warhorse and holding a pair of curved sabers.'),
    ('units', 'bianxi', BIANXI + ', on foot, swinging a spiked iron meteor hammer on a long chain.'),
    ('units', 'caiyang', CAIYANG + ', riding a black warhorse and holding a heavy broad-bladed glaive.'),
    ('units', 'cy_banner', 'A young nervous Cao Cao foot soldier flag-bearer in light black leather armor and a small round '
                           'helmet, holding a tall pole with a big plain dark blue war banner.'),
    ('units', 'zhoucang', ZHOUCANG + ', on foot, carrying a heavy broad saber over his shoulder.'),
    ('units', 'guanping', GUANPING + ', riding a bay warhorse and holding a long spear.'),
    ('units', 'liupi', LIUPI + ', on foot, holding a long-handled saber.'),
    ('units', 'gongdu', GONGDU + ', on foot, holding a broad saber.'),
    ('units', 'zhanghe', ZHANGHE + ', riding a grey warhorse and holding a long spear.'),
    ('units', 'gaolan', GAOLAN + ', riding a dark brown warhorse and holding a long heavy spear.'),
    ('units', 'zhangwu', ZHANGWU + ', riding a magnificent dark horse with a white star on its forehead and holding a long '
                         'spear.'),
    ('units', 'chensun', CHENSUN + ', riding a brown warhorse and holding a heavy glaive.'),
    ('units', 'jz_soldier', JZSOLDIER + ', holding a long spear and a purple round shield.'),
    ('units', 'jz_rider', JZSOLDIER + ', riding a dark bay warhorse and holding a long lance.'),
    ('units', 'jz_archer', JZSOLDIER + ', drawing a longbow.'),
    ('units', 'caimao', CAIMAO + ', riding a black warhorse and holding a long saber.'),
    ('units', 'xushu', XUSHU + ', on foot, holding his straight sword ready, a scroll tucked in his belt.'),
    ('units', 'caoren', CAOREN + ', riding a black warhorse and holding a heavy broad-bladed saber.'),
    ('units', 'lidian', LIDIAN + ', on foot, holding a long halberd.'),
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
    ('decor', 'yurt', 'A round steppe felt tent with off-white felt walls tied with ropes, a low domed felt roof, a small '
                      'red-painted wooden door, and a pole with a black horse-tail banner beside it.'),
    ('decor', 'brokenaltar', 'A toppled broken small square stone Taoist altar, a knocked-over bronze incense burner, '
                             'snapped poles and torn yellow paper talismans scattered on the ground, no smoke.'),
    ('decor', 'roof', 'The grey tiled roof and upper eaves of a small Han-dynasty farmhouse sticking up out of muddy '
                      'blue-brown flood water, gentle ripples around it, a little floating straw, the walls hidden under '
                      'the water.'),
    ('decor', 'dike', 'A short straight section of a raised earthen river dike: packed brown earth with a row of '
                      'wooden stakes and stacked straw sandbags along its top and grass tufts on its slope, wider than '
                      'it is tall.'),
    ('decor', 'wagon', 'A Han-dynasty two-wheeled wooden supply wagon piled high with grain sacks, small wooden chests '
                       'and rolled bolts of colored cloth, a little gold glinting from an open chest, its shafts resting on '
                       'the ground, no horse, wider than it is tall.'),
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
    ('scenes', 'anxi', 'A small Han-dynasty county post station on a town street at dusk: a walled courtyard with grey '
                       'tiled roofs, a heavy wooden front gate shut tight, a wooden hitching post out front, weeping '
                       'willow trees along the dirt street, paper lanterns just lit, a tense quiet mood, no people.'),
    ('scenes', 'yuyang', 'A wide northern frontier plain in late autumn under a big pale sky: a river with a wooden '
                         'bridge and reed beds, many round off-white felt tents of a steppe camp with horse-tail banners '
                         'across the river, herds of horses, distant brown mountains, Han red-banner troops gathering on '
                         'the near bank, golden grass, no close-up people.'),
    ('scenes', 'coalition', 'A great allied army camp of many lords in ancient China at dusk: rows of white command tents, '
                            'dozens of colorful war banners in different colors, a large central command tent with an '
                            'open front and a raised wooden platform, torches being lit, a single bronze wine cup '
                            'steaming on a low lacquered table in the foreground, no close-up people.'),
    ('scenes', 'sishui', 'A narrow mountain pass in ancient China at dawn: a stone fortress wall and gate tower between '
                         'steep cliffs flying black banners, a river with a wooden bridge in front of it, on the near bank '
                         'the smoking ruins of a burnt army camp with charred wooden posts, mist and ash in the air, no '
                         'close-up people.'),
    ('scenes', 'hulao', 'A towering fortress pass between high mountains in ancient China under a dramatic stormy sky: '
                        'massive grey walls and a great gate tower flying black banners, a wide dusty battlefield in '
                        'front of it, a lone tiny rider on a red horse facing a sea of many-colored coalition banners in '
                        'the distance, no close-up people.'),
    ('scenes', 'luoyang', 'The ancient Han capital Luoyang burning at night: grand palace halls with tall sweeping roofs '
                          'engulfed in towering flames and black smoke, embers drifting in a red sky, a wide stone avenue, '
                          'long lines of tiny fleeing common people far in the distance heading west, no close-up people.'),
    ('scenes', 'quyang', 'A rocky valley in ancient China under a sky of swirling black clouds and purple lightning: a '
                         'Taoist altar with yellow banners on a hilltop, dark wind blowing sand and paper talismans '
                         'through the air, an eerie mood, a small imperial camp with red banners in the foreground, '
                         'no close-up people.'),
    ('scenes', 'panhe', 'A wide river plain in northern China in late autumn: a broad slow river with a simple wooden '
                        'bridge, a grassy slope on the north bank with a riderless white horse standing on it and a '
                        'fallen silver helmet in the grass, far rows of army tents with deep indigo banners on the far '
                        'side and white banners on the near side, a lone tiny rider in white on a white horse coming '
                        'out of tall grass on the left, no close-up people.'),
    ('scenes', 'jieqiao', 'A wooden plank bridge over a river on a wide northern plain at dusk in ancient China: on the '
                          'near bank a long line of tall rectangular wooden shields bristling with arrows, half hidden '
                          'in tall golden grass, broken white banners and spent arrows on the ground, on the far bank a '
                          'large command camp with deep indigo banners and a low earthen wall, drifting smoke, no '
                          'close-up people.'),
    ('scenes', 'beihai', 'A walled coastal city in ancient China under siege at dusk: grey stone city walls with a big '
                         'battered wooden gate, the sea glimmering beyond the walls on the right, Yellow Turban siege camps '
                         'with yellow banners and drifting smoke in the foreground, heavy battering logs piled before the '
                         'gate, a few tiny defenders with red banners on the walls, no close-up people.'),
    ('scenes', 'xuzhou', 'A wide plain before a walled city in ancient China on a grey overcast day: a broad river with a '
                         'wooden bridge, the city of Tancheng with three gates in the distance, on the near bank an endless '
                         'sea of army tents with white mourning banners, long lines of tiny fleeing common people crossing '
                         'the bridge toward the city, no close-up people.'),
    ('scenes', 'xuyi', 'A broad slow river plain in ancient China on a hazy morning: the wide Huai River crossing the '
                       'middle with reeds and muddy shallows, a long wooden pontoon bridge of boats lashed together, on '
                       'the far bank a huge army camp with plum-purple banners and rows of tents, on the near bank a '
                       'smaller camp with green banners and an old willow tree leaning over the water, no close-up '
                       'people.'),
    ('scenes', 'xiapi', 'A walled Han-dynasty city at night seen from inside the walls: a broad stone main street '
                        'lined with tiled-roof houses and red lanterns leading to a tall north gatehouse with its big '
                        'wooden gate standing open, fires and orange glow beyond the gate, sparks and smoke drifting '
                        'across a dark blue starry sky, a grand residence with a walled courtyard on the right, no '
                        'close-up people.'),
    ('scenes', 'pengcheng', 'A broad autumn plain outside a walled city in ancient China: a dusty road running north '
                            'toward an army camp with dark grey banners trimmed in crimson, dark woods on the left with '
                            'a faint glint among the trees, a tall earthen terrace with a small pavilion on a hill on '
                            'the right, dust clouds of cavalry in the distance, no close-up people.'),
    ('scenes', 'flood', 'A small walled Han-dynasty city half drowned in a muddy flood under a stormy grey sky: brown '
                        'water pouring through a broken river dike in the upper left and swirling between the streets, '
                        'tiled roofs sticking out of the water, a tall gate tower, an army camp with black banners on '
                        'dry high ground in the foreground, no close-up people.'),
    ('scenes', 'baimen', 'The White Gate Tower of a Han-dynasty city: a tall pale stone gate tower with a dark tiled roof '
                         'on top of the city wall under a cold clear winter sky, black banners along the battlements, a '
                         'wide stone stair climbing up to the tower, a lone war drum on the tower platform, no close-up '
                         'people.'),
    ('scenes', 'xudu', 'The grand throne hall of the Han imperial palace at Xu: red lacquered pillars, a raised dais with '
                       'an empty golden dragon throne under a yellow canopy, rows of officials\' kneeling mats on a '
                       'polished dark floor, bronze incense burners with thin smoke, tall doors open to a pale morning '
                       'courtyard, no close-up people.'),
    ('scenes', 'xutian', 'A royal hunt in the grassy fields outside Xu in late autumn: rolling golden grassland with '
                         'scattered trees, a large deer leaping through tall grass, distant mounted hunters with yellow '
                         'imperial banners and Cao Cao\'s dark blue banners, hills in a hazy blue distance, no close-up '
                         'people.'),
    ('scenes', 'garden', 'A small open pavilion in the back garden of a Han-dynasty mansion: a low table with a plate '
                         'of small green plums and a bronze wine warmer, a plum tree heavy with green fruit, a vegetable '
                         'patch by a white wall, huge dark rolling storm clouds shaped like a dragon filling the sky with '
                         'a flash of lightning, no close-up people.'),
    ('scenes', 'jieji', 'A dusty road climbing north toward a narrow mountain pass in early summer: a long ragged army '
                        'column with faded plum-purple banners and a gaudy yellow imperial canopy carriage in the '
                        'middle, a big reedy marsh with flying swans on the right, a small village by the marsh, a '
                        'blocking force with green banners on the hills ahead, no close-up people.'),
    ('scenes', 'nightgate', 'The great gate of the walled city of Xiapi at night: a tall dark gate tower on a stone '
                            'wall lit by torches, the heavy wooden gate shut, black banners of Cao Cao fluttering on '
                            'the battlements, a road leading to the gate with a column of soldiers carrying torches '
                            'and black banners, a small arched stone bridge over a moat in the lower right, a deep blue '
                            'night sky with a thin moon, no close-up people.'),
    ('scenes', 'nightcamp', 'A military camp of Cao Cao\'s army at night in winter: rows of dark tents with black '
                            'banners, a wide road leading up to the camp gate between dark woods on both sides, a strong '
                            'north wind bending the trees and banners, flames and sparks rising from the back of the '
                            'camp, a starry deep blue sky, no close-up people.'),
    ('scenes', 'brokenflag', 'A huge army camp on a windy plain at dusk: rows of tents with black banners, a tall '
                             'flagpole snapped in half by a violent gust with a great dark blue commander\'s banner '
                             'falling, dust swirling, dark clouds racing across an orange sky, no close-up people.'),
    ('scenes', 'tushan', 'A low earthen hill on a plain at dawn: a lone bare hilltop with a few small green banners and '
                         'the embers of a campfire, the hill ringed at a distance by black banners and tents of a huge '
                         'army, a distant walled city on the horizon with thin smoke rising, a pale golden dawn sky, no '
                         'close-up people.'),
    ('scenes', 'candle', 'Outside the closed paper-latticed door of a quiet Han-dynasty house at night: a single tall '
                         'candle burning on a wooden stand and casting warm golden light, a bamboo-slip book lying open '
                         'on a small low table, a green war robe hung on a peg, a long-handled crescent blade leaning '
                         'against a red pillar, a deep blue starry night sky over the courtyard, no people.'),
    ('scenes', 'baimajin', 'The White Horse ferry on the wide muddy Yellow River in spring: a small besieged walled town '
                           'on the south bank, a vast army camp with crimson and gold Hebei banners spread across the '
                           'plain in a long wall of shields, on a low hill behind it a great red ceremonial parasol over '
                           'the commander\'s post, dust rising, no close-up people.'),
    ('scenes', 'yanjin', 'A ferry crossing on the broad yellow river at Yanjin under a hazy sky: a dirt road from the '
                         'riverbank winding across a plain toward a low grassy slope in the foreground, abandoned wooden '
                         'supply wagons piled with sacks and chests standing along the road, unsaddled horses grazing '
                         'on the slope, crimson banners on the far bank, no close-up people.'),
    ('scenes', 'baling', 'Baling Bridge: an old arched stone bridge over a quiet clear river lined with weeping willows '
                         'in early autumn, a single red brocade robe fluttering on the bridge railing in the wind, a road '
                         'beyond the bridge leading north into misty blue hills, golden afternoon light, no people.'),
    ('scenes', 'wuguan', 'A narrow mountain pass in northern China: a fortified Han-dynasty pass gate with a dark tiled '
                         'gate tower set between steep rocky cliffs, the heavy wooden gate shut, black banners on the '
                         'walls, a dusty road winding up to it, and further pass gates along the road in the far '
                         'distance, dramatic clouds, no close-up people.'),
    ('scenes', 'wolong', 'Wolong Mountain: a rugged wooded mountain with a rough bandit stockade of logs and tattered '
                         'dark brown banners on its slope, a narrow mountain path winding up through pines, a misty '
                         'afternoon sky, no close-up people.'),
    ('scenes', 'gucheng', 'A small old walled county town among green hills: weathered grey brick walls, a closed wooden '
                          'gate under a tiled gate tower with a big red war drum on the wall beside it, a dusty road '
                          'leading to the gate, autumn trees, a cloud of dust rising on the far horizon, no close-up '
                          'people.'),
    ('scenes', 'rangshan', 'The hills of Rangshan: two army camps facing each other across a wide green valley between '
                           'low wooded hills, green banners on the near side and black banners on the far side, supply '
                           'wagons by the near camp, morning mist, no close-up people.'),
    ('scenes', 'nightflight', 'A narrow mountain valley road at night under a full moon: torches of an army burning on '
                              'the ridges on both sides, a dark winding road leading south between steep slopes, broken '
                              'green banners lying on the ground, cold blue moonlight, no close-up people.'),
    ('scenes', 'jingzhou', 'The great walled city of Xiangyang in Jingzhou beside the broad blue Han river: high grey '
                           'walls, a grand gate tower with purple banners, boats on the river, green hills and fields, '
                           'warm golden afternoon light, no close-up people.'),
    ('scenes', 'jiangxia', 'The marshy river country of Jiangxia: a wide river with reeds and a wooden bridge, a rebel '
                           'stockade with purple banners on the far bank, thatched villages on the near bank with smoke '
                           'rising from one of them, a grey cloudy sky, no close-up people.'),
    ('scenes', 'xiangyang', 'Inside the hall of a grand Han-dynasty government compound during a banquet: long low '
                            'tables with food and wine cups, purple silk hangings, red pillars and lanterns, the dark '
                            'shapes of armed guards half hidden behind folding screens, a tense quiet mood, no close-up '
                            'people.'),
    ('scenes', 'tanxi', 'The Tan Stream near Xiangyang at sunset: a wide rushing muddy stream at the foot of steep '
                        'banks, a small distant lone horseman on a dark horse leaping high over the water toward the far '
                        'bank with spray flying, tiny soldiers with torches on the near bank, a dramatic orange sky.'),
    ('scenes', 'shuijing', 'The quiet country home of the hermit Water Mirror: a bamboo grove and old pines around a '
                           'simple thatched hall, a small stream with a wooden footbridge, a white crane in the garden, '
                           'soft moonlight and a warm lamp glowing in the window, no close-up people.'),
    ('scenes', 'xinye', 'The small county town of Xinye on a green plain: low earthen walls, a modest gate tower with '
                        'green banners, a busy little market street inside, farmland and a river beyond, clear morning '
                        'light, no close-up people.'),
    ('scenes', 'bamen', 'A vast eight-sided battle formation of Cao Cao\'s army on a wide plain seen from a hilltop: rows '
                        'of shields and spears with eight gaps like gates, black and dark blue banners, a big command '
                        'flag in the centre, dust and morning haze, no close-up people.'),
    ('scenes', 'farewell', 'A long country road lined with tall trees on a misty autumn morning: a lone rider growing '
                           'small in the distance, a few mounted figures waiting far behind on a low rise, falling '
                           'yellow leaves, a quiet sad mood, no close-up people.'),
]

# Backdrops for the battle scene, one for each kind of ground a blow can land on.
BATTLE = [
    ('battle', 'plain', 'An open grassy plain in northern China under a wide bright sky with soft clouds, a dirt road '
                        'and trampled grass in the foreground, low rolling hills on the far horizon.'),
    ('battle', 'forest', 'A clearing in an old pine and oak forest, tall dark trunks framing both edges, dappled light '
                         'falling on a mossy leaf-covered forest floor in the foreground.'),
    ('battle', 'mountain', 'A rocky mountain ridge high above misty valleys, jagged grey peaks and a few windswept pines '
                           'behind, a flat stony ledge of packed earth in the foreground.'),
    ('battle', 'river', 'The bank of a wide slow river, reeds and willows at the edges, the far shore low and hazy, a '
                        'flat strip of wet sand and pebbles in the foreground.'),
    ('battle', 'village', 'The edge of a small Han-dynasty farming village, thatched mud-brick houses and a wooden fence '
                          'behind, a packed-earth village square in the foreground.'),
    ('battle', 'castle', 'Before the tall grey stone wall and dark tiled gate tower of a Han-dynasty fortress, banners '
                         'on the battlements, a flat paved stone approach in the foreground.'),
    ('battle', 'camp', 'Inside an ancient army camp, rows of canvas tents, a wooden palisade and banner poles behind, a '
                       'flat trodden dirt parade ground in the foreground.'),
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


# The strategist's strategies in the battle scene: the Skybook itself, and what
# each strategy calls up (screens/BattleScene.jsx, SpellEffects).
VFX = [
    ('vfx', 'skybook', 'The wordless Skybook, an ancient Chinese thread-bound book floating wide open, its blank parchment '
                       'pages blazing with warm golden light, a few loose pages fluttering up out of it, streams of '
                       'golden light and tiny sparkles rising from the open pages, deep blue cloth cover with gold '
                       'corner fittings, seen from the front and a little above.'),
    ('vfx', 'phoenix', 'A majestic phoenix made entirely of roaring fire and glowing embers, wings swept wide, long '
                       'flowing tail feathers of flame, flying to the left seen from the side, its head and beak at the '
                       'left, bright orange, crimson and golden-yellow flames.'),
    ('vfx', 'dragon', 'A long serpentine Chinese dragon made entirely of crackling blue-white lightning and electric light, '
                      'its body coiling from the top of the picture down to its horned head at the bottom, jaws open as '
                      'it dives straight down, glowing cyan, violet and white.'),
    ('vfx', 'circle', 'A flat glowing golden Taoist magic circle seen straight on from the front, concentric rings of '
                      'luminous golden light lines with the eight bagua trigram symbols around a yin-yang in the centre, '
                      'ornamental and perfectly symmetrical.'),
]

STYLE = {'portraits': PORTRAIT_STYLE, 'units': SPRITE_STYLE, 'decor': DECOR_STYLE, 'scenes': SCENE_STYLE, 'battle': BATTLE_STYLE,
         'vfx': VFX_STYLE}
WIDE = {'scenes', 'battle'}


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
    if folder in WIDE:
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


SIZES = {'portraits': 512, 'units': 256, 'decor': 256, 'vfx': 768}


def pack(entry):
    folder, name = entry[0], entry[1]
    raw = CACHE / f'{folder}-{name}.png'
    target = PUBLIC / folder
    target.mkdir(parents=True, exist_ok=True)
    out = target / f'{name}.webp'
    if folder in WIDE:
        Image.open(raw).convert('RGB').resize((1280, 853), Image.Resampling.LANCZOS).save(out, 'WEBP', quality=80, method=6)
        return out
    # Centre the figure in a square, standing on the bottom edge, so every
    # unit and portrait shares the same footprint. Effects float in the middle.
    figure = trimmed(raw)
    side = int(max(figure.size) * 1.04)
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    top = (side - figure.height) // 2 if folder == 'vfx' else side - figure.height
    canvas.paste(figure, ((side - figure.width) // 2, top))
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
    entries = PORTRAITS + SPRITES + DECOR + SCENES + BATTLE + VFX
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
