// =========================================================
// УМНЫЙ ПОИСК — СМЫСЛОВОЙ ДВИЖОК
// Работает без внешнего ИИ и без интернета: понимает бытовые
// названия, формы слов, частые опечатки и подбирает услуги из прайса.
// =========================================================

(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.FinderEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const DISCLAIMER = 'Точная цена — после осмотра изделия. Зависит от ткани, кроя и сложности.';

    // Служебные слова не должны считаться смыслом запроса.
    const STOP_WORDS = new Set([
        'и', 'или', 'а', 'но', 'с', 'со', 'на', 'в', 'во', 'у', 'к', 'ко', 'о', 'об', 'от', 'до', 'по',
        'из', 'за', 'для', 'без', 'при', 'про', 'под', 'над', 'же', 'ли', 'бы', 'не', 'ни', 'то',
        'это', 'этот', 'эта', 'эти', 'мой', 'моя', 'мое', 'мои', 'мне', 'меня', 'уменя', 'нам', 'нас',
        'я', 'мы', 'вы', 'он', 'она', 'они', 'оно', 'там', 'тут', 'здесь', 'где', 'как', 'что', 'чем',
        'нужно', 'надо', 'нужен', 'нужна', 'нужны', 'можно', 'ли', 'если', 'то', 'уже', 'еще', 'ещё',
        'очень', 'немного', 'слегка', 'пожалуйста', 'подскажите', 'скажите', 'помогите', 'хочу',
        'буду', 'будут', 'есть', 'нет', 'так', 'такой', 'такая', 'такое', 'такие', 'его', 'ее', 'её',
        'их', 'свой', 'своя', 'свое', 'свои', 'это', 'просто', 'теперь', 'тогда', 'вот', 'была', 'был',
        'были', 'быть', 'стало', 'стала', 'стали', 'можно', 'нужно', 'надо', 'делать', 'сделать',
        'сделали', 'сделайте', 'сделаю', 'можете', 'уточните', 'расскажите', 'показать', 'покажите',
        'найти', 'найдите', 'искать', 'поиск', 'поищите', 'сколько', 'стоит', 'стоят', 'цена', 'цены',
        'стоимость', 'прайс', 'услуга', 'услуги', 'работы', 'работа', 'вещь', 'вещи', 'изделие', 'изделия',
        'человек', 'одежда', 'одежды', 'вариант', 'варианты', 'все', 'всё', 'какие', 'какая', 'какой',
        'потому', 'потом', 'сначала', 'срочно', 'сегодня', 'завтра', 'обычно', 'примерно', 'около',
        'нибудь', 'кто', 'нибудь', 'чтото', 'что-то', 'какойто', 'какой-то', 'эдак', 'так', 'очень'
    ]);

    // Глаголы «заменить/поменять» сами по себе не являются услугой.
    // Они нужны только рядом со словами «молния», «подкладка», «кнопки» и т.п.
    const REPLACE_WORDS = ['замен', 'помен', 'смен', 'перемен', 'перемен', 'заменит', 'заменил', 'поменял'];
    const BREAK_WORDS = ['слом', 'полом', 'отвал', 'оторв', 'отлет', 'выпал', 'потеря', 'порвал', 'порван', 'разорв', 'протер', 'протерт', 'истер', 'порез', 'треснул', 'разлез', 'разош', 'распорол', 'лопнул', 'неработ'];
    const RESTORE_WORDS = ['реставрац', 'реставрир', 'восстанов', 'почист', 'чистк', 'кварцев', 'отбив', 'обнов', 'отремонт', 'почин'];

    const THING_PREFIXES = {
        pants: ['брюк', 'брюч', 'штан', 'шаровар', 'чинос'],
        jeans: ['джинс', 'деним'],
        skirt: ['юбк', 'юбок', 'юбоч'],
        dress: ['плать', 'платьи', 'сарафан'],
        shirt: ['рубашк', 'рубах', 'рубашеч', 'сорочк'],
        suit: ['пиджак', 'жакет', 'костюм', 'блейзер'],
        palto: ['пальто', 'пальтец'],
        raincoat: ['плащ', 'тренч'],
        furcoat: ['шуб', 'дубленк', 'полушуб'],
        jacket: ['куртк', 'курточ', 'бомбер', 'олимпийк', 'пуховик', 'ветровк', 'парка', 'парку', 'парки'],
        sweater: ['свитер', 'кофт', 'джемпер', 'пуловер', 'кардиган', 'водолазк', 'толстовк', 'свитшот', 'бадлон'],
        tshirt: ['футболк', 'майк', 'маек'],
        pillow: ['подуш'],
        blanket: ['одеял'],
        curtain: ['штор', 'гардин', 'занавеск', 'тюль', 'тюл', 'портьер'],
        bedding: ['постельн', 'постель', 'пододеяльник', 'наволочк', 'простын', 'простынь', 'пеленк', 'бортик'],
        bag: ['сумк', 'рюкзак', 'чемодан', 'клатч', 'портфел'],
        scarf: ['шарф', 'палантин', 'платок'],
        hat: ['шапк', 'шапоч', 'шляп', 'кепк', 'берет'],
        gloves: ['перчат', 'варежк'],
        shoes: ['обув', 'туфл', 'ботин', 'сапог', 'кроссов', 'тапоч', 'тапок', 'сандал']
    };

    const ACTION_PREFIXES = {
        shorten: ['укорот', 'укорач', 'укороч', 'отрезат', 'отрез', 'подрезат', 'подрез', 'срезат', 'обрезат', 'обрез', 'подшит', 'подшив', 'подшить', 'короче', 'подровнят', 'короч'],
        take_in: ['ушит', 'ушив', 'уменьш', 'обузить', 'обужив', 'обузить', 'сузить', 'сужив', 'заузить', 'заужив', 'ужать', 'ужать', 'подогнат', 'подогнать', 'ужать', 'ужать'],
        let_out: ['расстав', 'расставить', 'расшир', 'расшить', 'расшив', 'распустит', 'распуск', 'увелич', 'раздвин', 'встав', 'надстав', 'удлинит', 'ниже'],
        repair: ['починит', 'починк', 'ремонт', 'отремонт', 'восстанов', 'исправит', 'заделать', 'подлатать', 'подлат', 'латан', 'устранит'],
        zipper: ['молни', 'замок', 'замоч', 'замочк'],
        runner: ['бегунк', 'собачк', 'собачек', 'собачка'],
        buttonhole: ['петл', 'петель', 'петельк', 'петельку'],
        darning: ['штопк', 'штопат', 'штуковк', 'штуковат', 'штопан']
    };

    const DETAIL_PREFIXES = {
        sleeve: ['рукав'],
        hem: ['низ'],
        cuff: ['манжет'],
        slit: ['шлиц'],
        tape: ['тесьм'],
        ribbon: ['лент'],
        pocket: ['карман', 'мешковин'],
        collar: ['воротник', 'воротнич'],
        waist: ['пояс'],
        buttons: ['кнопк', 'пуговиц', 'пуговк'],
        buttonhole: ['петл', 'петель'],
        zipper: ['молни', 'замок', 'замоч'],
        hemline: ['подол']
    };

    // Все слова, которые поиск понимает как команды/существительные.
    // Нужны, чтобы не «исправлять» правильные слова и замечать непонятные.
    const EXTRA_VOCABULARY = [
        'дырка', 'дырку', 'дырочка', 'прореха', 'протерлось', 'протерлись', 'порвалось', 'порвался',
        'разорвалось', 'разошлось', 'разошелся', 'распоролось', 'заплатка', 'заплатку', 'латку',
        'штопка', 'штуковка', 'аппликация', 'подкладка', 'подкладку', 'молния', 'молнию', 'замок',
        'собачка', 'бегунок', 'застежка', 'пуговица', 'кнопка', 'петля', 'кнопками', 'пуговицами',
        'реставрация', 'реставрировать', 'одеяло', 'одеяла', 'подушка', 'подушки', 'шторы', 'штора',
        'шить', 'сшить', 'пошить', 'подшить', 'ушить', 'расставить', 'укоротить', 'удлинить',
        'манжета', 'манжетом', 'тесьма', 'тесьму', 'шлица', 'шлицей', 'лента', 'ленту', 'воротник',
        'воротника', 'воротник', 'рукав', 'рукава', 'рукавов', 'подол', 'пояс', 'пояса', 'резинка',
        'резинку', 'заменить', 'поменять', 'сменить', 'помочь', 'постирать', 'стирать', 'покрасить',
        'покраска', 'отбелить', 'отбеливание', 'вывести', 'выведение', 'приклеить', 'пришить',
        'связать', 'свяжите', 'вязать', 'кофта', 'кофты', 'кофту', 'свитер', 'свитера', 'куртка',
        'куртки', 'куртку', 'платье', 'платья', 'платью', 'юбка', 'юбки', 'юбку', 'брюки', 'брюк',
        'джинсы', 'джинсов', 'рубашка', 'рубашки', 'рубашку', 'пиджак', 'пиджака', 'костюм',
        'пальто', 'пуховик', 'пуховика', 'пуховике', 'ветровка', 'ветровку', 'плащ', 'плаща',
        'кожаный', 'кожаная', 'кожаное', 'кожаные', 'кожаной', 'кожаную', 'кожаного', 'кожей',
        'утепленные', 'утеплённые', 'утепленная', 'утеплённая', 'утеплителем', 'утеплитель',
        'тонким', 'тонкий', 'тонкая', 'толстым', 'толстый', 'флис', 'флисом', 'синтепон', 'синтепоном',
        'ветровка', 'дубленка', 'дублёнка', 'шуба', 'шубу', 'тренч', 'бомбер', 'парка', 'жилетка',
        'носки', 'носок', 'футболка', 'футболку', 'майка', 'майку', 'поло', 'кожа', 'кожи', 'коже', 'кожу',
        'вязаный', 'вязаная', 'вязаное', 'вязаные', 'трикотаж', 'трикотажные', 'трикотажная',
        'постельное', 'постельный', 'наволочка', 'наволочку', 'простыня', 'простынь', 'пододеяльник',
        'пеленка', 'пелёнка', 'бортик', 'комплект', 'комплекта', 'ременно', 'замшевый', 'замшевая',
        'мешковина', 'мешковину', 'мешковины', 'перелицевать', 'перелицовка', 'воротник', 'подборт',
        'распустить', 'распускать', 'жмут', 'жмет', 'жмёт', 'малы', 'мала', 'маловаты', 'маловат',
        'тесные', 'тесно', 'узкие', 'узко', 'широкие', 'широко', 'велики', 'велико', 'большие', 'большой',
        'болтаются', 'похудела', 'похудел', 'села', 'село', 'сели', 'растянулись', 'растянулась',
        'вытянулись', 'вытянулась', 'провис', 'провисает', 'оторвалось', 'оторвался', 'оторвалась',
        'отвалилось', 'отвалился', 'отвалилась', 'сломалось', 'сломался', 'сломалась', 'заедает',
        'плохо', 'застегивается', 'расстегивается', 'работает', 'не', 'порван', 'порвана', 'порвано',
        'истерлась', 'истерся', 'протерлась', 'протерся', 'протерто', 'потертость', 'потертости',
        'перекосилась', 'перекосился', 'перекос', 'распустилась', 'распустился', 'разлезлась', 'разлезся'
    ];

    const UNSUPPORTED_HINTS = {
        scarf: 'шарфы, платки и палантины',
        hat: 'головные уборы',
        gloves: 'перчатки и варежки',
        shoes: 'обувь',
        bag: 'сумки и рюкзаки'
    };

    const THING_LABELS = {
        pants: 'Брюки',
        jeans: 'Джинсы',
        skirt: 'Юбка',
        dress: 'Платье / сарафан',
        shirt: 'Рубашка',
        suit: 'Пиджак / костюм',
        palto: 'Пальто',
        raincoat: 'Плащ / тренч',
        furcoat: 'Шуба / дублёнка',
        jacket: 'Куртка',
        sweater: 'Свитер / кофта',
        tshirt: 'Футболка / майка / поло',
        pillow: 'Подушка',
        blanket: 'Одеяло',
        curtain: 'Шторы',
        bedding: 'Постельное бельё',
        bag: 'Сумка',
        scarf: 'Шарф',
        hat: 'Головной убор',
        gloves: 'Перчатки',
        shoes: 'Обувь'
    };

    function normalizeText(value) {
        return String(value == null ? '' : value)
            .toLowerCase()
            .replace(/ё/g, 'е')
            .replace(/[^a-zа-я0-9]+/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function escapeRegExp(value) {
        return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function startsAny(token, prefixes, exactOnly) {
        if (exactOnly) return prefixes.includes(token);
        return prefixes.some(prefix => token === prefix || token.startsWith(prefix));
    }

    function tokensHave(tokens, prefixes) {
        return tokens.some(token => startsAny(token, prefixes));
    }

    // Лёгкое отсечение русских окончаний. Не претендует на академичность,
    // но хорошо склеивает «подкладка/подкладки/подкладку», «карман/кармана».
    function stemWord(word) {
        let w = String(word || '');
        if (w.length <= 4) return w;
        const endings = [
            'иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ией', 'ою', 'ею',
            'ов', 'ев', 'ей', 'ой', 'ый', 'ий', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ую', 'юю',
            'ах', 'ях', 'ам', 'ям', 'ом', 'ем', 'о', 'е', 'ы', 'и', 'у', 'ю', 'а', 'я', 'ь', 'й'
        ];
        for (const ending of endings) {
            if (w.endsWith(ending) && w.length - ending.length >= 3) {
                w = w.slice(0, -ending.length);
                break;
            }
        }
        return w;
    }

    // Упрощённое расстояние Левенштейна с ранним выходом.
    function editDistance(a, b, limit) {
        if (Math.abs(a.length - b.length) > limit) return limit + 1;
        if (a === b) return 0;
        let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
        for (let i = 1; i <= a.length; i++) {
            const cur = [i];
            let rowMin = i;
            for (let j = 1; j <= b.length; j++) {
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                const val = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
                cur.push(val);
                if (val < rowMin) rowMin = val;
            }
            if (rowMin > limit) return limit + 1;
            prev = cur;
        }
        return prev[b.length];
    }

    function parseSize(value) {
        const text = String(value == null ? '' : value)
            .toLowerCase()
            .replace(/ё/g, 'е')
            .replace(/[х×хxX✕]/g, 'x')
            .replace(/[–—−]/g, '-');
        // 50x70, 50*70, 50/70, 50 на 70, 50 по 70, просто 50 70.
        const match = text.match(/(\d{2,3})\s*(?:x|\*|\/|\s+на\s+|\s+по\s+|\s+)\s*(\d{2,3})/i);
        if (!match) return null;
        const a = Number(match[1]);
        const b = Number(match[2]);
        if (a < 20 || a > 250 || b < 20 || b > 250) return null;
        return { a, b, min: Math.min(a, b), max: Math.max(a, b) };
    }

    function sameSize(left, right) {
        return Boolean(left && right && left.min === right.min && left.max === right.max);
    }

    function formatPrice(price) {
        const raw = String(price == null ? '' : price).trim();
        if (!raw) return '—';
        if (/^(договорная|не делаем)$/i.test(raw)) return raw.toLowerCase() === 'не делаем' ? 'Не делаем' : 'договорная';
        if (raw.includes('₽')) return raw;

        // Мягкие разряды: 5000 → 5 000, 1000–1200 → 1 000–1 200.
        const withGroups = raw.replace(/\d{3,}/g, number => {
            const n = String(Number(number));
            if (!Number.isFinite(Number(n)) || Number(n) < 1000) return number;
            return n.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        });
        // Красиво расставляем пробелы вокруг косых черт в составных ценах.
        const neat = withGroups.replace(/\s*\/\s*/g, ' / ').replace(/\s+/g, ' ').trim();
        return neat + ' ₽';
    }

    function isItemNA(item) {
        const price = String(item && item.price || '');
        const name = String(item && item.name || '');
        return /не\s+делаем/i.test(price) || /не\s+делаем/i.test(name);
    }

    function normalizeItemPrice(item) {
        return String(item && item.price != null ? item.price : '').trim();
    }

    function buildVocabulary(categories) {
        const words = new Set();
        const addText = text => normalizeText(text).split(' ').forEach(w => { if (w.length >= 3) words.add(w); });
        EXTRA_VOCABULARY.forEach(addText);
        for (const [key, prefixes] of Object.entries(THING_PREFIXES)) prefixes.forEach(p => addText(p));
        for (const [key, prefixes] of Object.entries(ACTION_PREFIXES)) prefixes.forEach(p => addText(p));
        for (const [key, prefixes] of Object.entries(DETAIL_PREFIXES)) prefixes.forEach(p => addText(p));
        for (const category of categories || []) {
            addText(category && category.title);
            for (const item of (category && category.items) || []) addText(item && item.name);
        }
        return Array.from(words);
    }

    function createFinder(rawCategories) {
        const categories = Array.isArray(rawCategories) ? rawCategories : [];
        const vocabulary = buildVocabulary(categories);
        const knownStems = new Set(vocabulary.map(stemWord));
        const knownWords = new Set(vocabulary);
        const categoriesNormalized = [];
        const items = [];

        for (let catIndex = 0; catIndex < categories.length; catIndex++) {
            const rawCat = categories[catIndex] || {};
            const catTitle = String(rawCat.title || '').trim();
            const rawItems = Array.isArray(rawCat.items) ? rawCat.items.slice() : [];
            rawItems.sort((a, b) => Number(a && a.id || 0) - Number(b && b.id || 0) || String(a && a.name || '').localeCompare(String(b && b.name || ''), 'ru'));

            const normalizedCat = {
                id: rawCat.id == null ? catIndex : rawCat.id,
                title: catTitle,
                items: []
            };

            rawItems.forEach((rawItem, itemIndex) => {
                const item = {
                    id: rawItem.id == null ? catIndex + '-' + itemIndex : rawItem.id,
                    name: String(rawItem.name == null ? '' : rawItem.name).trim(),
                    price: normalizeItemPrice(rawItem),
                    categoryId: normalizedCat.id,
                    categoryTitle: catTitle
                };
                item.na = isItemNA(item);
                item.size = parseSize(item.name);
                const desc = describeItem(item, catIndex, itemIndex);
                normalizedCat.items.push(desc);
                items.push(desc);
            });

            categoriesNormalized.push(normalizedCat);
        }

        function allKnownToken(token) {
            if (STOP_WORDS.has(token) || /^\d+$/.test(token)) return true;
            if (knownWords.has(token) || knownStems.has(stemWord(token))) return true;
            if (tokensHave([token], REPLACE_WORDS) || tokensHave([token], BREAK_WORDS)) return true;
            const allStemSets = [THING_PREFIXES, ACTION_PREFIXES, DETAIL_PREFIXES];
            for (const set of allStemSets) {
                for (const prefixes of Object.values(set)) {
                    if (tokensHave([token], prefixes)) return true;
                }
            }
            // Служебные и дополнительные слова из словаря.
            const lexPrefixes = ['кожан', 'кожзам', 'кожев', 'трикотаж', 'вязан', 'утепл', 'постельн', 'постель',
                'заплатк', 'латоч', 'латк', 'аппликац', 'зашит', 'зашив', 'зашить', 'зашь', 'заполн', 'наполн',
                'распуст', 'раздвин', 'расшир', 'расшит', 'расшив', 'расстав', 'ушив', 'ушит', 'уменьш', 'увелич',
                'почист', 'стир', 'покрас', 'отбел', 'выведен', 'прикле', 'пришит', 'пришив', 'связат', 'свяж',
                'вяжем', 'вязк', 'бодров', 'брат', 'короче', 'длинн', 'коротк', 'малы', 'мала', 'мало', 'велик',
                'широк', 'узк', 'тесн', 'жмут', 'жмет', 'жму', 'болта', 'велик', 'маловат', 'растянут', 'вытянут',
                'похуд', 'село', 'села', 'сели', 'заказ', 'сшит', 'пошит', 'перелицев', 'изготов', 'ремонт']
            if (tokensHave([token], lexPrefixes)) return true;
            return false;
        }

        function correctToken(token) {
            if (token.length < 4 || /^\d+$/.test(token) || allKnownToken(token)) return token;
            let best = null;
            let bestDistance = Infinity;
            for (const word of vocabulary) {
                if (Math.abs(word.length - token.length) > 2) continue;
                const limit = token.length >= 9 ? 2 : 1;
                // Не заменяем длинное слово коротким и наоборот без нужды.
                const distance = editDistance(token, word, limit);
                if (distance <= limit && distance < bestDistance) {
                    best = word;
                    bestDistance = distance;
                }
            }
            return best || token;
        }

        function analyze(rawQuery) {
            const original = String(rawQuery == null ? '' : rawQuery).trim();
            const normalizedOriginal = normalizeText(original);
            const rawTokens = normalizedOriginal ? normalizedOriginal.split(' ') : [];
            const corrections = [];
            const tokens = rawTokens.map(token => {
                const corrected = correctToken(token);
                if (corrected !== token) corrections.push({ from: token, to: corrected });
                return corrected;
            });
            const text = tokens.join(' ');
            const padded = ' ' + text + ' ';
            const lower = text;

            const things = new Set();
            const materials = new Set();
            const actions = new Set();
            const attrs = new Set();
            const details = new Set();
            const unknownTokens = rawTokens.filter((token, index) => !allKnownToken(token) && !corrections.some(c => c.from === rawTokens[index])).map((token, index) => {
                // Для неизвестного слова показываем словарное написание, если оно было исправлено.
                const rawAt = rawTokens[index];
                const fix = corrections.find(c => c.from === rawAt);
                return fix ? fix.to : rawAt;
            });

            // --- Вещи ---
            for (const [thing, prefixes] of Object.entries(THING_PREFIXES)) {
                if (tokensHave(tokens, prefixes)) things.add(thing);
            }
            if (tokens.includes('поло')) things.add('tshirt');
            if (tokens.includes('топ') || tokens.includes('топа') || tokens.includes('топы')) things.add('tshirt');
            if (tokensHave(tokens, ['кожанк'])) things.add('jacket');
            if (things.has('jacket') && !things.has('palto') && !things.has('raincoat') && !things.has('furcoat')) {
                // «Куртка» без уточнения — общий тип. «Пуховик» и «ветровка» —
                // конкретные типы: для них не показываем цены всех курток подряд.
                const hasWindbreaker = tokensHave(tokens, ['ветровк']);
                const hasDownJacket = tokensHave(tokens, ['пуховик']);
                if (hasWindbreaker) things.add('windbreaker');
                if (hasDownJacket) things.add('down_jacket');
                things.delete('jacket');
                if (!hasWindbreaker && !hasDownJacket) things.add('jacket_any');
            }
            if (things.has('palto') && !things.has('raincoat') && !things.has('furcoat')) things.delete('coat_any');
            if (things.has('raincoat')) things.add('coat_any');
            if (tokensHave(tokens, ['кофт', 'свитер', 'джемпер', 'пуловер', 'кардиган', 'водолазк', 'толстовк', 'свитшот', 'бадлон'])) things.add('sweater');
            if (tokensHave(tokens, ['футболк', 'майк', 'маек']) || tokens.includes('поло')) things.add('tshirt');
            // «Пуховик» — не подушка. Убираем ложное срабатывание по куску слова.
            if (things.has('pillow') && tokensHave(tokens, ['пуховик'])) things.delete('pillow');

            // --- Материалы и особенности ---
            for (const token of tokens) {
                if (['кожа', 'кожи', 'коже', 'кожу', 'кожей', 'кожаный', 'кожаная', 'кожаное', 'кожаные', 'кожаной', 'кожаную', 'кожаного', 'кожзам', 'кожзамом', 'кожзаменитель'].includes(token)
                    || startsAny(token, ['кожан', 'кожзам', 'кожев', 'кожгалант'])) materials.add('leather');
                if (startsAny(token, ['трикотаж', 'вязан'])) materials.add('knit');
                if (startsAny(token, ['утеплен', 'утеплён', 'утеплител', 'флис', 'синтепон', 'синтепух'])) attrs.add('insulated');
            }
            if (tokensHave(tokens, ['утеплен', 'утеплён', 'утеплител', 'флис', 'синтепон', 'синтепух'])) attrs.add('insulated');
            if (attrs.has('insulated') && tokensHave(tokens, ['тонк', 'легк', 'синтепон'])) attrs.add('thin_insulation');
            if (attrs.has('insulated') && tokensHave(tokens, ['толст', 'тепл', 'пуховик'])) attrs.add('thick_insulation');
            if (tokensHave(tokens, ['пуховик'])) attrs.add('puffer');
            if (tokensHave(tokens, ['кнопк'])) attrs.add('buttons');
            if (tokensHave(tokens, ['манжет'])) attrs.add('cuff');
            if (tokensHave(tokens, ['шлиц'])) attrs.add('slit');
            if (tokensHave(tokens, ['тесьм'])) attrs.add('tape');
            if (tokensHave(tokens, ['лент'])) attrs.add('ribbon');
            if (tokensHave(tokens, ['потай'])) attrs.add('hidden');

            // Контекст «с подкладкой / без подкладки» — это характеристика,
            // а не просьба заменить подкладку.
            const podIndexes = tokens.map((t, i) => startsAny(t, ['подклад']) ? i : -1).filter(i => i >= 0);
            for (const i of podIndexes) {
                const around = tokens.slice(Math.max(0, i - 2), i);
                if (around.includes('без')) attrs.add('without_lining');
                else if (around.includes('с') || around.includes('со') || around.includes('на')) attrs.add('with_lining');
            }
            const zipIndexes = tokens.map((t, i) => startsAny(t, ['молни', 'замок', 'замоч']) ? i : -1).filter(i => i >= 0);
            for (const i of zipIndexes) {
                const around = tokens.slice(Math.max(0, i - 2), i);
                if (around.includes('без')) attrs.add('without_zipper');
                else if (around.includes('с') || around.includes('со')) attrs.add('with_zipper');
            }
            const knoIndexes = tokens.map((t, i) => startsAny(t, ['кнопк']) ? i : -1).filter(i => i >= 0);
            const buttonDirectExists = knoIndexes.some(i => !['с', 'со'].includes(tokens[i - 1]));
            const buttonIsContext = knoIndexes.length > 0 && !buttonDirectExists;

            // --- Детали ---
            for (const [detail, prefixes] of Object.entries(DETAIL_PREFIXES)) {
                if (tokensHave(tokens, prefixes)) details.add(detail);
            }
            if (tokensHave(tokens, ['подол'])) details.add('hem');
            // Наличие молнии в описании — не отдельное требование к услуге.
            // Иначе позиция «Кожаная куртка» из категории «Молнии…» выпадала бы:
            // в её названии нет слова «молния».
            details.delete('zipper');

            // --- Действия ---
            if (tokensHave(tokens, ACTION_PREFIXES.shorten)) actions.add('shorten');
            if (tokensHave(tokens, ACTION_PREFIXES.take_in)) actions.add('take_in');
            if (tokensHave(tokens, ACTION_PREFIXES.let_out)) {
                // «Шов распустился» — это ремонт, а не расстановка вещи.
                const seamContext = tokensHave(tokens, ['шов', 'шва', 'швы', 'швом', 'швейн', 'разош', 'распорол']);
                const waistContext = tokensHave(tokens, ['пояс', 'поясе', 'пояса', 'поясу', 'поясом']);
                if (!seamContext || waistContext) actions.add('let_out');
            }
            const adjectiveExpansion = tokens.some(t => ['малы', 'мала', 'мало', 'маловат', 'маловата', 'маловато', 'маловаты', 'жмут', 'жмет', 'жму', 'тесны', 'тесно', 'узки', 'узко', 'широки', 'широко', 'велики', 'велико', 'большие', 'большой', 'болтаются', 'коротки', 'коротка', 'короткое'].includes(t));
            if (adjectiveExpansion) {
                if (['широки', 'широко', 'велики', 'велико', 'большие', 'большой', 'болтаются'].includes(tokens.find(t => ['широки', 'широко', 'велики', 'велико', 'большие', 'большой', 'болтаются'].includes(t)))) actions.add('take_in');
                else actions.add('let_out');
            }
            // Слова «широкий/велик/большой» могут быть до или после названия вещи; берём все вхождения.
            if (tokens.some(t => startsAny(t, ['широк', 'велик', 'болта']))) actions.add('take_in');
            if (tokens.some(t => t === 'большой' || t === 'большая' || t === 'большие' || t === 'большое' || t === 'большие')) actions.add('take_in');
            if (tokens.some(t => startsAny(t, ['маловат', 'тесн', 'узк', 'жмут', 'жмет', 'жму'])) || ['малы', 'мала', 'мало'].includes(tokens.find(t => ['малы', 'мала', 'мало'].includes(t)))) actions.add('let_out');
            if (tokens.some(t => startsAny(t, ['коротк']))) actions.add('let_out');
            if (tokens.some(t => startsAny(t, ['удлин']))) actions.add('let_out');
            if (tokens.some(t => startsAny(t, ['укорот', 'короче']))) actions.add('shorten');
            if (tokens.some(t => t === 'длинное' || t === 'длинная' || t === 'длинный' || t === 'длинные' || t === 'длинновато' || t === 'длина' || t === 'длину')) actions.add('shorten');

            const darning = tokensHave(tokens, ACTION_PREFIXES.darning);
            const hole = tokensHave(tokens, ['дыр', 'прорех', 'рван', 'порва', 'разорва', 'протер', 'протерт', 'истер', 'порез', 'порвал', 'потер', 'распорол', 'лопнул', 'разлез']);
            const seam = tokensHave(tokens, ['шов', 'шва', 'швы', 'швом', 'швейн', 'разош', 'распорол', 'разлез']);
            const explicitRepair = tokensHave(tokens, ['починит', 'починк', 'ремонт', 'отремонт', 'восстанов', 'исправит', 'заделать', 'зашит', 'зашив', 'зашить', 'зашь', 'заплат', 'латк', 'латоч', 'аппликац', 'подлат', 'латан', 'устранит']);
            const patch = tokensHave(tokens, ['заплат', 'латк', 'латоч', 'аппликац']);
            if (darning || hole || seam || explicitRepair || patch) {
                actions.add('repair');
                if (darning) actions.add('darning');
                if (hole) actions.add('hole');
                if (seam) actions.add('seam');
                if (patch) actions.add('patch');
            }

            // Молния / бегунок / «собачка».
            const runner = tokensHave(tokens, ACTION_PREFIXES.runner);
            if (runner) actions.add('replace_runner');
            const zipperMention = tokensHave(tokens, ['молни', 'замок', 'замоч']);
            const replaceVerb = tokensHave(tokens, REPLACE_WORDS);
            const broken = tokensHave(tokens, BREAK_WORDS);
            if (zipperMention) {
                // «Платье с молнией» — это характеристика платья, а не просьба
                // заменить молнию. Команду распознаём только по глаголу/поломке
                // или если про молнию спрашивают отдельно.
                const mentionedAsFeature = zipIndexes.some(i => tokens.slice(Math.max(0, i - 2), i).some(x => x === 'с' || x === 'со')) && !replaceVerb && !broken;
                if (!mentionedAsFeature) actions.add('zipper');
            }

            // Замена подкладки: только если «подкладка» — объект действия,
            // а не часть описания «куртка с подкладкой».
            const podObject = podIndexes.some(i => {
                const before = tokens.slice(Math.max(0, i - 2), i);
                const after = tokens.slice(i + 1, i + 3);
                return before.some(t => startsAny(t, REPLACE_WORDS)) || before.some(t => startsAny(t, ['починит','порвал','разорв','протер','истер','ремонт','восстанов'])) ||
                    after.some(t => startsAny(t, REPLACE_WORDS)) || after.some(t => startsAny(t, ['порвал','разорв','протер','истер','ремонт','почин']));
            });
            if (podObject && tokensHave(tokens, ['подклад'])) actions.add('replace_lining');

            // Кнопки и пуговицы.
            const buttonMention = tokensHave(tokens, ['кнопк']);
            const sewButtonMention = tokensHave(tokens, ['пуговиц', 'пуговк']);
            const buttonHole = tokensHave(tokens, ACTION_PREFIXES.buttonhole);
            const buttonDirectObject = buttonMention && !buttonIsContext;
            if (buttonDirectObject && (replaceVerb || broken || actions.size === 0)) actions.add('snap_button');
            if (sewButtonMention && (replaceVerb || broken || actions.size === 0)) actions.add('sew_button');
            if (buttonHole) actions.add('buttonhole');

            // Карман, мешковина и воротник: «поменять мешковину» — это ремонт
            // конкретной детали, а не общий запрос «заменить всё подряд».
            if (tokensHave(tokens, ['мешковин']) || (details.has('pocket') && (replaceVerb || broken))) actions.add('repair');
            if ((details.has('collar') && (replaceVerb || broken)) || tokensHave(tokens, ['перелицев'])) actions.add('repair');
            if (tokensHave(tokens, ['растянул', 'растянули', 'растянулась', 'растянулись', 'вытянул', 'вытянулась', 'вытянулись', 'похуд', 'села', 'село', 'сели'])) actions.add('take_in');

            // Мастерская не делает химчистку, окрашивание и т.п. Эти слова
            // оставляем «непонятыми», чтобы честно сообщить об отсутствии услуги.
            const unsupportedIntent = tokensHave(tokens, ['постир', 'стир', 'почист', 'чистк', 'химчист', 'покрас', 'окрас', 'отбел', 'вывести пятно', 'выведен', 'заклеить подошв', 'перетянуть', 'перешить мебель']);

            // Специальные заказы / вязание.
            const customKnit = tokensHave(tokens, ['связат', 'свяж', 'вяжем', 'вязк', 'связыван']);
            const customSweater = things.has('sweater') && (customKnit || tokensHave(tokens, ['бодров', 'брат', 'назаказ', 'заказать', 'заказ', 'померк']));
            if (customKnit || customSweater) actions.add('custom_knit');

            // Особый случай: размерные вещи.
            const size = parseSize(original);
            const pillowSize = size && things.has('pillow') ? size : null;
            const blanketSize = size && things.has('blanket') ? size : null;

            const unrecognized = rawTokens.filter((token, index) => {
                if (STOP_WORDS.has(token) || /^\d+$/.test(token)) return false;
                if (corrections.some(c => c.from === token)) return false;
                if (allKnownToken(token)) return false;
                return true;
            });

            return {
                original,
                text,
                normalizedOriginal,
                tokens,
                corrections,
                things,
                materials,
                actions,
                attrs,
                details,
                unknownTokens: unrecognized,
                pillowSize,
                blanketSize,
                unsupportedIntent,
                customKnit,
                customSweater,
                // поля совместимости с простыми вызовами
                hasThing: things.size > 0,
                hasAction: actions.size > 0,
                correctedQuery: corrections.length ? tokens.join(' ') : ''
            };
        }

        function describeItem(item, catIndex, itemIndex) {
            const name = normalizeText(item.name);
            const cat = normalizeText(item.categoryTitle);
            const words = name.split(' ');
            const d = {
                ...item,
                catIndex,
                itemIndex,
                nameNorm: name,
                catNorm: cat,
                things: new Set(),
                materials: new Set(),
                actions: new Set(),
                attrs: new Set(),
                details: new Set(),
                universal: false,
                searchWords: Array.from(new Set((name + ' ' + cat).split(' ').map(stemWord).filter(Boolean)))
            };

            const add = (arr, key, ...values) => values.forEach(v => arr.add(v));
            const has = (text, parts) => parts.some(part => text.includes(part));

            // Общие детали из названия.
            for (const [detail, prefixes] of Object.entries(DETAIL_PREFIXES)) {
                if (tokensHave(words, prefixes)) d.details.add(detail);
            }
            if (name.includes('подкладк') && name.includes('без ')) d.attrs.add('without_lining');
            if (name.includes('подкладк') && (name.includes(' с ') || name.includes(' с подкладкой'))) d.attrs.add('with_lining');
            if (has(name, ['тонким утеплителем'])) add(d.attrs, 'attrs', 'insulated', 'thin_insulation');
            if (has(name, ['толстым утеплителем'])) add(d.attrs, 'attrs', 'insulated', 'thick_insulation');
            if (has(name, ['утепленные', 'утепленную', 'утеплителем'])) d.attrs.add('insulated');
            if (words.includes('пуховик') || name.includes('(пуховик)')) add(d.attrs, 'attrs', 'puffer');
            if (name.includes('с кнопками')) d.attrs.add('buttons');
            if (name.includes('потайную')) d.attrs.add('hidden');
            if (name.includes('манжет')) add(d.attrs, 'attrs', 'cuff');
            if (name.includes('шлиц')) add(d.attrs, 'attrs', 'slit');
            if (name.includes('тесьм')) add(d.attrs, 'attrs', 'tape');
            if (name.includes('лент')) add(d.attrs, 'attrs', 'ribbon');
            if (name.includes('с подкладкой')) d.attrs.add('with_lining');
            if (name.includes('без подкладки')) d.attrs.add('without_lining');
            if (name.includes('с молнией')) d.attrs.add('with_zipper');

            // Категорийные признаки.
            if (cat.includes('реставрация подушек')) {
                d.things.add('pillow'); d.actions.add('pillow_restore');
            } else if (cat.includes('реставрация одеял')) {
                d.things.add('blanket'); d.actions.add('blanket_restore');
            } else if (cat.includes('шторы')) {
                d.things.add('curtain');
                if (name.includes('лент')) d.actions.add('curtain_tape');
                else d.actions.add('curtain_hem');
            } else if (cat.includes('постельн')) {
                d.things.add('bedding'); d.actions.add('bedding');
            } else if (cat.includes('трикотаж')) {
                d.materials.add('knit');
                if (name.includes('брюк')) d.things.add('pants');
                else if (name.includes('юбк')) d.things.add('skirt');
                else if (name.includes('футболк')) d.things.add('tshirt');
                else if (name.includes('рукав')) d.things.add('sweater');
            } else if (cat === 'рубашки') {
                d.things.add('shirt');
            } else if (cat === 'пиджаки') {
                d.things.add('suit');
            } else if (cat === 'пальто') {
                add(d.things, 'things', 'palto', 'coat_any');
            } else if (cat.includes('платья и сарафаны')) {
                d.things.add('dress');
            } else if (cat === 'юбка') {
                d.things.add('skirt');
            } else if (cat === 'джинсы') {
                d.things.add('jeans');
            } else if (cat === 'брюки') {
                d.things.add('pants');
            } else if (cat.includes('кожаные изделия')) {
                d.materials.add('leather');
                const upper = ['jacket_any', 'leather_jacket', 'raincoat', 'coat_any'];
                const lower = ['pants', 'skirt'];
                const all = upper.concat(lower);
                const addThings = list => list.forEach(x => d.things.add(x));
                if (name.includes('укоротить низ') && name.includes('куртки')) addThings(upper);
                else if (name.includes('укоротить низ') && name.includes('юбка')) addThings(lower);
                else if (name.includes('укоротить рукава')) addThings(upper);
                else if (name.includes('ушить по')) addThings(all);
                else if (name.includes('изготовление') && name.includes('петл')) { addThings(all); d.actions.add('buttonhole'); }
                else if (name.includes('заклеить')) addThings(all);
                else if (name.includes('заменить подкладку')) addThings(all);
                else if (name.includes('заменить молнию')) {
                    if (name.includes('куртки')) addThings(upper);
                    else if (name.includes('брюки')) addThings(lower);
                    else addThings(all);
                } else if (name.includes('заменить мешковину')) addThings(all);
                else if (name.includes('перелицевать воротник')) addThings(upper);
                else if (name.includes('пришить пуговицу')) addThings(upper);
                else if (name.includes('кожаная куртка с кнопками')) { d.things.add('jacket_any'); d.things.add('leather_jacket'); d.actions.add('zipper'); }
                else { addThings(all); }
            } else if (cat.includes('молнии')) {
                if (name.includes('ветровке без подкладки')) d.things.add('windbreaker');
                else if (name.includes('ветровке с подкладкой')) d.things.add('windbreaker');
                else if (name.includes('тонким утеплителем')) d.things.add('insulated_jacket');
                else if (name.includes('толстым утеплителем')) { d.things.add('down_jacket'); d.attrs.add('puffer'); }
                else if (name.includes('с кнопками') && name.includes('пуховик')) { d.things.add('down_jacket'); d.attrs.add('buttons'); }
                else if (name.includes('кожаная куртка')) { d.things.add('leather_jacket'); d.materials.add('leather'); }
                else if (name.includes('на брюках')) d.things.add('pants');
                else if (name.includes('на джинсах')) d.things.add('jeans');
                else if (name.includes('на юбке')) d.things.add('skirt');
                else if (name.includes('на сумке')) d.things.add('bag');
                if (d.things.has('windbreaker') || d.things.has('insulated_jacket') || d.things.has('down_jacket') || d.things.has('leather_jacket')) d.things.add('jacket_any');
                if (name.includes('замена бегунка')) { d.universal = true; d.actions.add('replace_runner'); }
                else if (name === 'кнопки') { d.universal = true; d.actions.add('snap_button'); }
                else if (name.startsWith('пуговица')) { d.universal = true; d.actions.add('sew_button'); }
                else if (name.startsWith('петля')) { d.universal = true; d.actions.add('buttonhole'); }
                else d.actions.add('zipper');
            }

            // Действия по названию (для большинства категорий).
            if (has(name, ['укоротить', 'укоротить ', 'поднять рукава'])) d.actions.add('shorten');
            if (has(name, ['укоротить', 'поднять рукава'])) d.actions.add('shorten');
            if (has(name, ['подогнать'])) d.actions.add('take_in');
            if (has(name, ['подогнать рукава в пройме'])) d.actions.add('shorten');
            if (has(name, ['ушит', 'ушиват', 'ушивание', 'ушить'])) d.actions.add('take_in');
            if (has(name, ['расставит', 'расшир', 'распустить в поясе', 'распустить'])) d.actions.add('let_out');
            if (name.includes('ушить или расставить')) { d.actions.add('take_in'); d.actions.add('let_out'); }
            if (has(name, ['заменить подкладку', 'замена подкладки'])) d.actions.add('replace_lining');
            if (has(name, ['заменить молнию', 'заменить потайную молнию', 'замена молнии'])) d.actions.add('zipper');
            if (has(name, ['заменить мешковину', 'замена мешковины', 'ремонт кармана', 'ремонт воротника', 'перелицевать воротник', 'восстановить', 'штуковка', 'штопка', 'заклеить'])) d.actions.add('repair');
            if (has(name, ['пришить пуговицу']) || name.startsWith('пуговица')) d.actions.add('sew_button');
            if (name === 'кнопки') d.actions.add('snap_button');
            if (has(name, ['изготовление навесной петли', 'изготовление выточной петли']) || name.startsWith('петля')) d.actions.add('buttonhole');
            if (has(name, ['заменить потайную молнию'])) d.attrs.add('hidden');
            // «Укоротить юбку» и т.п. — низ; «Укоротить рукава» — рукава.
            if (d.actions.has('shorten') && !d.details.has('sleeve')) d.details.add('hem');
            if (d.actions.has('shorten') && d.details.has('sleeve') && d.details.has('hem') && !name.includes('низ')) d.details.delete('hem');
            if (name.includes('утепленные') || name.includes('утепленную')) d.attrs.add('insulated');
            if (name.includes('без подкладки')) d.attrs.add('without_lining');
            if (name.includes('с подкладкой')) d.attrs.add('with_lining');
            if (name.includes('тонким утеплителем')) d.attrs.add('thin_insulation');
            if (name.includes('толстым утеплителем')) { d.attrs.add('thick_insulation'); d.attrs.add('puffer'); }
            if (name.includes('с кнопками')) d.attrs.add('buttons');
            if (name.includes('с подкладкой')) d.attrs.add('with_lining');
            if (d.actions.has('buttonhole')) d.details.add('buttonhole');
            if (name.includes('опустить пояс')) d.actions.delete('take_in');

            return d;
        }

        function matchesCriteria(d, criteria) {
            const c = criteria || {};
            const requestedThings = Array.from(c.things || []);
            const requestedMaterials = Array.from(c.materials || []);
            const requestedActions = Array.from(c.actions || []);
            const requestedDetails = Array.from(c.details || []);
            const requestedAttrs = Array.from(c.attrs || []);

            if (requestedThings.length) {
                const thingHit = requestedThings.some(t => d.things.has(t));
                // Универсальные услуги (пуговица, петля, бегунок) применимы
                // к вещи, даже если в их названии эта вещь не указана.
                if (!thingHit && !d.universal) return false;
            }

            if (requestedActions.length) {
                if (!requestedActions.some(a => d.actions.has(a))) return false;
            }

            if (requestedMaterials.length) {
                if (d.materials.size === 0) {
                    // Универсальные услуги (пуговицы, петли, бегунок) подходят к любому материалу.
                    if (!d.universal) return false;
                } else if (!requestedMaterials.every(m => d.materials.has(m))) {
                    return false;
                }
            } else if (d.materials.has('leather') && requestedThings.length) {
                // Кожу показываем по запросу без слова «кожа» только в общем обзоре.
                return false;
            }

            if (requestedDetails.length) {
                if (!requestedDetails.every(x => d.details.has(x))) return false;
            }

            if (requestedAttrs.length) {
                if (!requestedAttrs.every(a => d.attrs.has(a) || (a === 'buttons' && d.details.has('buttons')))) return false;
            }

            return true;
        }

        function scoreItem(d, criteria) {
            const c = criteria || {};
            let score = 0;
            for (const thing of c.things || []) if (d.things.has(thing)) score += 35;
            for (const action of c.actions || []) if (d.actions.has(action)) score += 45;
            for (const material of c.materials || []) if (d.materials.has(material)) score += 25;
            for (const detail of c.details || []) if (d.details.has(detail)) score += 12;
            for (const attr of c.attrs || []) if (d.attrs.has(attr)) score += 8;
            return score;
        }

        function dedupeScored(scored) {
            const sortScored = list => list.slice().sort((a, b) => b.score - a.score ||
                String(a.item.categoryTitle).localeCompare(String(b.item.categoryTitle), 'ru') ||
                Number(a.item.id || 0) - Number(b.item.id || 0));
            const sorted = sortScored(scored);
            const map = new Map();
            for (const row of sorted) {
                const it = row.item;
                if (!it.actions.has('zipper')) {
                    // Обычные услуги не склеиваем: одинаковые названия в разных
                    // категориях могут относиться к разным тканям и стоить по-разному.
                    const unique = 'unique|' + it.categoryId + '|' + it.id;
                    if (!map.has(unique)) map.set(unique, row);
                    continue;
                }
                const sig = [
                    Array.from(it.actions).sort().join(','),
                    Array.from(it.things).filter(x => x !== 'jacket_any' && x !== 'coat_any').sort().join(','),
                    Array.from(it.attrs).filter(x => ['hidden', 'thin_insulation', 'thick_insulation', 'puffer', 'without_lining', 'with_lining', 'buttons'].includes(x)).sort().join(','),
                    normalizeText(it.price)
                ].join('|');
                // Склеиваем только явные дубли замены молнии из разных категорий.
                if (!map.has(sig)) map.set(sig, row);
                else {
                    const old = map.get(sig);
                    // Оставляем более точное и длинное название (обычно оно понятнее).
                    if ((it.name || '').length > (old.item.name || '').length) map.set(sig, row);
                }
            }
            return Array.from(map.values()).sort((a, b) => b.score - a.score ||
                Number(a.item.catIndex || 0) - Number(b.item.catIndex || 0) ||
                Number(a.item.id || 0) - Number(b.item.id || 0));
        }

        function search(criteria, options) {
            const opts = options || {};
            const excludeNA = opts.excludeNA !== false;
            const scored = [];
            const naMap = new Map();
            for (const d of items) {
                if (!matchesCriteria(d, criteria || {})) continue;
                if (d.na) {
                    if (excludeNA) continue;
                    const key = d.nameNorm + '|' + normalizeText(d.price);
                    if (!naMap.has(key)) naMap.set(key, d);
                    continue;
                }
                scored.push({ item: d, score: scoreItem(d, criteria || {}) });
            }
            return { items: dedupeScored(scored).map(x => x.item), naItems: Array.from(naMap.values()) };
        }

        function searchBoth(criteria) {
            const regular = search(criteria, { excludeNA: false });
            return regular;
        }

        // Свободный поиск: используется, если не удалось определить действие,
        // но в запросе остались значимые слова (например, «мешковина кармана»).
        function freeSearch(parsed, options) {
            const opts = options || {};
            const ignore = new Set(['замен', 'помен', 'смен', 'перемен', 'заменить', 'поменять', 'сменить', 'заменит', 'заменил', 'поменял', 'сделать', 'делать', 'нужно', 'надо', 'цену', 'цены', 'стоит', 'сколько', 'можно', 'подскажите', 'показать', 'покажите']);
            const contentTokens = (parsed.tokens || []).filter(t => t.length >= 3 && !STOP_WORDS.has(t) && !/^\d+$/.test(t) && !ignore.has(t) && !ignore.has(stemWord(t)));
            if (!contentTokens.length) return [];
            const scored = [];
            for (const d of items) {
                if (d.na && opts.excludeNA !== false) continue;
                let score = 0;
                const nameWords = d.nameNorm.split(' ').map(stemWord);
                const catWords = d.catNorm.split(' ').map(stemWord);
                for (const token of contentTokens) {
                    const ts = stemWord(token);
                    if (nameWords.some(w => w === ts || (ts.length >= 4 && w.startsWith(ts)) || (w.length >= 4 && ts.startsWith(w)))) score += 12;
                    else if (catWords.some(w => w === ts || (ts.length >= 4 && w.startsWith(ts)) || (w.length >= 4 && ts.startsWith(w)))) score += 5;
                    else if (nameWords.some(w => editDistance(w, ts, ts.length >= 8 ? 2 : 1) <= (ts.length >= 8 ? 2 : 1))) score += 8;
                }
                if (score > 0) scored.push({ item: d, score });
            }
            return dedupeScored(scored).map(x => x.item);
        }

        function findByCategory(fragment) {
            const fragmentNorm = normalizeText(fragment);
            return categoriesNormalized.find(c => normalizeText(c.title).includes(fragmentNorm)) || null;
        }

        function itemsOfCategory(fragment) {
            const cat = findByCategory(fragment);
            return cat ? cat.items : [];
        }

        function describeQuery(parsed) {
            // Короткая человеческая подпись того, как поиск понял запрос.
            const parts = [];
            const thingNames = {
                pants: 'брюки', jeans: 'джинсы', skirt: 'юбка', dress: 'платье', shirt: 'рубашка', suit: 'пиджак',
                palto: 'пальто', raincoat: 'плащ', furcoat: 'шуба', jacket_any: 'куртка', sweater: 'свитер / кофта',
                tshirt: 'футболка', pillow: 'подушка', blanket: 'одеяло', curtain: 'шторы', bedding: 'постельное бельё',
                bag: 'сумка', scarf: 'шарф', hat: 'головной убор', gloves: 'перчатки', shoes: 'обувь'
            };
            const actionNames = {
                shorten: 'укоротить', take_in: 'ушить / подогнать', let_out: 'расставить / увеличить',
                repair: 'починить', zipper: 'заменить молнию', replace_zipper: 'заменить молнию',
                replace_runner: 'заменить бегунок', replace_lining: 'заменить подкладку',
                pillow_restore: 'реставрация подушки', blanket_restore: 'реставрация одеяла',
                curtain_hem: 'подшить шторы', curtain_tape: 'шторная лента', bedding: 'постельное бельё',
                sew_button: 'пришить пуговицу', snap_button: 'кнопки', buttonhole: 'изготовить петлю',
                darning: 'штопка / штуковка', custom_knit: 'вязание на заказ'
            };
            for (const t of parsed.things) if (thingNames[t]) parts.push(thingNames[t]);
            for (const a of parsed.actions) if (actionNames[a]) parts.push(actionNames[a]);
            if (parsed.materials.has('leather')) parts.push('кожа');
            if (parsed.attrs.has('with_lining')) parts.push('с подкладкой');
            if (parsed.attrs.has('without_lining')) parts.push('без подкладки');
            if (parsed.attrs.has('buttons')) parts.push('с кнопками');
            if (parsed.attrs.has('insulated')) parts.push('утеплённая');
            return Array.from(new Set(parts)).join(' · ');
        }

        return {
            categories: categoriesNormalized,
            items,
            analyze,
            search,
            searchBoth,
            freeSearch,
            findByCategory,
            itemsOfCategory,
            describeQuery,
            allKnownToken,
            correctToken
        };
    }

    return {
        DISCLAIMER,
        normalizeText,
        parseSize,
        sameSize,
        formatPrice,
        isItemNA,
        stemWord,
        editDistance,
        THING_LABELS,
        UNSUPPORTED_HINTS,
        createFinder
    };
});
