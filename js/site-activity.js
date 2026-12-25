// =========================================================
// СТАТИСТИКА ПОСЕЩЕНИЙ — СБОР ДАННЫХ НА ПУБЛИЧНЫХ СТРАНИЦАХ
// Считает только реально просмотренные страницы: вкладка должна быть
// видимой не менее 1 секунды. Один визит — один или несколько просмотров
// подряд; пауза больше 30 минут начинает новый визит.
// =========================================================

(() => {
    'use strict';

    const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu';
    const VISIT_TABLE_URL = SUPABASE_URL + '/rest/v1/visits';

    const MIN_VISIBLE_MS = 1000;
    const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
    const COOKIE_MAX_AGE = 365 * 24 * 60 * 60;

    const KEY_VISITOR_ID = 'atelier_visitor_id';
    const KEY_FIRST_VISIT = 'atelier_first_visit';
    const KEY_SESSION_ID = 'atelier_session_id';
    const KEY_LAST_ACTIVITY = 'atelier_last_activity';
    const KEY_LAST_VISIT = 'atelier_last_visit';
    const KEY_ADMIN = 'site_admin';

    // Роботов, превью мессенджеров и автоматические браузеры не считаем людьми.
    const BOT_RE = /bot|crawler|spider|crawly|slurp|bingpreview|facebookexternalhit|embedly|telegrambot|whatsapp|headlesschrome|lighthouse|pagespeed|yandexmetrika/i;
    const IS_AUTOMATED = navigator.webdriver === true || BOT_RE.test(navigator.userAgent || '');
    if (IS_AUTOMATED) return;
    // Локальный просмотр через file:// — не посещение сайта. Это защищает
    // статистику от случайных записей при проверке файлов на компьютере.
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;

    // ---------- Надёжное хранение идентификатора ----------
    // localStorage — основной способ. Первичное cookie помогает не потерять
    // посетителя, если браузер очистил localStorage, но оставил cookie.
    function readCookie(key) {
        try {
            const parts = document.cookie ? document.cookie.split('; ') : [];
            for (const part of parts) {
                const eq = part.indexOf('=');
                if (eq < 0) continue;
                if (decodeURIComponent(part.slice(0, eq)) === key) {
                    return decodeURIComponent(part.slice(eq + 1));
                }
            }
        } catch (e) {}
        return null;
    }

    function writeCookie(key, value) {
        try {
            let cookie = encodeURIComponent(key) + '=' + encodeURIComponent(String(value)) +
                '; Max-Age=' + COOKIE_MAX_AGE + '; Path=/; SameSite=Lax';
            if (location.protocol === 'https:') cookie += '; Secure';
            document.cookie = cookie;
        } catch (e) {}
    }

    function removeCookie(key) {
        try {
            document.cookie = encodeURIComponent(key) + '=; Max-Age=0; Path=/; SameSite=Lax' +
                (location.protocol === 'https:' ? '; Secure' : '');
        } catch (e) {}
    }

    const storage = {
        get(key) {
            // Сначала cookie: так значение восстановится, даже если localStorage очищен.
            const fromCookie = readCookie(key);
            if (fromCookie !== null && fromCookie !== '') return fromCookie;
            try {
                const value = localStorage.getItem(key);
                if (value !== null && value !== '') return value;
            } catch (e) {}
            return null;
        },
        set(key, value) {
            const str = String(value);
            try { localStorage.setItem(key, str); } catch (e) {}
            writeCookie(key, str);
        },
        remove(key) {
            try { localStorage.removeItem(key); } catch (e) {}
            removeCookie(key);
        }
    };

    // Если браузер запретил и localStorage, и cookie, идентификатор нельзя
    // сохранить: каждый просмотр выглядел бы «новым посетителем». Лучше
    // пропустить такой визит, чем искажать отчёт.
    let canPersist = false;
    try {
        localStorage.setItem('__atelier_probe', '1');
        canPersist = localStorage.getItem('__atelier_probe') === '1';
        localStorage.removeItem('__atelier_probe');
    } catch (e) {}
    if (!canPersist) {
        try {
            writeCookie('__atelier_probe', '1');
            canPersist = readCookie('__atelier_probe') === '1';
            removeCookie('__atelier_probe');
        } catch (e) {}
    }
    if (!canPersist) return;

    // Сотрудник, вошедший в админку в этом браузере, не попадает в статистику.
    if (storage.get(KEY_ADMIN) === 'true') return;

    function generateId() {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    // Идентификатор создаём сразу: им пользуется и форма заявки на звонок.
    let visitorId = storage.get(KEY_VISITOR_ID);
    if (!visitorId) {
        visitorId = generateId();
    }
    // Для существующего посетителя тоже создаём/обновляем cookie.
    storage.set(KEY_VISITOR_ID, visitorId);

    function pageName() {
        let page = window.location.pathname.split('/').pop() || 'index';
        page = page.replace(/\.html$/i, '').toLowerCase();
        if (!page) page = 'index';
        // В базу попадает только короткое безопасное имя страницы.
        if (!/^[a-z0-9_-]{1,50}$/.test(page)) return 'other';
        return page;
    }

    function externalReferrer() {
        let ref = document.referrer || '';
        if (!ref) return null;
        try {
            const refHost = new URL(ref).hostname.replace(/^www\./, '').toLowerCase();
            const curHost = window.location.hostname.replace(/^www\./, '').toLowerCase();
            if (refHost === curHost) return null; // внутренний переход — не источник
        } catch (e) {}
        return ref.substring(0, 255);
    }

    // ---------- Учёт только реально видимого времени ----------
    let visibleMs = 0;
    let visibleSince = null;
    let timerId = null;
    let sent = false;

    function sendVisit() {
        if (sent) return;
        sent = true;
        if (timerId) { clearTimeout(timerId); timerId = null; }

        const now = Date.now();
        const previousActivity = parseInt(storage.get(KEY_LAST_ACTIVITY) || storage.get(KEY_LAST_VISIT) || '0', 10);
        let sessionId = storage.get(KEY_SESSION_ID);
        const isSessionStart = !sessionId || !previousActivity || (now - previousActivity) > SESSION_TIMEOUT_MS;
        if (isSessionStart) {
            sessionId = generateId();
            storage.set(KEY_SESSION_ID, sessionId);
        }

        const isFirstEver = !storage.get(KEY_FIRST_VISIT);
        if (isFirstEver) storage.set(KEY_FIRST_VISIT, now);
        storage.set(KEY_LAST_ACTIVITY, now);
        storage.set(KEY_LAST_VISIT, now);

        const payload = {
            page: pageName(),
            visitor_id: visitorId,
            is_new: isFirstEver,
            is_session_start: isSessionStart,
            referrer: externalReferrer()
        };

        const headers = {
            'apikey': SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal'
        };
        if (SUPABASE_ANON_KEY.startsWith('eyJ')) headers['Authorization'] = 'Bearer ' + SUPABASE_ANON_KEY;

        try {
            fetch(VISIT_TABLE_URL, {
                method: 'POST',
                headers: headers,
                body: JSON.stringify([payload]),
                keepalive: true
            }).then(res => {
                if (!res.ok) console.warn('[Аналитика] Не удалось сохранить просмотр:', res.status);
            }).catch(err => {
                console.warn('[Аналитика] Ошибка сети:', err);
            });
        } catch (e) {
            console.warn('[Аналитика] Не удалось отправить просмотр:', e);
        }
    }

    function schedule() {
        if (sent) return;
        if (visibleSince === null) visibleSince = performance.now();
        const remaining = Math.max(0, MIN_VISIBLE_MS - visibleMs);
        if (timerId) clearTimeout(timerId);
        timerId = setTimeout(sendVisit, remaining);
    }

    function pauseVisible() {
        if (visibleSince !== null) {
            visibleMs += performance.now() - visibleSince;
            visibleSince = null;
        }
        if (timerId) { clearTimeout(timerId); timerId = null; }
    }

    function onVisibilityChange() {
        if (document.visibilityState === 'visible') schedule();
        else {
            pauseVisible();
            if (visibleMs >= MIN_VISIBLE_MS) sendVisit();
        }
    }

    function onPageHide() {
        pauseVisible();
        if (visibleMs >= MIN_VISIBLE_MS) sendVisit();
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    if (document.visibilityState === 'visible') schedule();
})();
