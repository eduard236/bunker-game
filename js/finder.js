// =========================================================
// УМНЫЙ ПОИСК (МАСТЕР ПОДБОРА) — ИНТЕРФЕЙС
// Понимание запроса и подбор цен — в finder-engine.js.
// Этот файл загружает актуальный прайс и показывает ответы.
// =========================================================

(() => {
    'use strict';

    const Engine = window.FinderEngine;
    if (!Engine) {
        console.error('[Finder] Не загружен finder-engine.js — подбор недоступен.');
        return;
    }

    // --- Supabase ---
    const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu';
    let supabaseClient = null;

    function getSupabaseClient() {
        // supabase-js подключается с CDN. Если CDN или интернет недоступны,
        // поиск всё равно работает по резервной копии прайса из js/data.js.
        if (window.__atelierSupabase) return window.__atelierSupabase;
        if (typeof supabase === 'undefined' || !supabase) return null;
        if (!supabaseClient) {
            try { supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); }
            catch (e) { console.warn('[Finder] Supabase недоступен:', e); }
        }
        return supabaseClient;
    }

    // --- DOM ---
    const modal = document.getElementById('finderModal');
    const modalOverlay = document.getElementById('finderModalOverlay');
    const closeBtn = document.getElementById('closeFinderBtn');
    const startForm = document.getElementById('finderStartForm');
    const queryInput = document.getElementById('finderQueryInput');
    const bodyEl = document.getElementById('finderBody');
    const queryInfoEl = document.getElementById('finderQueryInfo');
    const backBtn = document.getElementById('finderBackBtn');
    const stepInfoEl = document.getElementById('finderStepInfo');

    if (!modal || !bodyEl) return;

    const PHONE = '8-922-621-45-35';
    const PHONE_HREF = 'tel:+79226214535';
    const MAX_URL = 'https://max.ru/u/f9LHodD0cOJqVEyPuXk_Nz_fNTE24ton5Qwi4z__mgrRxpgrj1htF1a34sU';

    // --- Состояние ---
    let priceCategories = [];
    let flatItems = [];
    let finder = null;
    let dataLoaded = false;
    let dataLoadingPromise = null;
    let dataSource = 'supabase';

    let state = {
        rawQuery: '',
        answers: [],
        step: 1,
        parsed: null
    };
    let historyStack = [];

    const THING_CHOICES = {
        pants: ['Брюки', 'классические, спортивные, трикотажные'],
        jeans: ['Джинсы', 'обычные или утеплённые'],
        jacket_any: ['Куртка / пуховик / ветровка', 'молнии, подкладка, низ'],
        palto: ['Пальто', 'низ, рукава, подкладка'],
        leather: ['Кожаное изделие', 'куртка, юбка, брюки'],
        dress: ['Платье / сарафан', 'укоротить, ушить'],
        skirt: ['Юбка', 'укоротить, ушить, молния'],
        shirt: ['Рубашка', 'укоротить, ушить, пуговицы'],
        suit: ['Пиджак / костюм', 'рукава, низ, подкладка'],
        sweater: ['Свитер / кофта', 'ремонт или связать новый'],
        tshirt: ['Футболка / майка / поло', 'укоротить']
    };

    // =========================================================
    // УТИЛИТЫ
    // =========================================================
    function escapeHTML(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    const formatPrice = Engine.formatPrice;
    const isItemNA = Engine.isItemNA;

    function plural(n, one, few, many) {
        const n10 = n % 10;
        const n100 = n % 100;
        if (n10 === 1 && n100 !== 11) return one;
        if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
        return many;
    }

    function sizeLabel(size) {
        return size ? size.a + ' × ' + size.b + ' см' : '';
    }

    function sourceNotice() {
        return dataSource === 'local'
            ? '<p class="finder-source-note">Интернет-прайс сейчас недоступен — показана резервная копия. Актуальность цены уточняйте у мастера.</p>'
            : '';
    }

    function correctionNotice(parsed) {
        if (!parsed || !parsed.corrections || !parsed.corrections.length) return '';
        const text = parsed.corrections.map(c => '«' + c.from + '» → «' + c.to + '»').join(', ');
        return '<p class="finder-correction">Исправили опечатку: ' + escapeHTML(text) + '.</p>';
    }

    // =========================================================
    // ЗАГРУЗКА ПРАЙСА
    // =========================================================
    async function loadPriceData() {
        if (dataLoaded) return true;
        if (dataLoadingPromise) return dataLoadingPromise;

        dataLoadingPromise = (async () => {
            let categories = null;
            const client = getSupabaseClient();

            if (client) {
                try {
                    const { data, error } = await client
                        .from('categories')
                        .select('id, title, items ( id, name, price )')
                        .order('id', { ascending: true });
                    if (!error && Array.isArray(data) && data.length) categories = data;
                } catch (e) {
                    console.warn('[Finder] Не удалось загрузить прайс из Supabase:', e);
                }
            }

            if (!categories) {
                dataSource = 'local';
                if (typeof fullPriceData !== 'undefined' && Array.isArray(fullPriceData)) {
                    categories = fullPriceData;
                }
            }

            finder = Engine.createFinder(categories || []);
            priceCategories = finder.categories;
            flatItems = finder.items;
            dataLoaded = flatItems.length > 0;
            return dataLoaded;
        })();

        return dataLoadingPromise;
    }

    // =========================================================
    // ОТРИСОВКА: ЗАГОЛОВОК, ВОПРОСЫ, РЕЗУЛЬТАТЫ
    // =========================================================
    function updateHeader() {
        if (queryInfoEl) {
            const q = state.rawQuery;
            const ans = state.answers.length ? ' → ' + state.answers.map(escapeHTML).join(' → ') : '';
            if (q || ans) {
                queryInfoEl.innerHTML = (q ? 'Ваш запрос: <strong>' + escapeHTML(q) + '</strong>' : '') + ans;
                queryInfoEl.hidden = false;
            } else {
                queryInfoEl.hidden = true;
            }
        }
        if (stepInfoEl) {
            stepInfoEl.textContent = historyStack.length ? 'Шаг ' + state.step : 'Мастер подбора';
        }
        if (backBtn) backBtn.hidden = historyStack.length === 0;
    }

    function renderQuestion(config) {
        updateHeader();
        const currentFn = () => renderQuestion(config);

        bodyEl.innerHTML =
            '<div class="finder-question__title">' + escapeHTML(config.title) + '</div>' +
            (config.subtitle ? '<p class="finder-question__subtitle">' + escapeHTML(config.subtitle) + '</p>' : '') +
            '<div class="finder-options" id="finderOptions"></div>';

        const optsEl = document.getElementById('finderOptions');
        if (!optsEl) return;

        config.options.forEach(opt => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'finder-option';
            btn.innerHTML = '<span>' + escapeHTML(opt.label) + '</span>' +
                (opt.hint ? '<span class="finder-option__hint">' + escapeHTML(opt.hint) + '</span>' : '');
            btn.addEventListener('click', () => {
                historyStack.push({
                    renderFn: currentFn,
                    step: state.step,
                    answers: state.answers.slice(),
                    query: state.rawQuery,
                    parsed: state.parsed
                });
                if (opt.label) state.answers.push(opt.label);
                state.step++;
                updateHeader();
                opt.next();
            });
            optsEl.appendChild(btn);
        });
    }

    function itemsHTML(items) {
        return '<ul class="finder-result__list">' + items.map(item =>
            '<li class="finder-result__item">' +
                '<span class="finder-result__name">' +
                    escapeHTML(item.name) +
                    '<span class="finder-result__category">' + escapeHTML(item.categoryTitle) + '</span>' +
                '</span>' +
                '<span class="finder-result__price' + (isItemNA(item) ? ' finder-result__price--na' : '') + '">' +
                    escapeHTML(formatPrice(item.price)) +
                '</span>' +
            '</li>'
        ).join('') + '</ul>';
    }

    function naHTML(naItems) {
        if (!naItems || !naItems.length) return '';
        return '<div class="finder-result__notfound finder-result__no-service">' +
            '<strong>Что мы не делаем:</strong>' +
            '<ul class="finder-result__na-list">' +
                naItems.map(it => '<li>' + escapeHTML(it.name) + ' — <em>не делаем</em></li>').join('') +
            '</ul>' +
            '<div class="finder-result__na-tail">Если остались вопросы — позвоните, подскажем варианты.</div>' +
        '</div>';
    }

    function actionsHTML(maxLabel) {
        return '<div class="finder-result__actions">' +
            '<a href="' + PHONE_HREF + '" class="btn btn--primary">Позвонить</a>' +
            '<a href="' + MAX_URL + '" target="_blank" rel="noopener noreferrer" class="btn btn--secondary">' +
                escapeHTML(maxLabel || 'Написать в MAX') + '</a>' +
            '<button type="button" class="btn btn--secondary" id="finderNewSearchBtn">Новый поиск</button>' +
        '</div>';
    }

    function attachResultControls() {
        const newBtn = document.getElementById('finderNewSearchBtn');
        if (newBtn) {
            newBtn.addEventListener('click', () => {
                if (queryInput) queryInput.value = '';
                renderStartPicker();
            });
        }
    }

    function renderResults({ lead, items, naItems, note, maxLabel, parsed }) {
        updateHeader();
        const safeItems = items || [];
        const safeNa = naItems || [];
        const activeParsed = parsed || state.parsed;

        let listHTML = '';
        if (safeItems.length) {
            listHTML = itemsHTML(safeItems);
        } else if (!safeNa.length) {
            listHTML = '<div class="finder-result__notfound">К сожалению, по вашему запросу ничего не нашлось в прайсе.</div>';
        }

        const extraNote = note ? '<p class="finder-result__note">' + escapeHTML(note) + '</p>' : '';

        bodyEl.innerHTML =
            correctionNotice(activeParsed) +
            sourceNotice() +
            '<p class="finder-result__lead">' + escapeHTML(lead || 'Вот что подходит:') + '</p>' +
            listHTML +
            naHTML(safeNa) +
            extraNote +
            actionsHTML(maxLabel);

        attachResultControls();
    }

    // Универсальный экран-подсказка: без выдуманных цен, с честным объяснением.
    function renderAdvice({ title, html, items, naItems, itemsLabel, note, maxLabel, parsed }) {
        updateHeader();
        const activeParsed = parsed || state.parsed;
        const safeItems = items || [];
        const safeNa = naItems || [];

        bodyEl.innerHTML =
            correctionNotice(activeParsed) +
            sourceNotice() +
            (title ? '<div class="finder-question__title">' + escapeHTML(title) + '</div>' : '') +
            '<div class="finder-advice-text">' + (html || '') + '</div>' +
            (safeItems.length ? (itemsLabel ? '<p class="finder-result__lead">' + escapeHTML(itemsLabel) + '</p>' : '') + itemsHTML(safeItems) : '') +
            naHTML(safeNa) +
            (note ? '<p class="finder-result__note">' + escapeHTML(note) + '</p>' : '') +
            actionsHTML(maxLabel);

        attachResultControls();
    }

    function renderNotFound(customLead) {
        updateHeader();
        const currentFn = () => renderNotFound(customLead);

        bodyEl.innerHTML = sourceNotice() +
            '<div class="finder-question__title">Точного совпадения в прайсе нет</div>' +
            '<div class="finder-result__notfound">' +
                escapeHTML(customLead || 'Попробуйте описать задачу другими словами или выбрать категорию ниже. Также можно позвонить мастеру — подскажем по телефону.') +
            '</div>' +
            '<div class="finder-options" id="finderNotFoundOptions"></div>' +
            actionsHTML();

        const optsEl = document.getElementById('finderNotFoundOptions');
        if (!optsEl) return;

        optsEl.innerHTML = '';
        const choices = [
            {
                label: 'Выбрать из категорий',
                hint: 'подушки, одеяла, шторы, одежда, молнии…',
                onClick: () => {
                    historyStack.push({
                        renderFn: currentFn,
                        step: state.step,
                        answers: state.answers.slice(),
                        query: state.rawQuery,
                        parsed: state.parsed
                    });
                    state.answers.push('Категории');
                    state.step++;
                    renderStartPicker();
                }
            },
            { label: 'Позвонить мастеру', hint: PHONE, onClick: () => { window.location.href = PHONE_HREF; } },
            { label: 'Написать в MAX', hint: 'можно прислать фото вещи', onClick: () => { window.open(MAX_URL, '_blank', 'noopener'); } }
        ];

        choices.forEach(ch => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'finder-option';
            btn.innerHTML = '<span>' + escapeHTML(ch.label) + '</span><span class="finder-option__hint">' + escapeHTML(ch.hint) + '</span>';
            btn.addEventListener('click', ch.onClick);
            optsEl.appendChild(btn);
        });

        attachResultControls();
    }

    // =========================================================
    // УНИВЕРСАЛЬНЫЕ ХЕЛПЕРЫ
    // =========================================================
    function parsedWith({ things = [], materials = [], actions = [], details = [], attrs = [] } = {}) {
        return {
            original: '', text: '', normalizedOriginal: '', tokens: [], corrections: [],
            things: new Set(things), materials: new Set(materials), actions: new Set(actions),
            details: new Set(details), attrs: new Set(attrs), unknownTokens: [],
            pillowSize: null, blanketSize: null, unsupportedIntent: false,
            customKnit: false, customSweater: false, correctedQuery: ''
        };
    }

    function renderStartPicker() {
        state.rawQuery = '';
        state.answers = [];
        state.step = 1;
        state.parsed = null;
        historyStack = [];

        const options = [
            {
                label: 'Брюки / джинсы',
                hint: 'укоротить, ушить, заменить молнию',
                next: () => askThingFirst(['pants', 'jeans'])
            },
            {
                label: 'Верхняя одежда',
                hint: 'куртки, пальто, кожаные изделия',
                next: () => askThingFirst(['jacket_any', 'palto', 'leather'])
            },
            {
                label: 'Платья, юбки, рубашки, пиджаки',
                hint: 'укоротить, ушить, подкладка',
                next: () => askThingFirst(['dress', 'skirt', 'shirt', 'suit'])
            },
            {
                label: 'Реставрация подушек',
                hint: 'только пух и перо',
                next: () => handlePillow(parsedWith({ things: ['pillow'] }), true)
            },
            {
                label: 'Реставрация одеял',
                hint: 'цены по размерам',
                next: () => handleBlanket(parsedWith({ things: ['blanket'] }))
            },
            {
                label: 'Шторы',
                hint: 'подшить, шторная лента',
                next: () => handleCurtain(parsedWith({ things: ['curtain'] }))
            },
            {
                label: 'Постельное бельё',
                hint: 'простыни, пододеяльники, комплекты',
                next: () => showBeddingItems(parsedWith({ things: ['bedding'] }))
            },
            {
                label: 'Молнии и фурнитура',
                hint: 'молнии, бегунки, пуговицы, петли',
                next: () => renderFurniturePicker()
            },
            {
                label: 'Свитера на заказ',
                hint: 'цена договорная, вяжем по меркам',
                next: () => renderSweatersInfo()
            }
        ];

        renderQuestion({
            title: 'Что вас интересует?',
            subtitle: 'Выберите категорию или введите свой запрос в строку поиска выше. Можно писать обычными словами: «дырка на кофте», «сломалась молния», «брюки жмут».',
            options
        });
    }

    function askThingFirst(things) {
        const options = things.map(id => ({
            label: THING_CHOICES[id] ? THING_CHOICES[id][0] : id,
            hint: THING_CHOICES[id] ? THING_CHOICES[id][1] : '',
            next: () => renderActionChoice(id)
        }));
        renderQuestion({ title: 'Уточните, с какой вещью работаем?', options });
    }

    function renderActionChoice(thingId) {
        if (thingId === 'sweater') { askSweaterIntent(); return; }
        const title = thingId === 'leather'
            ? 'Что нужно сделать с кожаным изделием?'
            : 'Что нужно сделать: ' + (THING_CHOICES[thingId] ? THING_CHOICES[thingId][0] : 'этой вещью') + '?';
        renderQuestion({
            title,
            subtitle: 'Выберите действие или посмотрите все услуги для этой вещи.',
            options: [
                { label: 'Укоротить', hint: 'низ / рукава', next: () => answerThingAction(thingId, 'shorten') },
                { label: 'Ушить / расставить', hint: 'изменить объём по фигуре', next: () => answerThingAction(thingId, 'resize') },
                { label: 'Заменить молнию', hint: 'если есть молния', next: () => answerThingAction(thingId, 'zipper') },
                { label: 'Заменить подкладку', hint: 'если есть подклад', next: () => answerThingAction(thingId, 'lining') },
                { label: 'Починить / дырка / шов', hint: 'ремонт', next: () => answerThingAction(thingId, 'repair') },
                { label: 'Показать все услуги', hint: 'весь список для этой вещи', next: () => showAllForThing(thingId) }
            ]
        });
    }

    function answerThingAction(thingId, action) {
        const pseudo = thingId === 'leather'
            ? parsedWith({ materials: ['leather'] })
            : parsedWith({ things: [thingId] });

        if (action === 'repair') { answerDamageForThing(thingId); return; }
        if (action === 'resize') { pseudo.actions.add('take_in'); pseudo.actions.add('let_out'); handleAlterations(pseudo, thingId); return; }
        if (action === 'zipper') { pseudo.actions.add('zipper'); handleZipper(pseudo, thingId); return; }
        if (action === 'lining') { pseudo.actions.add('replace_lining'); handleLining(pseudo, thingId); return; }
        if (action === 'shorten') { pseudo.actions.add('shorten'); handleAlterations(pseudo, thingId); }
    }

    function showAllForThing(thingId) {
        const criteria = thingId === 'leather'
            ? { materials: new Set(['leather']) }
            : { things: new Set([thingId]) };
        const res = finder.searchBoth(criteria);
        const label = thingId === 'leather'
            ? 'кожаным изделиям'
            : '«' + (THING_CHOICES[thingId] ? THING_CHOICES[thingId][0] : THING_CHOICES[thingId] || thingId) + '»';
        renderResults({
            lead: 'Все услуги из прайса по ' + label + ':',
            items: res.items,
            naItems: res.naItems,
            note: 'В списке есть и отдельные виды ремонта, и работы по изменению размера. Выберите нужное или уточните запрос.'
        });
    }

    function showAllForParsed(p, lead) {
        const res = finder.searchBoth({ materials: p.materials, things: p.things });
        renderResults({ lead: lead || 'Все подходящие услуги из прайса:', items: res.items, naItems: res.naItems });
    }

    // =========================================================
    // ГЛАВНЫЙ СТАРТ ПОДБОРА
    // =========================================================
    function startFlow() {
        const p = state.parsed = finder.analyze(state.rawQuery);
        if (!p.text) { renderStartPicker(); return; }

        // 1. Подушки, одеяла, шторы, постельное бельё — особые ветки.
        if (p.things.has('pillow')) { handlePillow(p); return; }
        if (p.things.has('blanket')) { handleBlanket(p); return; }
        if (p.actions.has('custom_knit')) { handleCustomKnitting(p); return; }
        if (p.things.has('curtain') || p.actions.has('curtain_tape') || p.actions.has('curtain_hem')) { handleCurtain(p); return; }
        if (p.things.has('bedding')) { showBeddingItems(p); return; }

        // 2. То, что в этом ателье не делают, важно сказать сразу и честно.
        if (p.things.has('bag')) { handleBag(p); return; }
        if (p.unsupportedIntent) { handleUnsupportedIntent(p); return; }
        if (p.materials.has('leather') && p.attrs.has('buttons') && p.things.has('jacket_any') &&
            (!p.actions.size || p.actions.has('zipper'))) {
            handleLeatherButtons(p);
            return;
        }
        if (p.things.has('scarf') || p.things.has('hat') || p.things.has('gloves') || p.things.has('shoes')) {
            handleUnsupportedThing(p);
            return;
        }

        // 3. Молнии и бегунки.
        if (p.actions.has('replace_runner')) { handleRunner(p); return; }
        if (p.actions.has('zipper')) { handleZipper(p); return; }

        // 4. Подкладка.
        if (p.actions.has('replace_lining')) { handleLining(p); return; }

        // 5. Кнопки и пуговицы, петли.
        if (p.actions.has('snap_button') || p.actions.has('sew_button')) { handleButtons(p); return; }
        if (p.actions.has('buttonhole')) { handleButtonhole(p); return; }

        // 6. Дырки, заплатки, штопка, швы, карманы, воротники.
        if (p.actions.has('repair')) { handleRepair(p); return; }

        // 7. Укоротить, ушить, расставить, удлинить.
        if (p.actions.has('shorten') || p.actions.has('take_in') || p.actions.has('let_out')) {
            handleAlterations(p);
            return;
        }

        // 8. Понятная вещь, но непонятное действие: «постирать куртку», «покрасить платье».
        if (p.unknownTokens.length && p.things.size) { handleUnknownIntent(p); return; }

        // 9. Есть только вещь: «кофта», «куртка», «платье».
        if (p.things.size) {
            if (p.things.has('sweater')) { askSweaterIntent(); return; }
            if (p.materials.has('leather')) { renderActionChoice('leather'); return; }
            const main = chooseMainThing(p);
            if (main) {
                if (main === 'furcoat') { handleUnsupportedThing(p); return; }
                const map = { down_jacket: 'jacket_any', windbreaker: 'jacket_any', raincoat: 'palto' };
                renderActionChoice(map[main] || main);
                return;
            }
        }

        // 10. Свободный поиск по значимым словам.
        const freeItems = finder.freeSearch(p);
        if (freeItems.length) {
            renderResults({
                lead: 'Вот что удалось найти по вашему запросу:',
                items: freeItems,
                note: 'Если это не совсем то, уточните задачу или позвоните мастеру.'
            });
            return;
        }

        renderNotFound();
    }

    function chooseMainThing(p) {
        const priority = ['jeans', 'pants', 'skirt', 'dress', 'shirt', 'suit', 'palto', 'raincoat', 'furcoat', 'jacket_any', 'down_jacket', 'windbreaker', 'sweater', 'tshirt'];
        for (const id of priority) if (p.things.has(id)) return id;
        return null;
    }

    // =========================================================
    // ПОДУШКИ, ОДЕЯЛА, ШТОРЫ, БЕЛЬЁ, СВИТЕРА
    // =========================================================
    function isSyntheticPillow(p) {
        return /синтет|синтепон|синтепух|холло|холо|искусств|шарик|пенополистирол/.test(p.text || '');
    }

    function handlePillow(p, forceNatural) {
        if (!forceNatural && isSyntheticPillow(p)) {
            renderQuestion({
                title: 'Синтетические подушки мы не реставрируем',
                subtitle: 'Мы работаем только с пуховыми и перьевыми подушками — синтепон, холлофайбер и другие синтетические наполнители не подходят под нашу технологию.',
                options: [
                    { label: 'У меня пуховая / перьевая подушка', next: () => handlePillow(parsedWith({ things: ['pillow'] }), true) },
                    { label: 'Посмотреть другие услуги', next: () => renderStartPicker() }
                ]
            });
            return;
        }

        const items = finder.itemsOfCategory('реставрация подушек');
        if (!items.length) { renderNotFound('Не удалось найти цены на подушки. Позвоните нам — подскажем.'); return; }

        if (p.pillowSize) {
            const found = items.filter(it => Engine.sameSize(p.pillowSize, it.size));
            if (found.length) {
                renderResults({
                    lead: 'Нашли размер ' + sizeLabel(found[0].size) + ':',
                    items: found,
                    note: 'Чистим только пуховые и перьевые подушки. Если размер нестандартный — позвоните, уточним.'
                });
            } else {
                renderResults({
                    lead: 'Размера ' + sizeLabel(p.pillowSize) + ' в прайсе нет. Вот доступные размеры — если вашего нет, размер нестандартный, уточните у мастера:',
                    items,
                    note: 'Чистим только пуховые и перьевые подушки.'
                });
            }
            return;
        }

        const options = items.map(it => ({
            label: sizeLabel(it.size) || it.name,
            hint: formatPrice(it.price),
            next: () => renderResults({
                lead: 'Стоимость реставрации подушки:',
                items: [it],
                note: 'Чистим только пуховые и перьевые подушки. Если размер нестандартный — позвоните, уточним.'
            })
        }));
        options.push({
            label: 'Не знаю размер / другой',
            hint: 'покажем все цены',
            next: () => renderResults({
                lead: 'Цены на реставрацию подушек по размерам:',
                items,
                note: 'Чистим только пуховые и перьевые подушки. Если размер нестандартный — позвоните.'
            })
        });
        renderQuestion({
            title: 'Какого размера подушка?',
            subtitle: 'Выберите размер — покажем цену из прайса. Цены на реставрацию пуховых и перьевых подушек.',
            options
        });
    }

    function handleBlanket(p) {
        const items = finder.itemsOfCategory('реставрация одеял');
        if (!items.length) { renderNotFound('Цены на реставрацию одеял сейчас не загрузились. Позвоните нам — подскажем.'); return; }

        if (p.blanketSize) {
            const found = items.filter(it => Engine.sameSize(p.blanketSize, it.size));
            if (found.length) {
                renderResults({
                    lead: 'Нашли одеяло ' + sizeLabel(found[0].size) + ':',
                    items: found,
                    note: 'Цена указана за реставрацию одеяла этого размера. Если размер нестандартный — позвоните, уточним.'
                });
            } else {
                renderResults({
                    lead: 'Размера ' + sizeLabel(p.blanketSize) + ' в прайсе нет. Вот доступные размеры — если вашего нет, уточните у мастера:',
                    items,
                    note: 'Если размер одеяла нестандартный, мастер оценит работу после осмотра.'
                });
            }
            return;
        }

        const options = items.map(it => ({
            label: sizeLabel(it.size) || it.name,
            hint: formatPrice(it.price),
            next: () => renderResults({
                lead: 'Стоимость реставрации одеяла:',
                items: [it],
                note: 'Цена указана для одеяла этого размера.'
            })
        }));
        options.push({
            label: 'Не знаю размер / все размеры',
            hint: 'покажем цены по размерам',
            next: () => renderResults({
                lead: 'Цены на реставрацию одеял по размерам:',
                items,
                note: 'Если размер нестандартный — позвоните, уточним.'
            })
        });
        renderQuestion({
            title: 'Какого размера одеяло?',
            subtitle: 'Выберите размер (в сантиметрах) — покажем цену из прайса.',
            options
        });
    }

    function handleCurtain(p) {
        const items = finder.itemsOfCategory('шторы');
        if (!items.length) { renderNotFound('Цены на шторы сейчас не загрузились. Позвоните нам — подскажем.'); return; }

        const wantsTape = p.details.has('ribbon') || /лент|шторн/.test(p.text) && /лент/.test(p.text);
        if (wantsTape) {
            const tape = finder.search({ things: new Set(['curtain']), actions: new Set(['curtain_tape']) }).items;
            renderResults({ lead: 'Шторная лента продаётся по метрам:', items: tape });
            return;
        }

        const widthRanges = [
            { prefix: 'от 1 до 3', label: 'От 1 до 3 метров', hint: 'небольшое окно' },
            { prefix: 'от 3 до 6', label: 'От 3 до 6 метров', hint: 'стандартное окно' },
            { prefix: 'от 6 до 10', label: 'От 6 до 10 метров', hint: 'большое окно / несколько полотен' }
        ];
        const options = widthRanges.map(range => ({
            label: range.label,
            hint: range.hint,
            next: () => runFinderSearch({
                things: new Set(['curtain']),
                actions: new Set(['curtain_hem']),
                namePrefixes: [range.prefix]
            }, 'Стоимость подшива шторы по длине:')
        }));
        options.push({
            label: 'Нужна только шторная лента',
            hint: 'узкая или широкая',
            next: () => runFinderSearch({ things: new Set(['curtain']), actions: new Set(['curtain_tape']) }, 'Шторная лента:')
        });
        options.push({
            label: 'Не знаю точно / подскажите',
            hint: 'покажем все цены на шторы',
            next: () => renderResults({ lead: 'Цены на услуги со шторами:', items })
        });

        renderQuestion({
            title: 'Какая ширина шторы (по длине карниза / полотна)?',
            subtitle: 'Выберите примерный метраж. Цены ниже — на подшив/укорачивание штор; шторная лента считается отдельно за метр.',
            options
        });
    }

    function runFinderSearch(criteria, lead) {
        let items = finder.search(criteria).items;
        if (criteria.namePrefixes && criteria.namePrefixes.length) {
            items = items.filter(it => criteria.namePrefixes.some(prefix => it.nameNorm.includes(prefix)));
        }
        if (!items.length) { renderNotFound(); return; }
        renderResults({ lead, items });
    }

    function showBeddingItems(p) {
        // Если человек назвал конкретное изделие («наволочка»), не показываем
        // весь список белья, а находим подходящие позиции.
        let items = [];
        if (p && p.tokens && p.tokens.length) {
            const specific = finder.freeSearch(p).filter(it => it.categoryTitle === 'Пошив постельного белья');
            if (specific.length) items = specific;
        }
        if (!items.length) items = finder.itemsOfCategory('постельное бельё');
        if (!items.length) { renderNotFound(); return; }
        renderResults({
            lead: 'Пошив постельного белья — подходящие позиции:',
            items,
            note: 'Цены за пошив. Для комплектов и некоторых изделий цена договорная — мастер назовёт её после уточнения ткани и размеров.'
        });
    }

    function renderSweatersInfo() {
        updateHeader();
        bodyEl.innerHTML =
            '<p class="finder-result__lead">Свитера на заказ — вяжем любой цвет, фасон и размер, в том числе по вашим меркам и в стиле свитера Бодрова из фильма «Брат».</p>' +
            '<p class="finder-result__lead">Цена договорная: зависит от сложности, выбранной пряжи и размера. Точную стоимость мастер назовёт после обсуждения заказа.</p>' +
            '<div class="finder-result__actions">' +
                '<a href="' + MAX_URL + '" target="_blank" rel="noopener noreferrer" class="btn btn--primary">Написать в MAX</a>' +
                '<a href="https://vk.ru/hsiye" target="_blank" rel="noopener noreferrer" class="btn btn--secondary">ВКонтакте</a>' +
                '<button type="button" class="btn btn--secondary" id="finderNewSearchBtn">Новый поиск</button>' +
            '</div>';
        attachResultControls();
    }

    function askSweaterIntent() {
        renderQuestion({
            title: 'Что нужно сделать со свитером или кофтой?',
            subtitle: 'Можно заказать новый свитер (в том числе по вашим меркам) или отремонтировать существующий.',
            options: [
                { label: 'Заказать новый свитер на заказ', hint: 'любой цвет, фасон, размер; цена договорная', next: () => renderSweatersInfo() },
                { label: 'Починить / зашить дырку / укоротить существующий', hint: 'ремонт трикотажа', next: () => renderKnitwearHoleHelp() },
                { label: 'Показать все услуги по трикотажу', hint: 'укоротить, ушить', next: () => showAllForParsed({ materials: new Set(['knit']), things: new Set() }, 'Услуги из категории «Трикотаж»:') }
            ]
        });
    }

    function handleCustomKnitting(p) {
        if (p.things.has('sweater') || !p.things.size) { renderSweatersInfo(); return; }
        const thingWord = Array.from(p.things).map(id => Engine.THING_LABELS[id] || id).join(', ').toLowerCase();
        renderAdvice({
            title: 'Вязание на заказ',
            html: '<p>Вы хотите связать ' + escapeHTML(thingWord) + '. В прайсе точной цены на это нет, но на сайте указано: «Вяжем и многое другое — уточняйте у мастера».</p>' +
                '<p>Мастер вяжет свитера на заказ: любой цвет, фасон и размер, в том числе по вашим меркам. Напишите или позвоните, чтобы обсудить другую вязаную вещь и стоимость.</p>'
        });
    }

    // =========================================================
    // МОЛНИИ, ПОДКЛАДКА, КНОПКИ, ПУГОВИЦЫ, ПЕТЛИ
    // =========================================================
    function renderFurniturePicker() {
        renderQuestion({
            title: 'Что нужно сделать с фурнитурой?',
            subtitle: 'Молнии, бегунки, кнопки, пуговицы и петли. Если сомневаетесь — выберите «Все услуги категории».',
            options: [
                { label: 'Заменить молнию', hint: 'на одежде', next: () => { const p = parsedWith({ actions: ['zipper'] }); handleZipper(p); } },
                { label: 'Заменить бегунок («собачку»)', hint: 'сломалась застёжка-молния', next: () => handleRunner(parsedWith({ actions: ['replace_runner'] })) },
                { label: 'Пришить пуговицу', hint: 'или подобрать новую', next: () => handleButtons(parsedWith({ actions: ['sew_button'], details: ['buttons'] })) },
                { label: 'Кнопки', hint: 'подскажем честно', next: () => handleButtons(parsedWith({ actions: ['snap_button'], details: ['buttons'] })) },
                { label: 'Изготовить петлю', hint: 'навесная, выточная, на рубашке', next: () => handleButtonhole(parsedWith({ actions: ['buttonhole'], details: ['buttonhole'] })) },
                { label: 'Показать все услуги категории', hint: 'молнии, бегунки, кнопки, пуговицы', next: () => renderResults({ lead: 'Все услуги из раздела «Молнии, бегунки, кнопки, пуговицы»:', items: finder.itemsOfCategory('молнии') }) }
            ]
        });
    }

    function handleRunner(p) {
        const res = finder.searchBoth({ actions: new Set(['replace_runner']) });
        renderResults({
            lead: 'Замена бегунка («собачки») на молнии:',
            items: res.items,
            naItems: res.naItems,
            note: 'Размер бегунка подбирается по молнии: в прайсе есть варианты 3-ка, 5-ка, 7-ка и 8-ка. Точный размер мастер определит при осмотре.'
        });
    }

    function handleZipper(p, pseudoThing) {
        const actions = p.actions.size ? p.actions : new Set(['zipper']);
        const runnerOnly = actions.has('replace_runner') && !actions.has('zipper');
        if (runnerOnly) { handleRunner(p); return; }

        const things = pseudoThing === 'leather' ? new Set() : p.things;
        const materials = pseudoThing === 'leather' ? new Set(['leather']) : p.materials;
        const attrs = p.attrs;
        const res = finder.searchBoth({
            things,
            materials,
            actions: new Set(['zipper']),
            attrs,
            details: new Set()
        });

        if (res.items.length || res.naItems.length) {
            let lead = 'Замена молнии — подходящие цены из прайса:';
            let note = '';
            if (!things.size && !materials.size && !attrs.size) {
                lead = 'Цена замены молнии зависит от изделия, ткани и утеплителя. Вот подходящие варианты из прайса:';
                note = 'Чтобы сузить список, напишите, на какой вещи менять молнию: «на куртке», «на джинсах», «на кожаной куртке», «на пуховике».';
            } else if (things.has('jacket_any') && !materials.has('leather')) {
                note = 'Если куртка кожаная, укажите «кожаная куртка» — для кожи в прайсе отдельные цены.';
            } else if (things.has('down_jacket')) {
                note = 'Цена зависит от утеплителя и наличия кнопок. Если на пуховике кнопки — подойдёт вариант «с кнопками».';
            } else if (materials.has('leather')) {
                note = res.naItems.length ? 'Обратите внимание: для кожаной куртки с кнопками в прайсе указано «Не делаем».' : 'Если на вашей кожаной куртке есть кнопки, уточните это: такой вариант в прайсе отмечен «Не делаем».';
            }
            renderResults({ lead, items: res.items, naItems: res.naItems, note, parsed: p });
            return;
        }

        if (p.things.has('palto') || p.things.has('coat_any') || p.things.has('furcoat')) {
            const outerTitle = p.things.has('palto') ? 'Замена молнии на пальто' : 'Замена молнии на верхней одежде';
            const outerComparison = p.things.has('palto') ? 'пальто' : 'вашей вещи';
            const outerMissing = p.things.has('palto')
                ? 'Отдельной строки «замена молнии на пальто» в прайсе нет'
                : 'Отдельной строки на замену молнии для этой верхней одежды в прайсе нет';
            const related = finder.search({ actions: new Set(['zipper']), things: new Set(['jacket_any']) }).items;
            renderAdvice({
                title: outerTitle,
                html: '<p>' + outerMissing + ' — мастер оценит работу после осмотра. Это не значит, что вам откажут.</p>' +
                    '<p>Для ориентира ниже — цены на замену молнии на куртках. Это <strong>не цена для ' + outerComparison + '</strong>.</p>',
                itemsLabel: 'Цены для курток (только для ориентира):',
                items: related,
                note: 'Позвоните или пришлите фото пальто в MAX — мастер скажет, возможна ли замена и сколько она будет стоить.',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: p
            });
            return;
        }

        renderAdvice({
            title: 'Точной цены на замену молнии для этой вещи в прайсе нет',
            html: '<p>Мы не нашли отдельную строку для вашего случая. Возможно, мастер возьмётся за работу после осмотра.</p>' +
                '<p>Опишите вещь точнее или пришлите фото в MAX: подскажем, какой вариант из прайса может подойти.</p>',
            maxLabel: 'Написать в MAX (можно фото)',
            parsed: p
        });
    }

    function handleLining(p, pseudoThing) {
        const things = pseudoThing === 'leather' ? new Set() : p.things;
        const materials = pseudoThing === 'leather' ? new Set(['leather']) : p.materials;
        const res = finder.searchBoth({ things, materials, actions: new Set(['replace_lining']) });

        if (res.items.length || res.naItems.length) {
            renderResults({
                lead: 'Замена подкладки — подходящие цены из прайса:',
                items: res.items,
                naItems: res.naItems,
                note: p.things.has('jacket_any') && !p.materials.has('leather')
                    ? 'Для кожаной куртки — 1 000–1 500 ₽. Точная цена для вашей куртки — после осмотра.'
                    : '',
                parsed: p
            });
            return;
        }

        const related = finder.search({ actions: new Set(['replace_lining']) }).items;
        if (things.has('jacket_any') && !materials.has('leather')) {
            renderAdvice({
                title: 'Замена подкладки в куртке',
                html: '<p>Для обычной (не кожаной) куртки отдельной строки «заменить подкладку» в прайсе нет. Если речь о кожаной куртке, укажите «кожаная» — для неё цена есть.</p>' +
                    '<p>Ниже — цены на замену подкладки для других изделий. Это <strong>ориентиры, а не точная цена вашей куртки</strong>.</p>',
                itemsLabel: 'Для других изделий из прайса:',
                items: related,
                note: 'Возможность замены подкладки именно в вашей куртке и итоговую цену мастер подтвердит после осмотра.',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: p
            });
            return;
        }

        renderAdvice({
            title: 'Точной цены на замену подкладки для этой вещи в прайсе нет',
            html: '<p>Мы не нашли отдельную строку для вашего случая. Возможно, мастер возьмётся за работу после осмотра.</p>' +
                '<p>Ниже — цены на замену подкладки для других изделий. Это ориентиры, а не цена вашей вещи.</p>',
            itemsLabel: 'Для других изделий из прайса:',
            items: related,
            maxLabel: 'Написать в MAX (можно фото)',
            parsed: p
        });
    }

    function handleButtons(p) {
        const wantsSnap = p.actions.has('snap_button');
        const wantsSew = p.actions.has('sew_button');

        if (wantsSnap && !wantsSew) {
            const res = finder.searchBoth({ actions: new Set(['snap_button']), details: new Set(['buttons']) });
            renderResults({
                lead: 'К сожалению, кнопки мы не меняем и не пришиваем — в прайсе эта услуга отмечена «Не делаем».',
                items: [],
                naItems: res.naItems,
                note: 'Если у вас оторвалась пуговица — напишите «пуговица»: для неё в прайсе есть подходящие услуги. Если речь о молнии на куртке с кнопками, уточните запрос: «заменить молнию на куртке с кнопками».'
            });
            return;
        }

        const res = finder.searchBoth({
            things: p.things, materials: p.materials,
            actions: new Set(wantsSnap ? ['snap_button', 'sew_button'] : ['sew_button']),
            details: new Set(['buttons'])
        });
        if (res.items.length || res.naItems.length) {
            const onlySew = !wantsSnap;
            renderResults({
                lead: onlySew ? 'Пуговицы — подходящие цены из прайса:' : 'Пуговицы и кнопки — что есть в прайсе:',
                items: res.items,
                naItems: res.naItems,
                note: onlySew ? 'Цена зависит от вида пуговицы и изделия. Если пуговица оторвалась, её обычно пришивают заново; точную цену мастер назовёт после осмотра.' : ''
            });
            return;
        }
        renderNotFound('Не удалось подобрать услугу по кнопкам или пуговицам. Позвоните мастеру — подскажем.');
    }

    function handleButtonhole(p) {
        const res = finder.searchBoth({ actions: new Set(['buttonhole']), details: new Set(['buttonhole']) });
        if (res.items.length || res.naItems.length) {
            renderResults({
                lead: 'Изготовление и обработка петель — подходящие цены из прайса:',
                items: res.items,
                naItems: res.naItems,
                note: 'Цена зависит от вида петли и изделия. Если нужна петля на конкретной вещи, напишите, на какой именно.'
            });
        } else {
            renderNotFound();
        }
    }

    function handleLeatherButtons(p) {
        renderAdvice({
            title: 'Кожаная куртка с кнопками',
            html: '<p>В прайсе для позиции <strong>«Кожаная куртка с кнопками»</strong> прямо указано: <strong>«Не делаем»</strong>.</p>' +
                '<p>Мы не будем подбирать вам цену на замену молнии или другую работу для такой куртки, чтобы не ввести в заблуждение. Если кнопок нет — напишите «кожаная куртка» без уточнения про кнопки. Если сомневаетесь, пришлите фото мастеру: он подскажет, можно ли чем-то помочь.</p>',
            maxLabel: 'Написать в MAX (можно фото)',
            parsed: p
        });
    }

    // =========================================================
    // ДЫРКИ, ЗАПЛАТКИ, ШТОПКА, ШВЫ, КАРМАНЫ, ВОРОТНИКИ
    // =========================================================
    function handleRepair(p) {
        // Карман и воротник — отдельные услуги, понятные из запроса.
        if (p.details.has('pocket')) {
            let res = finder.searchBoth({ things: p.things, materials: p.materials, actions: new Set(['repair']), details: new Set(['pocket']) });
            if (!res.items.length && !res.naItems.length) {
                res = finder.searchBoth({ actions: new Set(['repair']), details: new Set(['pocket']) });
                renderAdvice({
                    title: 'Ремонт кармана',
                    html: '<p>Для этой вещи отдельной цены на ремонт кармана в прайсе нет. Вот услуги по карманам для других изделий — это ориентиры, а не точная цена вашей вещи.</p>',
                    itemsLabel: 'Услуги по карманам из прайса:',
                    items: res.items,
                    naItems: res.naItems,
                    note: 'Точную цену для вашей вещи мастер назовёт после осмотра.',
                    maxLabel: 'Написать в MAX (можно фото)',
                    parsed: p
                });
            } else {
                renderResults({
                    lead: 'Ремонт кармана — подходящие услуги из прайса:',
                    items: res.items,
                    naItems: res.naItems,
                    note: 'Цена указана за один карман. Если карман порвался по шву или износилась мешковина — мастер определит нужный ремонт после осмотра.',
                    maxLabel: 'Написать в MAX (можно фото)',
                    parsed: p
                });
            }
            return;
        }

        if (p.details.has('collar')) {
            let res = finder.searchBoth({ things: p.things, materials: p.materials, actions: new Set(['repair']), details: new Set(['collar']) });
            if (!res.items.length && !res.naItems.length) {
                res = finder.searchBoth({ actions: new Set(['repair']), details: new Set(['collar']) });
                renderAdvice({
                    title: 'Ремонт воротника',
                    html: '<p>Для этой вещи отдельной цены на ремонт воротника в прайсе нет. Вот услуги по воротнику для других изделий — это ориентиры, а не точная цена вашей вещи.</p>',
                    itemsLabel: 'Услуги по воротнику из прайса:',
                    items: res.items,
                    naItems: res.naItems,
                    note: 'Точную цену для вашей вещи мастер назовёт после осмотра.',
                    maxLabel: 'Написать в MAX (можно фото)',
                    parsed: p
                });
            } else {
                renderResults({
                    lead: 'Ремонт воротника — подходящие услуги из прайса:',
                    items: res.items,
                    naItems: res.naItems,
                    note: 'Если воротник можно перелицевать — это отдельная услуга. Способ ремонта мастер определит после осмотра.',
                    maxLabel: 'Написать в MAX (можно фото)',
                    parsed: p
                });
            }
            return;
        }

        // Без указания вещи: сначала объясняем варианты, потом спрашиваем, где беда.
        if (!p.things.size && !p.materials.has('leather')) {
            renderDamageGuide();
            return;
        }

        const main = chooseMainThing(p);
        if (p.materials.has('leather')) { answerDamageForThing('leather', p); return; }
        if (main) { answerDamageForThing(main, p); return; }
        renderDamageGuide();
    }

    function renderDamageGuide() {
        renderQuestion({
            title: 'Дырка, заплатка или разошедшийся шов — где проблема?',
            subtitle: 'При небольшой дырке обычно помогают штопка или штуковка, на заметной — декоративная штопка или аппликация (заплатка). Выберите вещь — подскажу, что есть в прайсе именно для неё, а где точную цену мастер назовёт после осмотра.',
            options: [
                { label: 'Джинсы', hint: 'дырка, протёртость, шов, штопка, заплатка', next: () => answerDamageForThing('jeans') },
                { label: 'Брюки', hint: 'дырка, шов, заплатка', next: () => answerDamageForThing('pants') },
                { label: 'Кофта / свитер / футболка / трикотаж', hint: 'дырка, штопка, растянулось', next: () => renderKnitwearHoleHelp() },
                { label: 'Кожаное изделие (куртка, юбка, брюки)', hint: 'порез, дырка, шов', next: () => answerDamageForThing('leather') },
                { label: 'Куртка / пальто / пуховик', hint: 'дырка, шов, ткань', next: () => answerDamageForThing('coat') },
                { label: 'Рубашка / платье / пиджак / юбка', hint: 'шов, дырка, заплатка', next: () => answerDamageForThing('other') }
            ]
        });
    }

    function answerDamageForThing(thingId, p) {
        const active = p || parsedWith({ things: thingId === 'leather' || thingId === 'coat' || thingId === 'other' ? [] : [thingId] });

        if (thingId === 'jeans') {
            const res = finder.searchBoth({ things: new Set(['jeans']), actions: new Set(['repair']) });
            renderResults({
                lead: 'Дырка, протёртость или разошедшийся шов на джинсах — подходящие услуги из прайса:',
                items: res.items,
                naItems: res.naItems,
                note: 'Небольшую дырку обычно штопают или делают штуковку. Если дырка заметная — подойдёт декоративная штопка. Точный способ и цену мастер подтвердит после осмотра.',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: active
            });
            return;
        }

        if (thingId === 'pants') {
            const reference = finder.search({ things: new Set(['jeans']), actions: new Set(['repair']) }).items;
            renderAdvice({
                title: 'Дырка, протёртость или шов на брюках',
                html: '<p>Для брюк отдельной строки «зашить дырку / заплатка» в прайсе нет. Мастер оценит возможность ремонта после осмотра: небольшую дырку обычно штопают, заметную — декорируют заплаткой или аппликацией.</p>' +
                    '<p>Ниже — цены на похожий ремонт джинсов. Это <strong>ориентир, а не цена для ваших брюк</strong>.</p>',
                itemsLabel: 'Ориентиры по джинсам из прайса:',
                items: reference,
                note: 'Точную цену для ваших брюк мастер назовёт после осмотра.',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: active
            });
            return;
        }

        if (thingId === 'leather') {
            const all = finder.search({ materials: new Set(['leather']), actions: new Set(['repair']) }).items;
            const items = all.filter(it => !it.details.has('pocket') && !it.details.has('collar'));
            renderAdvice({
                title: 'Дырка или порез на кожаной вещи',
                html: '<p>Для повреждённого участка на коже в прайсе есть отдельная услуга. Мастер осмотрит вещь и скажет, можно ли заклеить участок или потребуется другой ремонт.</p>' +
                    '<p>Если речь о кармане или воротнике — напишите «карман» или «воротник»: для них в прайсе отдельные цены. Если разошёлся шов — стоимость мастер назовёт после осмотра.</p>',
                itemsLabel: 'Подходящая услуга из прайса:',
                items,
                note: 'Цена указана за участок. Точная возможность ремонта — после осмотра изделия.',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: active
            });
            return;
        }

        if (thingId === 'coat' || active.things.has('jacket_any') || active.things.has('down_jacket') ||
            active.things.has('windbreaker') || active.things.has('palto') || active.things.has('raincoat') || active.things.has('furcoat')) {
            renderAdvice({
                title: 'Дырка или ремонт на куртке, пальто или пуховике',
                html: '<p>В прайсе нет отдельной строки «зашить дырку / поставить заплатку» для обычной куртки или пальто. Это не значит, что вам откажут: способ зависит от ткани и размера повреждения.</p>' +
                    '<p><strong>Что можно обсудить с мастером:</strong></p>' +
                    '<ul class="finder-advice__list">' +
                        '<li>незаметная штопка или восстановление шва;</li>' +
                        '<li>декоративная заплатка или аппликация, если дырка заметная;</li>' +
                        '<li>для пуховика — возможность ремонта прокола или разрыва ткани;</li>' +
                        '<li>если повреждена подкладка — её можно заменить (цена зависит от изделия).</li>' +
                    '</ul>' +
                    '<p>Если проблема не в дырке, а в кармане или воротнике — напишите точнее, и мы подберём отдельную цену из прайса.</p>',
                note: 'Возможность и стоимость ремонта мастер подтвердит после осмотра изделия.',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: active
            });
            return;
        }

        if (thingId === 'sweater' || thingId === 'tshirt' || active.things.has('sweater') || active.things.has('tshirt') || thingId === 'other') {
            if (thingId !== 'other') { renderKnitwearHoleHelp(active); return; }
        }

        if (active.actions && active.actions.has('seam')) {
            renderAdvice({
                title: 'Разошёлся шов — точной цены для этой вещи в прайсе нет',
                html: '<p>В прайсе нет отдельной строки на восстановление шва для этой вещи. Это не значит, что ремонт невозможен: мастер оценит ткань и повреждение после осмотра.</p>' +
                    '<p>Если это джинсы — для них есть услуги «Восстановить шов» и «Восстановить отделочный шов» (150–450 ₽). Для кофты, свитера или трикотажа откройте подсказку по трикотажу: там есть возможные способы ремонта.</p>',
                note: 'Стоимость восстановления шва именно для вашей вещи мастер назовёт после осмотра.',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: active
            });
            return;
        }

        renderAdvice({
            title: 'Дырка, заплатка или ремонт на этой вещи',
            html: '<p>В прайсе нет отдельной строки для ремонта дырки или установки заплатки на этой вещи. Способ зависит от ткани, размера повреждения и того, какой нужен результат — незаметный ремонт или декоративная заплатка.</p>' +
                '<p>Мастер оценит возможность после осмотра и скажет, можно ли сделать незаметный ремонт или лучше подойдёт декоративная заплатка.</p>',
            note: 'Мы не указываем цену наугад: точная стоимость — после осмотра изделия.',
            maxLabel: 'Написать в MAX (можно фото)',
            parsed: active
        });
    }

    function renderKnitwearHoleHelp(p) {
        const reference = finder.search({ things: new Set(['jeans']), actions: new Set(['repair']) }).items;
        const active = p || state.parsed;
        renderAdvice({
            title: 'Дырка, заплатка или ремонт на кофте, свитере или трикотаже',
            html: '<p>Для трикотажа и вязаных вещей в прайсе нет отдельной строки «зашить дырку / заплатка». Цена и способ зависят от ткани, размера повреждения и выбранного решения — мастер оценит после осмотра.</p>' +
                '<p><strong>Что обычно возможно:</strong></p>' +
                '<ul class="finder-advice__list">' +
                    '<li><strong>штопка или штуковка</strong> — незаметное восстановление полотна на небольшой дырке;</li>' +
                    '<li><strong>декоративная штопка</strong> — если дырка заметная, её обыгрывают как элемент;</li>' +
                    '<li><strong>аппликация или заплатка</strong> — поставить на заметное место, подобрать ткань или готовую нашивку;</li>' +
                    '<li><strong>восстановление шва</strong> — если ткань цела, а разошёлся шов;</li>' +
                    '<li>если свитер связан вручную — можно обсудить перевязку; если вещь не спасти — можно связать новый свитер на заказ.</li>' +
                '</ul>' +
                '<p>Ниже — ближайшие ориентиры из прайса: цены на ремонт <strong>джинсов</strong>. Это не цена для вашей кофты, а только ориентир по стоимости похожих работ.</p>',
            itemsLabel: 'Ориентиры по джинсам (не для трикотажа):',
            items: reference,
            note: 'Чтобы мастер точнее оценил вашу вещь, пришлите фото дырки в MAX или покажите изделие при осмотре.',
            maxLabel: 'Написать в MAX (можно фото)',
            parsed: active
        });
    }

    // =========================================================
    // УКОРОТИТЬ, УШИТЬ, РАССТАВИТЬ
    // =========================================================
    function handleAlterations(p, pseudoThing) {
        const actionIds = Array.from(p.actions).filter(a => ['shorten', 'take_in', 'let_out'].includes(a));
        if (!actionIds.length) return;

        const things = pseudoThing === 'leather' ? new Set() : p.things;
        const materials = pseudoThing === 'leather' ? new Set(['leather']) : p.materials;
        const relevantDetails = new Set(Array.from(p.details).filter(x => ['sleeve', 'hem', 'cuff', 'slit', 'tape'].includes(x)));
        const res = finder.searchBoth({ things, materials, actions: new Set(actionIds), details: relevantDetails, attrs: p.attrs });
        const onlyShorten = actionIds.includes('shorten') && !actionIds.includes('take_in') && !actionIds.includes('let_out');

        if (res.items.length || res.naItems.length) {
            let lead = 'Подходящие услуги из прайса:';
            let note = '';
            if (onlyShorten && actionsDistinctGarment(p, 'palto')) {
                lead = 'Укоротить пальто можно по низу или по рукавам — цена зависит от места работы:';
            } else if (onlyShorten && actionsDistinctGarment(p, 'sweater') && !p.details.has('sleeve')) {
                lead = 'Отдельной цены на укорачивание низа свитера или кофты в прайсе нет. Если нужно укоротить рукава, есть такая позиция:';
                note = 'Это цена на укорачивание рукавов трикотажа, а не на укорачивание низа свитера. Для вашей вещи точную цену мастер назовёт после осмотра.';
            } else if (onlyShorten) {
                lead = 'Подходящие цены на укорачивание:';
            } else if (actionIds.includes('let_out') && (things.has('pants') || things.has('jeans') || things.has('skirt'))) {
                lead = 'Если вещь жмёт или стала мала, в прайсе есть варианты изменить объём:';
            } else if (actionsDistinctGarment({ ...p, things }, 'sweater')) {
                lead = 'Подходящие услуги по свитерам и трикотажу из прайса:';
                note = 'Если в списке нет нужной операции, напишите точнее: например, «укоротить рукава свитера».';
            } else {
                lead = actionIds.includes('take_in') && actionIds.includes('let_out')
                    ? 'Ушить или расставить — подходящие услуги из прайса:'
                    : 'Подходящие услуги из прайса:';
            }

            if (!note && onlyShorten && p.attrs.has('with_zipper')) note = 'Выбрана услуга для изделия с молнией.';
            if (!note && p.things.has('shirt') && p.details.has('sleeve')) note = 'Если у рубашки манжеты, подойдёт вариант «с манжетом»; если нет — мастер подберёт способ после осмотра.';

            renderResults({ lead, items: res.items, naItems: res.naItems, note, maxLabel: maxLabelForAction(actionIds), parsed: p });
            return;
        }

        // Нет точной строки — объясняем, что именно отсутствует, и не подсовываем чужие цены.
        if (things.has('jacket_any') || things.has('down_jacket') || things.has('windbreaker')) {
            const related = finder.search({ materials: new Set(['leather']), actions: new Set(actionIds) }).items
                .filter(it => it.things.has('jacket_any'));
            renderAdvice({
                title: 'Изменение размера куртки',
                html: '<p>В прайсе нет отдельной строки для этой операции с обычной курткой или пуховиком. Мастер оценит возможность после осмотра.</p>' +
                    '<p>Для кожаных курток цены есть. Если ваша куртка кожаная, укажите это в запросе. Ниже — ориентиры по коже, они <strong>не являются ценой для вашей куртки</strong>.</p>',
                itemsLabel: 'Цены для кожаных изделий (ориентир):',
                items: related,
                note: 'Возможность ушить или укоротить обычную куртку/пуховик мастер подтвердит после осмотра.',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: p
            });
            return;
        }

        if (actionsDistinctGarment({ ...p, things }, 'sweater')) {
            renderAdvice({
                title: 'Ушить свитер или кофту',
                html: '<p>Отдельной строки «ушить свитер / кофту» в прайсе нет. Способ зависит от вязки и посадки, поэтому мастер оценит вещь после осмотра.</p>' +
                    '<p>Если свитер растянулся, можно обсудить ушивание или перевязку. Если нужен новый — мы вяжем свитера на заказ.</p>',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: p
            });
            return;
        }

        if (p.things.has('tshirt')) {
            renderAdvice({
                title: 'Ушить футболку или майку',
                html: '<p>Отдельной строки «ушить футболку / майку» в прайсе нет. Для укорачивания длина есть отдельная цена, а возможность и стоимость ушивания по фигуре мастер оценит после осмотра.</p>',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: p
            });
            return;
        }

        if (things.has('jeans') && actionIds.includes('let_out')) {
            renderAdvice({
                title: 'Джинсы жмут или стали малы',
                html: '<p>В прайсе для джинсов нет отдельной строки «расставить». Есть услуга «Ушить в поясе по шву сидения» — она <strong>уменьшает</strong> объём, а не увеличивает его, поэтому мы не показываем её как решение, если джинсы жмут.</p>' +
                    '<p>Возможность увеличить джинсы в поясе или другом месте мастер оценит после осмотра: иногда помогает замена фурнитуры или пересадка пояса. Позвоните или пришлите фото.</p>',
                maxLabel: 'Написать в MAX (можно фото)',
                parsed: p
            });
            return;
        }

        renderAdvice({
            title: 'Точной цены для этой задачи в прайсе нет',
            html: '<p>Мы не нашли отдельную строку для запроса «' + escapeHTML(p.original || p.text) + '». Это не значит, что мастер не возьмётся: окончательный вариант и стоимость зависят от изделия и состояния ткани.</p>' +
                '<p>Опишите задачу точнее или пришлите фото вещи в MAX — мастер подскажет, что можно сделать.</p>',
            maxLabel: 'Написать в MAX (можно фото)',
            parsed: p
        });
    }

    function actionsDistinctGarment(p, id) {
        return Boolean(p && p.things && p.things.has(id));
    }

    function maxLabelForAction(actionIds) {
        if (actionIds.includes('shorten') || actionIds.includes('take_in') || actionIds.includes('let_out')) return 'Написать в MAX';
        return 'Написать в MAX';
    }

    // =========================================================
    // ЧЕСТНЫЕ ОТВЕТЫ ДЛЯ НЕПОДДЕРЖИВАЕМЫХ ЗАПРОСОВ
    // =========================================================
    function handleBag(p) {
        const mentionsZipper = (p.actions && p.actions.has('zipper')) || /молн|застеж/.test(p.text || '');
        const na = mentionsZipper
            ? finder.searchBoth({ things: new Set(['bag']), actions: new Set(['zipper']) }).naItems.filter(it => it.things.has('bag'))
            : [];
        renderAdvice({
            title: 'Сумки и рюкзаки мы не ремонтируем',
            html: '<p>В прайсе ателье нет услуг по ремонту сумок. Замена молнии на сумке отмечена как «Не делаем». Мы работаем с одеждой, кожей, подушками, одеялами и шторами.</p>',
            items: [],
            naItems: na,
            maxLabel: 'Написать в MAX'
        });
    }

    function handleUnsupportedThing(p) {
        const names = Array.from(p.things).map(id => Engine.THING_LABELS[id] || id).filter(Boolean);
        renderAdvice({
            title: 'Такой услуги в прайсе нет',
            html: '<p>В прайсе ателье не указаны услуги для: ' + escapeHTML(names.join(', ').toLowerCase() || 'этой категории') + '. Мы делаем упор на пошив и ремонт одежды, реставрацию пуховых и перьевых подушек, одеял, а также работу со шторами.</p>' +
                '<p>Если у вас нестандартная задача — позвоните или напишите мастеру, он подскажет, возьмётся ли за неё.</p>'
        });
    }

    function handleUnsupportedIntent(p) {
        let what = 'такая услуга';
        if (/стир|чистк|почист|химчист/.test(p.text)) what = 'стирка или химчистка';
        else if (/покрас|окрас/.test(p.text)) what = 'окрашивание';
        else if (/отбел|выведен/.test(p.text)) what = 'отбеливание или выведение пятен';
        renderAdvice({
            title: 'Такой услуги в прайсе нет',
            html: '<p>Похоже, вы спрашиваете про ' + escapeHTML(what) + '. В прайсе ателье такой услуги нет: здесь занимаются пошивом и ремонтом одежды, реставрацией подушек и одеял, работой со шторами и фурнитурой.</p>' +
                '<p>Если задача другая — опишите её своими словами или напишите мастеру в MAX, чтобы уточнить возможность.</p>'
        });
    }

    function handleUnknownIntent(p) {
        renderAdvice({
            title: 'Точной цены для такой задачи в прайсе нет',
            html: '<p>Мы не нашли подходящей услуги для запроса «' + escapeHTML(p.original) + '». Возможно, мастер сможет помочь после осмотра, но мы не будем называть цену наугад.</p>' +
                '<p>Попробуйте описать, что именно нужно сделать с вещью: «укоротить», «ушить», «заменить молнию», «зашить дырку», «заменить подкладку». Или напишите мастеру в MAX / позвоните — подскажем.</p>',
            maxLabel: 'Написать в MAX'
        });
    }

    // =========================================================
    // ОТКРЫТИЕ / ЗАКРЫТИЕ МОДАЛКИ
    // =========================================================
    async function openModal(query) {
        state.rawQuery = String(query || '').trim();
        state.answers = [];
        state.step = 1;
        state.parsed = null;
        historyStack = [];

        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        updateHeader();

        if (!dataLoaded) {
            bodyEl.innerHTML = '<div class="finder-result__lead">Загружаю прайс…</div>';
            const ok = await loadPriceData();
            if (!ok) {
                bodyEl.innerHTML = '<div class="finder-result__notfound">Не удалось загрузить прайс. Попробуйте обновить страницу или позвоните нам: <a href="' + PHONE_HREF + '">' + PHONE + '</a>.</div>';
                return;
            }
        }

        bodyEl.innerHTML = '';
        try {
            startFlow();
        } catch (err) {
            console.error('[Finder] Ошибка запуска подбора:', err);
            bodyEl.innerHTML = sourceNotice() +
                '<div class="finder-result__notfound">Не удалось выполнить подбор. Попробуйте ещё раз или позвоните мастеру: ' +
                '<a href="' + PHONE_HREF + '">' + PHONE + '</a>.</div>';
        }
    }

    function closeModal() {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        historyStack = [];
    }

    // Запуск из формы поиска
    if (startForm) {
        startForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const q = queryInput ? queryInput.value.trim() : '';
            openModal(q);
        });
    }

    // Популярные запросы
    document.querySelectorAll('.finder-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const q = chip.getAttribute('data-query') || chip.textContent || '';
            if (queryInput) queryInput.value = q;
            openModal(q);
        });
    });

    // Закрытие
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (modalOverlay) modalOverlay.addEventListener('click', closeModal);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('active')) closeModal();
    });

    // Назад
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            if (!historyStack.length) return;
            const prev = historyStack.pop();
            state.step = prev.step;
            state.answers = prev.answers;
            state.rawQuery = prev.query;
            state.parsed = prev.parsed;
            updateHeader();
            prev.renderFn();
        });
    }
})();
