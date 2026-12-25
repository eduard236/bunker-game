// =========================================================
// СТАТИСТИКА ПОСЕЩЕНИЙ — РАСЧЁТЫ ДЛЯ АДМИН-ПАНЕЛИ
// Отдельный модуль без DOM: его легко проверять автоматически.
// =========================================================

(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.AdminStats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
    const ALLOWED_PERIODS = [7, 30, 90];
    const WEEKDAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const SOURCE_LABELS = {
        direct: 'Прямые заходы',
        search: 'Поиск',
        vk: 'ВКонтакте',
        max: 'MAX',
        telegram: 'Telegram',
        other: 'Другие сайты'
    };

    function startOfDay(date) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    }

    function addDays(date, amount) {
        const copy = new Date(date.getTime());
        copy.setDate(copy.getDate() + amount);
        return copy;
    }

    function dateKey(date) {
        return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
    }

    function parseTime(value) {
        const d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
        return Number.isNaN(d.getTime()) ? null : d;
    }

    function normalizePage(value) {
        const raw = String(value == null ? '' : value).trim().toLowerCase()
            .replace(/^\/+|\/+$/g, '')
            .replace(/\.html$/i, '');
        if (!raw) return 'index';
        if (!/^[a-z0-9_-]{1,50}$/.test(raw)) return 'other';
        return raw;
    }

    /**
     * Приводит строки visits к единому виду и восстанавливает пропущенный
     * признак начала визита у старых записей. Для новых записей флаг
     * is_session_start имеет приоритет.
     */
    function normalizeVisits(rawVisits) {
        const rows = [];
        for (const raw of rawVisits || []) {
            if (!raw) continue;
            const d = parseTime(raw.visited_at);
            if (!d) continue;
            rows.push({
                ...raw,
                _ts: d.getTime(),
                _date: d,
                _sessionStart: false,
                _page: normalizePage(raw.page)
            });
        }
        rows.sort((a, b) => a._ts - b._ts);

        // Последняя активность посетителя. Для старых записей без флага
        // новый визит начинается после паузы более 30 минут.
        const lastByVisitor = new Map();
        for (const row of rows) {
            const hasExplicitFlag = typeof row.is_session_start === 'boolean';
            if (hasExplicitFlag) {
                row._sessionStart = row.is_session_start;
            } else if (!row.visitor_id) {
                row._sessionStart = true;
            } else {
                const previous = lastByVisitor.get(row.visitor_id);
                row._sessionStart = previous === undefined || (row._ts - previous) > SESSION_TIMEOUT_MS;
            }
            if (row.visitor_id) lastByVisitor.set(row.visitor_id, row._ts);
        }
        return rows;
    }

    function referrerHost(value) {
        const raw = String(value || '').trim();
        if (!raw) return '';
        let candidate = raw;
        if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) candidate = 'https://' + candidate;
        try {
            return new URL(candidate).hostname.toLowerCase().replace(/^www\./, '');
        } catch (e) {
            const match = raw.toLowerCase().match(/(?:^|\/\/|\.)([a-z0-9-]+(?:\.[a-z0-9-]+)+)/);
            return match ? match[1].replace(/^www\./, '') : '';
        }
    }

    function hostIs(host, domain) {
        return host === domain || host.endsWith('.' + domain);
    }

    /** Источник визита определяется по имени сайта, а не по случайной части ссылки. */
    function classifyReferrer(rawReferrer) {
        const host = referrerHost(rawReferrer);
        if (!host) return 'direct';

        if (['vk.com', 'vk.ru', 'vkontakte.ru', 'vk.cc', 'vk.me', 'vk.io'].some(d => hostIs(host, d))) return 'vk';
        if (['max.ru', 'max.me'].some(d => hostIs(host, d))) return 'max';
        if (['telegram.org', 'telegram.me', 't.me', 'tele.click'].some(d => hostIs(host, d))) return 'telegram';

        const searchDomains = [
            'google.com', 'google.ru', 'google.kz', 'google.by', 'google.com.ua',
            'yandex.ru', 'yandex.com', 'yandex.by', 'yandex.kz', 'yandex.ua', 'ya.ru',
            'bing.com', 'duckduckgo.com', 'search.yahoo.com', 'search.mail.ru', 'go.mail.ru',
            'nova.rambler.ru', 'search.rambler.ru', 'rambler.ru', 'ecosia.org',
            'search.brave.com', 'startpage.com', 'ask.com'
        ];
        if (searchDomains.some(d => hostIs(host, d))) return 'search';
        // google.de, google.fr и другие региональные домены Google.
        if (/^google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host)) return 'search';
        return 'other';
    }

    function countInRange(sessions, from, to) {
        const a = from.getTime();
        const b = to.getTime();
        let count = 0;
        for (const row of sessions) if (row._ts >= a && row._ts <= b) count++;
        return count;
    }

    function percent(part, total) {
        return total > 0 ? Math.round((part / total) * 100) : 0;
    }

    /**
     * Главный расчёт. now можно передать в тестах; periodDays — 7, 30 или 90.
     */
    function buildReport(rawVisits, nowInput, periodDays) {
        const now = parseTime(nowInput || new Date()) || new Date();
        const period = ALLOWED_PERIODS.includes(Number(periodDays)) ? Number(periodDays) : 30;
        const visits = normalizeVisits(rawVisits);
        const sessions = visits.filter(v => v._sessionStart);

        const todayStart = startOfDay(now);
        const yesterdayStart = addDays(todayStart, -1);
        const yesterdaySameTime = addDays(now, -1);
        const weekStart = addDays(todayStart, -6);
        const prevWeekStart = addDays(todayStart, -13);
        const prevWeekSameTime = addDays(now, -7);
        const monthStart = addDays(todayStart, -29);
        const prevMonthStart = addDays(todayStart, -59);
        const prevMonthSameTime = addDays(now, -30);

        // Для сравнения берём такую же длительность: сегодня до текущего часа
        // сравниваем со вчера до этого же часа, а не с полным вчерашним днём.
        const today = countInRange(sessions, todayStart, now);
        const yesterdayLikeForLike = countInRange(sessions, yesterdayStart, yesterdaySameTime);
        const week = countInRange(sessions, weekStart, now);
        const prevWeekLikeForLike = countInRange(sessions, prevWeekStart, prevWeekSameTime);
        const month = countInRange(sessions, monthStart, now);
        const prevMonthLikeForLike = countInRange(sessions, prevMonthStart, prevMonthSameTime);

        // Новые и вернувшиеся — уникальные посетители за 30 дней.
        // Вернувшийся — тот, чей самый первый визит в загруженной истории раньше окна.
        const firstRowByVisitor = new Map();
        for (const row of visits) {
            if (!row.visitor_id) continue;
            const previous = firstRowByVisitor.get(row.visitor_id);
            if (previous === undefined || row._ts < previous._ts) firstRowByVisitor.set(row.visitor_id, row);
        }
        const monthVisitorIds = new Set();
        for (const row of visits) {
            if (row.visitor_id && row._ts >= monthStart.getTime() && row._ts <= now.getTime()) monthVisitorIds.add(row.visitor_id);
        }
        const newVisitorIds = new Set();
        const returningVisitorIds = new Set();
        for (const id of monthVisitorIds) {
            const firstRow = firstRowByVisitor.get(id);
            const firstSeenThisMonth = Boolean(firstRow && firstRow._ts >= monthStart.getTime());
            // Если самая ранняя загруженная запись помечена is_new:false, значит
            // человек уже бывал на сайте до загруженной истории — он вернувшийся.
            if (firstSeenThisMonth && firstRow.is_new !== false) newVisitorIds.add(id);
            else returningVisitorIds.add(id);
        }

        const periodStart = addDays(todayStart, -(period - 1));
        const daily = [];
        for (let i = 0; i < period; i++) {
            const day = addDays(periodStart, i);
            const nextDay = addDays(day, 1);
            const daySessions = sessions.filter(v => v._ts >= day.getTime() && v._ts < nextDay.getTime()).length;
            const dayViews = visits.filter(v => v._ts >= day.getTime() && v._ts < nextDay.getTime()).length;
            daily.push({ key: dateKey(day), date: day, visits: daySessions, views: dayViews });
        }

        const periodVisits = visits.filter(v => v._ts >= periodStart.getTime() && v._ts <= now.getTime());
        const periodSessions = periodVisits.filter(v => v._sessionStart);

        // Страницы: просмотры и уникальные посетители за выбранный период.
        const pageMap = new Map();
        for (const row of periodVisits) {
            const page = row._page;
            if (!pageMap.has(page)) pageMap.set(page, { page, views: 0, visitors: new Set() });
            const entry = pageMap.get(page);
            entry.views++;
            if (row.visitor_id) entry.visitors.add(row.visitor_id);
        }
        const pages = Array.from(pageMap.values()).map(x => ({
            page: x.page,
            views: x.views,
            visitors: x.visitors.size,
            share: percent(x.views, periodVisits.length)
        })).sort((a, b) => b.views - a.views || a.page.localeCompare(b.page, 'ru'));

        // Источники: только начала визитов, чтобы один человек не учитывался
        // несколько раз из-за переходов по внутренним страницам.
        const sourceCounts = { direct: 0, search: 0, vk: 0, max: 0, telegram: 0, other: 0 };
        for (const row of periodSessions) sourceCounts[classifyReferrer(row.referrer)]++;
        const sources = Object.keys(sourceCounts).map(key => ({
            source: key,
            label: SOURCE_LABELS[key],
            count: sourceCounts[key],
            share: percent(sourceCounts[key], periodSessions.length)
        })).sort((a, b) => b.count - a.count);

        // Дни недели: понедельник — первый, как принято в календаре.
        const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
        for (const row of periodSessions) {
            const jsDay = row._date.getDay();
            weekdayCounts[(jsDay + 6) % 7]++;
        }
        const weekdays = weekdayCounts.map((count, i) => ({
            name: WEEKDAY_NAMES[i],
            count,
            share: percent(count, periodSessions.length)
        }));

        const legacyPeriodCount = periodVisits.filter(v => typeof v.is_session_start !== 'boolean').length;
        const missingVisitorCount = periodVisits.filter(v => !v.visitor_id).length;

        return {
            now,
            period,
            periodStart,
            cards: {
                today,
                yesterdayLikeForLike,
                week,
                prevWeekLikeForLike,
                month,
                prevMonthLikeForLike,
                avgPerDay: Math.round((month / 30) * 10) / 10,
                newVisitors: newVisitorIds.size,
                returningVisitors: returningVisitorIds.size,
                uniqueVisitorsMonth: monthVisitorIds.size
            },
            daily,
            periodVisits,
            periodSessions,
            periodTotals: { visits: periodSessions.length, views: periodVisits.length },
            pages,
            sources,
            weekdays,
            quality: {
                loadedRecords: visits.length,
                legacyPeriodCount,
                missingVisitorCount,
                periodVisits: periodVisits.length
            },
            totalCounts: { allViews: visits.length, allSessions: sessions.length }
        };
    }

    return {
        SESSION_TIMEOUT_MS,
        ALLOWED_PERIODS,
        WEEKDAY_NAMES,
        SOURCE_LABELS,
        startOfDay,
        addDays,
        dateKey,
        normalizePage,
        normalizeVisits,
        referrerHost,
        classifyReferrer,
        percent,
        buildReport
    };
});
