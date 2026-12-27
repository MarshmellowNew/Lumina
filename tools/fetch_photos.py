#!/usr/bin/env python3
"""Скачивает свободные фото с Wikimedia Commons в photos/ и пишет js/photos.js.

    pip install Pillow
    python3 tools/fetch_photos.py                   # 8 тем x 200 = 1600 картинок

Повторный запуск докачивает только недостающее.
"""
import argparse, hashlib, html, io, json, os, re, subprocess, sys, time, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageOps

API = os.environ.get('COMMONS_API', 'https://commons.wikimedia.org/w/api.php')
UA = 'LuminaJigsaw/1.0 (https://github.com/%s; photo gallery builder)' % os.environ.get('GITHUB_REPOSITORY', 'lumina-jigsaw')
ROOT = Path(__file__).resolve().parent.parent
PAUSE = float(os.environ.get('PAUSE', '1.0'))   # пауза между запросами, чтобы не нагружать сервер

def subjects(text):
    return [tuple(x.strip().split('=', 1)) for x in text.split(';') if x.strip()]

CATEGORIES = [
    ('flowers', 'Цветы', subjects('Роза=rose flower; Тюльпаны=tulips; Подсолнух=sunflower; Пионы=peony; Орхидея=orchid flower; Лаванда=lavender field; Сакура=cherry blossom; Лотос=lotus flower; Ромашки=daisy flowers; Маки=poppy field; Ирис=iris flower; Лилия=lilium flower; Гортензия=hydrangea; Георгин=dahlia; Магнолия=magnolia flower; Нарцисс=narcissus flower; Крокусы=crocus; Гербера=gerbera; Сирень=lilac blossom; Васильки=cornflower; Анемона=anemone flower; Колокольчики=campanula; Фиалки=viola flowers; Хризантема=chrysanthemum; Гиацинт=hyacinth flower')),
    ('newyear', 'Новый год', subjects('Ёлка=christmas tree decorated; Ёлочный шар=christmas bauble; Гирлянды=christmas lights; Ярмарка=christmas market; Фейерверк=new year fireworks; Пряники=gingerbread christmas; Снеговик=snowman; Венок=christmas wreath; Свечи=christmas candles; Вертеп огней=christmas illumination street; Подарки=christmas presents; Пуансеттия=poinsettia; Щелкунчик=nutcracker figure; Зимний лес=snowy forest winter; Олени в снегу=reindeer snow; Печенье=christmas cookies; Окно зимой=christmas window decoration; Санки=sled snow; Игрушки=christmas ornaments; Пирамида=christmas pyramid')),
    ('animals', 'Животные', subjects('Тигр=tiger; Лев=lion; Панда=giant panda; Слон=elephant; Жираф=giraffe; Лиса=red fox; Волк=wolf; Медведь=brown bear; Коала=koala; Кот=domestic cat portrait; Собака=dog portrait; Лошадь=horse running; Сова=owl; Попугай=macaw parrot; Пингвины=penguins; Дельфин=dolphin jumping; Зебра=zebra; Белка=squirrel; Олень=red deer stag; Бабочка=butterfly macro; Черепаха=sea turtle; Ёж=hedgehog; Фламинго=flamingo; Выдра=otter; Рысь=lynx')),
    ('castles', 'Замки', subjects('Нойшванштайн=Neuschwanstein castle; Эльц=Burg Eltz; Шамбор=Chateau de Chambord; Шенонсо=Chateau de Chenonceau; Бран=Bran castle; Пена=Pena Palace Sintra; Эдинбургский замок=Edinburgh Castle; Эйлен-Донан=Eilean Donan castle; Химедзи=Himeji castle; Мирский замок=Mir Castle Belarus; Несвиж=Nesvizh castle; Тракайский замок=Trakai castle; Карлштейн=Karlstejn castle; Гогенцоллерн=Hohenzollern castle; Алькасар=Alcazar de Segovia; Бодиам=Bodiam castle; Замок Корвинов=Corvin castle; Мальборк=Malbork castle; Шильон=Chillon castle; Лихтенштейн=Lichtenstein castle Germany; Ласточкино гнездо=Swallow Nest Crimea; Выборгский замок=Vyborg castle; Виндзор=Windsor castle; Конви=Conwy castle; Мацумото=Matsumoto castle')),
    ('cars', 'Машины', subjects('Фольксваген Жук=Volkswagen Beetle classic; Мустанг=Ford Mustang 1967; Феррари=Ferrari sports car; Ламборгини=Lamborghini; Порше 911=Porsche 911; Ягуар E-Type=Jaguar E-Type; Мини=Mini Cooper classic; Роллс-Ройс=Rolls-Royce vintage; Кадиллак=Cadillac 1959; Шевроле Бел Эйр=Chevrolet Bel Air; Волга=GAZ-21 Volga; Москвич=Moskvitch car; Жигули=VAZ-2101; Бугатти=Bugatti; Астон Мартин=Aston Martin DB5; Мерседес 300SL=Mercedes-Benz 300 SL; Фиат 500=Fiat 500 classic; Ситроен 2CV=Citroen 2CV; Джип=Jeep off-road; Формула=vintage racing car; Пожарная машина=vintage fire truck; Пикап=classic pickup truck; Кабриолет=classic convertible car; БМВ=BMW classic car; Тесла=Tesla car')),
    ('countries', 'Страны', subjects('Япония=Japan Kyoto street; Италия=Italy Cinque Terre; Франция=France Provence village; Греция=Greece Santorini; Испания=Spain Andalusia village; Норвегия=Norway fjord village; Нидерланды=Netherlands windmills; Швейцария=Switzerland village Alps; Китай=China Guilin; Индия=India Jaipur; Египет=Egypt Nile; Марокко=Morocco Chefchaouen; Турция=Turkey Cappadocia balloons; Перу=Peru Andes; Мексика=Mexico Guanajuato; Исландия=Iceland landscape; Таиланд=Thailand temple; Вьетнам=Vietnam rice terraces; Португалия=Portugal Porto; Россия=Russia Suzdal; Австрия=Austria Hallstatt; Шотландия=Scotland highlands; Куба=Cuba Havana street; Кения=Kenya savanna; Новая Зеландия=New Zealand landscape')),
    ('landscapes', 'Пейзажи', subjects('Горное озеро=mountain lake; Водопад=waterfall; Закат на море=sunset sea; Осенний лес=autumn forest; Пустыня=desert dunes; Северное сияние=aurora borealis; Вулкан=volcano landscape; Каньон=canyon; Ледник=glacier; Луг в тумане=meadow fog morning; Лавандовые холмы=lavender landscape; Тропический пляж=tropical beach; Бамбуковый лес=bamboo forest; Река в горах=mountain river; Зимние горы=snowy mountains; Рассовые террасы=rice terraces; Скалы у моря=sea cliffs; Звёздное небо=milky way landscape; Пещера=cave interior; Радуга=rainbow landscape; Поле подсолнухов=sunflower field; Фьорд=fjord; Берёзовая роща=birch forest; Маяк=lighthouse coast; Холмы Тосканы=Tuscany hills')),
    ('sights', 'Достопримечательности', subjects('Эйфелева башня=Eiffel Tower; Колизей=Colosseum Rome; Тадж-Махал=Taj Mahal; Великая стена=Great Wall of China; Мачу-Пикчу=Machu Picchu; Петра=Petra Treasury; Пирамиды Гизы=Giza pyramids; Биг-Бен=Big Ben; Статуя Свободы=Statue of Liberty; Собор Василия Блаженного=Saint Basil Cathedral; Саграда Фамилия=Sagrada Familia; Сиднейская опера=Sydney Opera House; Золотые Ворота=Golden Gate Bridge; Ангкор-Ват=Angkor Wat; Стоунхендж=Stonehenge; Акрополь=Acropolis Athens; Бранденбургские ворота=Brandenburg Gate; Пизанская башня=Leaning Tower of Pisa; Венеция=Venice Grand Canal; Мон-Сен-Мишель=Mont Saint-Michel; Петергоф=Peterhof fountains; Бурдж-Халифа=Burj Khalifa; Тауэрский мост=Tower Bridge; Чичен-Ица=Chichen Itza; Христос-Искупитель=Christ the Redeemer Rio')),
]
SHAPES = {'wide': 0.55, 'tall': 0.3, 'square': 0.15}   # желаемая доля форматов

def get(url, tries=4):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                data = r.read()
            time.sleep(PAUSE)
            return data
        except Exception as e:                      # 429 и обрывы: подождать и повторить
            if n == tries - 1:
                raise
            time.sleep(5 * (n + 1) ** 2)

def shape(w, h):
    return 'wide' if w / h > 1.15 else 'tall' if w / h < 0.87 else 'square'

def plain(value):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', value or ''))).strip()[:80]

def search(query):
    """Кандидаты по запросу: сначала из отборных снимков, затем из всех."""
    seen = set()
    for extra in (' incategory:"Quality images"', ''):
        params = {'action': 'query', 'format': 'json', 'generator': 'search', 'gsrnamespace': 6, 'gsrlimit': 30,
                  'gsrsearch': 'filetype:bitmap ' + query + extra, 'prop': 'imageinfo',
                  'iiprop': 'url|size|mime|extmetadata', 'iiurlwidth': 1920}
        data = json.loads(get(API + '?' + urllib.parse.urlencode(params)))
        pages = sorted(data.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 0))
        for p in pages:
            i = (p.get('imageinfo') or [{}])[0]
            meta = i.get('extmetadata', {})
            licence = plain(meta.get('LicenseShortName', {}).get('value'))
            w, h = i.get('width', 0), i.get('height', 0)
            free = re.match(r'(?i)(cc0|public domain|cc by(-sa)? )', licence + ' ')
            if (p['title'] in seen or not free or i.get('mime') not in ('image/jpeg', 'image/png')
                    or min(w, h) < 900 or not 0.5 <= w / h <= 2.0):
                continue
            seen.add(p['title'])
            yield {'title': p['title'], 'url': i.get('thumburl') or i['url'], 'w': w, 'h': h, 'license': licence,
                   'author': plain(meta.get('Artist', {}).get('value')) or 'Wikimedia Commons', 'source': i.get('descriptionurl', '')}

def store(item, folder):
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(get(item['url']))))
    img = img.convert('RGB')
    name = hashlib.sha1(item['title'].encode()).hexdigest()[:12]
    img.thumbnail((1500, 1500), Image.LANCZOS)
    folder.mkdir(parents=True, exist_ok=True)
    img.save(folder / f'{name}.webp', quality=78, method=6)
    img.thumbnail((320, 320), Image.LANCZOS)
    img.save(folder / f'{name}.s.webp', quality=74, method=6)
    return name

def write(items):
    (ROOT / 'photos').mkdir(exist_ok=True)
    (ROOT / 'photos/manifest.json').write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding='utf-8')
    (ROOT / 'js/photos.js').write_text('// Создано tools/fetch_photos.py\nexport const PHOTOS = '
                                       + json.dumps([{k: p[k] for k in ('name', 'cat', 'catName', 'url', 'thumb', 'author', 'license')} for p in items],
                                                    ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    lines = ['# Авторы фотографий (Wikimedia Commons)', '']
    lines += [f"- {p['name']}: {p['author']}, {p['license']}, {p['source']}" for p in items]
    (ROOT / 'photos/CREDITS.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')

LIMIT = int(os.environ.get('LIMIT_MB', 850)) * 1024 * 1024

def weight():
    return sum(f.stat().st_size for f in (ROOT / 'photos').rglob('*.webp'))

def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT).returncode

def publish(count):
    """Коммит и отправка из GitHub Actions; затем просьба пересобрать Pages."""
    git('add', 'photos', 'js/photos.js')
    if git('diff', '--cached', '--quiet') == 0:
        return
    git('commit', '-qm', f'Картинки галереи: {count}')
    for n in range(4):
        # если за это время в репозиторий залили что-то ещё — переносим свой коммит поверх
        if git('pull', '--rebase', '-X', 'theirs', '-q') == 0 and git('push', '-q') == 0:
            break
        time.sleep(10 * (n + 1))
    else:
        sys.exit('Не удалось отправить картинки в репозиторий')
    repo = os.environ.get('GITHUB_REPOSITORY')
    if repo:    # коммит от бота сам не пересобирает Pages
        subprocess.run(['gh', 'api', '-X', 'POST', f'repos/{repo}/pages/builds', '--silent'])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--per', type=int, default=int(os.environ.get('PER', 200)), help='картинок в каждой теме')
    ap.add_argument('--only', help='только эта тема: ' + ', '.join(c[0] for c in CATEGORIES))
    args = ap.parse_args()
    manifest = ROOT / 'photos/manifest.json'
    items = json.loads(manifest.read_text(encoding='utf-8')) if manifest.exists() else []
    items = [p for p in items if (ROOT / p['url']).exists()]
    used = {p['title'] for p in items}
    step, fresh = int(os.environ.get('CHECKPOINT', 0)), 0
    size = weight()
    for cat, cat_name, subs in CATEGORIES:
        if args.only and cat != args.only:
            continue
        have = [p for p in items if p['cat'] == cat]
        count = {k: sum(p['shape'] == k for p in have) for k in SHAPES}
        total, dry, turn, cache = len(have), 0, len(have), {}
        print(f'== {cat_name}: есть {total}, нужно {args.per}', flush=True)
        while total < args.per and dry < len(subs):
            if size > LIMIT:
                break
            label, query = subs[turn % len(subs)]
            turn += 1
            try:
                if query not in cache:
                    cache[query] = list(search(query))
                pool = [c for c in cache[query] if c['title'] not in used]
                # берём формат, которого пока не хватает
                pool.sort(key=lambda c: -(SHAPES[shape(c['w'], c['h'])] * (total + 1) - count[shape(c['w'], c['h'])]))
                if not pool:
                    dry += 1
                    continue
                item = pool[0]
                used.add(item['title'])
                name = store(item, ROOT / 'photos' / cat)
                size += sum((ROOT / 'photos' / cat / f'{name}{e}').stat().st_size for e in ('.webp', '.s.webp'))
            except Exception as e:
                print('  пропуск', label, '-', e, file=sys.stderr, flush=True)
                dry += 1
                continue
            dry = 0
            kind = shape(item['w'], item['h'])
            same = sum(1 for p in items if p['cat'] == cat and p['subject'] == label)
            items.append({'name': f'{label} {same + 1}' if same else label, 'subject': label, 'cat': cat, 'catName': cat_name,
                          'url': f'photos/{cat}/{name}.webp', 'thumb': f'photos/{cat}/{name}.s.webp', 'shape': kind,
                          'title': item['title'], 'author': item['author'], 'license': item['license'], 'source': item['source']})
            count[kind] += 1
            total += 1
            print(f'  {total}/{args.per} {label}', flush=True)
            write(items)
            fresh += 1
            if step and fresh % step == 0:
                publish(len(items))
    write(items)
    print(f'Всего картинок: {len(items)}, объём {weight() / 1048576:.0f} МБ')
    if size > LIMIT:
        print('Достигнут предел объёма: сайт GitHub Pages не может быть больше 1 ГБ')
    if not items:
        sys.exit('Ничего не скачалось')
    if step:
        publish(len(items))

if __name__ == '__main__':
    main()
