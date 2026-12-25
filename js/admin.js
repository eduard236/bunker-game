// ===== ПОДКЛЮЧЕНИЕ К SUPABASE =====
const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===== ПРОВЕРКА: ПУСКАТЬ ЛИ В АДМИНКУ? =====
function setAdminAnalyticsExclusion(enabled) {
    try {
        if (enabled) localStorage.setItem('site_admin', 'true');
        else localStorage.removeItem('site_admin');
    } catch (e) {}
    try {
        document.cookie = 'site_admin=' + (enabled ? 'true' : '') + '; Max-Age=' + (enabled ? 365 * 24 * 60 * 60 : 0) +
            '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    } catch (e) {}
}

async function checkAdminAuth() {
    const { data: { session } } = await _supabase.auth.getSession();
    if (!session) {
        setAdminAnalyticsExclusion(false);
        window.location.href = 'index.html';
        return;
    }
    // Пока сотрудник работает в админке в этом браузере, его собственные
    // просмотры публичных страниц не попадают в статистику.
    setAdminAnalyticsExclusion(true);
}
checkAdminAuth();

// ===== 1. ЗАГРУЗКА И ОТРИСОВКА ПРАЙСА ИЗ SUPABASE =====
async function renderPriceAdmin() {
    const list = document.getElementById('categoriesList');
    if (!list) return;

    const mainContainer = document.querySelector('.admin-main');
    const savedWindowScroll = window.scrollY;
    const savedContainerScroll = mainContainer ? mainContainer.scrollTop : 0;

    list.innerHTML = '<p style="padding: 20px; color: #666;">Загрузка данных из базы...</p>';

    try {
        const { data: categories, error } = await _supabase
            .from('categories')
            .select(`id, title, items ( id, name, price )`)
            .order('id', { ascending: true });

        if (error) throw error;

        if (categories) {
            categories.forEach(cat => {
                if (cat.items) {
                    cat.items.sort((a, b) => a.id - b.id);
                }
            });
        }

        list.innerHTML = '';

        if (!categories || categories.length === 0) {
            list.innerHTML = '<p style="padding: 20px; color: #d9534f;">В базе данных нет категорий. Добавьте первую!</p>';
            return;
        }

        categories.forEach((cat) => {
            const itemsList = cat.items || [];
            const catHTML = `
                <div class="admin-card">
                    <div class="admin-card__header">
                        <input type="text" class="admin-input admin-input--category-title" value="${escapeAdminHTML(cat.title)}" onchange="updateCategoryName('${cat.id}', this.value)">
                        <div class="admin-card__actions">
                            <button class="admin-icon-btn admin-icon-btn--delete" onclick="deleteCategory('${cat.id}')">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                        </div>
                    </div>
                    <div class="admin-card__body">
                        <table class="admin-table">
                            <thead><tr><th>Название</th><th>Цена</th><th style="width: 100px;"></th></tr></thead>
                            <tbody>
                                ${itemsList.map((item) => `
                                    <tr>
                                        <td><input type="text" class="admin-input" value="${escapeAdminHTML(item.name)}" onchange="updateItemName('${item.id}', this.value)"></td>
                                        <td><input type="text" class="admin-input admin-input--price" value="${escapeAdminHTML(item.price)}" onchange="updateItemPrice('${item.id}', this.value)"></td>
                                        <td>
                                            <button class="admin-icon-btn admin-icon-btn--delete" onclick="deleteItem('${item.id}')">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                            </button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        <button class="admin-btn admin-btn--text" style="margin-top: 16px;" onclick="addItem('${cat.id}')">+ Добавить строку</button>
                    </div>
                </div>
            `;
            list.insertAdjacentHTML('beforeend', catHTML);
        });

        window.scrollTo(0, savedWindowScroll);
        if (mainContainer) mainContainer.scrollTop = savedContainerScroll;

    } catch (err) {
        console.error(err);
        list.innerHTML = `<p style="padding: 20px; color: red;">Ошибка загрузки: ${err.message}</p>`;
    }
}

// ===== 2. ОБНОВЛЕНИЕ ДАННЫХ =====
window.updateCategoryName = async (id, val) => {
    const { error } = await _supabase.from('categories').update({ title: val }).eq('id', id);
    if (error) alert('Ошибка сохранения: ' + error.message);
};

window.updateItemName = async (id, val) => {
    const { error } = await _supabase.from('items').update({ name: val }).eq('id', id);
    if (error) alert('Ошибка сохранения: ' + error.message);
};

window.updateItemPrice = async (id, val) => {
    const { error } = await _supabase.from('items').update({ price: val }).eq('id', id);
    if (error) alert('Ошибка сохранения: ' + error.message);
};

window.deleteCategory = async (id) => {
    if (confirm('Удалить категорию и все услуги в ней?')) {
        await _supabase.from('items').delete().eq('category_id', id);
        await _supabase.from('categories').delete().eq('id', id);
        renderPriceAdmin();
    }
};

window.addItem = async (catId) => {
    await _supabase.from('items').insert([{ name: "Новая услуга", price: "0", category_id: catId }]);
    renderPriceAdmin();
};

window.deleteItem = async (id) => {
    await _supabase.from('items').delete().eq('id', id);
    renderPriceAdmin();
};

// ===== 3. КНОПКА ДОБАВЛЕНИЯ КАТЕГОРИИ =====
document.getElementById('addCategoryBtn').addEventListener('click', async () => {
    const { error } = await _supabase.from('categories').insert([{ title: "Новая категория" }]);
    if (error) alert('Ошибка добавления: ' + error.message);
    renderPriceAdmin();
});

document.getElementById('saveAllBtn').addEventListener('click', () => {
    alert('Все изменения уже сохранены в базе данных Supabase автоматически!');
});

// ===== 4. ЛОГИКА НАСТРОЕК =====
const defaultContacts = {
    phoneMain: "+79226214535",
    phoneAdd: "+79677753473",
    address: "г. Оренбург,<br>ул. Братьев Башиловых, 9",
    maxLink: "https://max.ru/u/f9LHodD0cOJqVEyPuXk_Nz_fNTE24ton5Qwi4z__mgrRxpgrj1htF1a34sU",
    vkLink: "https://vk.ru/hsiye"
};
let contactsData = defaultContacts;

async function renderSettingsAdmin() {
    try {
        const { data } = await _supabase
            .from('settings')
            .select('value')
            .eq('key', 'contacts')
            .single();

        if (data && data.value) {
            try {
                const parsed = JSON.parse(data.value);
                if (parsed && typeof parsed === 'object') {
                    contactsData = { ...defaultContacts, ...parsed };
                }
            } catch (e) {
                console.warn('Ошибка чтения контактов из БД:', e);
            }
        }
    } catch (e) {
        console.warn('Ошибка загрузки настроек:', e);
    }

    const phoneMain = document.getElementById('settingPhoneMain');
    if (phoneMain) phoneMain.value = contactsData.phoneMain || '';

    const phoneAdd = document.getElementById('settingPhoneAdd');
    if (phoneAdd) phoneAdd.value = contactsData.phoneAdd || '';

    const address = document.getElementById('settingAddress');
    if (address) address.value = (contactsData.address || '').replace(/<br>/g, '\n');

    const maxLink = document.getElementById('settingMaxLink');
    if (maxLink) maxLink.value = contactsData.maxLink || '';

    const vkLink = document.getElementById('settingVkLink');
    if (vkLink) vkLink.value = contactsData.vkLink || '';
}

document.getElementById('savePasswordBtn').addEventListener('click', async () => {
    const newPass = document.getElementById('newPasswordInput').value.trim();
    
    // Проверка минимальной длины
    if (newPass.length < 12) {
        alert('Пароль должен быть не менее 12 символов!');
        return;
    }
    
    // Проверка сложности: должны быть и буквы, и цифры
    const hasLetters = /[a-zA-Zа-яА-ЯёЁ]/.test(newPass);
    const hasDigits = /\d/.test(newPass);
    
    if (!hasLetters || !hasDigits) {
        alert('Пароль должен содержать и буквы, и цифры!');
        return;
    }
    
    const { data, error } = await _supabase.auth.updateUser({ password: newPass });
    if (error) {
        alert('Ошибка сохранения пароля: ' + error.message);
    } else {
        document.getElementById('newPasswordInput').value = '';
        alert('Пароль успешно изменен! Теперь используйте его для входа.');
    }
});
    const { data, error } = await _supabase.auth.updateUser({ password: newPass });
    if (error) {
        alert('Ошибка сохранения пароля: ' + error.message);
    } else {
        document.getElementById('newPasswordInput').value = '';
        alert('Пароль успешно изменен! Теперь используйте его для входа.');
    }
});

document.getElementById('saveContactsBtn').addEventListener('click', async () => {
    contactsData.phoneMain = document.getElementById('settingPhoneMain').value.trim();
    contactsData.phoneAdd = document.getElementById('settingPhoneAdd').value.trim();
    contactsData.address = document.getElementById('settingAddress').value.replace(/\n/g, '<br>');
    contactsData.maxLink = document.getElementById('settingMaxLink').value.trim();
    contactsData.vkLink = document.getElementById('settingVkLink').value.trim();

    const { error } = await _supabase.from('settings').upsert({
        key: 'contacts',
        value: JSON.stringify(contactsData)
    }, { onConflict: 'key' });

    if (error) {
        alert('Ошибка сохранения контактов: ' + error.message);
    } else {
        alert('Контакты успешно сохранены в базу! Теперь их видят все.');
    }
});

// ===== СБРОС КОНТАКТОВ ДО ЗАВОДСКИХ =====
document.getElementById('resetAllBtn').addEventListener('click', async () => {
    if (!confirm('Точно сбросить ВСЁ до заводских настроек?')) return;

    const { error } = await _supabase
        .from('settings')
        .upsert(
            { key: 'contacts', value: JSON.stringify(defaultContacts) },
            { onConflict: 'key' }
        );

    if (error) {
        alert('Ошибка сброса: ' + error.message);
        return;
    }

    contactsData = { ...defaultContacts };
    renderSettingsAdmin();
    alert('Контакты сброшены до заводских. Прайс и пароль сбрасываются вручную в базе данных.');
});

// ===== 5. ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК =====
document.addEventListener('DOMContentLoaded', () => {
    const navLinks = document.querySelectorAll('.admin-nav__link');
    const tabs = document.querySelectorAll('.admin-tab');
    const pageTitle = document.getElementById('pageTitle');
    const addCategoryBtn = document.getElementById('addCategoryBtn');
    const saveBarPrice = document.getElementById('saveBarPrice');
    const requestsFilter = document.getElementById('requestsFilter');
    if (requestsFilter) {
        requestsFilter.addEventListener('change', () => renderRequestsAdmin());
    }

    renderPriceAdmin();
    renderSettingsAdmin();
    updateRequestsBadge();

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            const tabId = link.getAttribute('data-tab');
            if (!tabId) return;

            e.preventDefault();

            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            tabs.forEach(t => t.style.display = 'none');

            const targetTab = document.getElementById('tab-' + tabId);
            if (targetTab) targetTab.style.display = 'block';

            const titles = {
                'price': 'Прайс-лист',
                'reviews': 'Отзывы',
                'stats': 'Статистика',
                'requests': 'Заявки',
                'settings': 'Настройки'
            };

            if (pageTitle) pageTitle.textContent = titles[tabId] || 'Панель управления';

            if (addCategoryBtn) {
                addCategoryBtn.style.display = (tabId === 'price') ? 'inline-flex' : 'none';
            }
            if (saveBarPrice) {
                saveBarPrice.style.display = (tabId === 'price') ? 'flex' : 'none';
            }

            if (tabId === 'reviews') {
                renderReviewsAdmin();
            }
            if (tabId === 'stats') {
                renderStatsAdmin();
            }
            if (tabId === 'requests') {
                renderRequestsAdmin();
            }
        });
    });

    // ===== ОБРАБОТЧИК ПЕРЕКЛЮЧАТЕЛЯ ПЕРИОДОВ (7/30/90 дней) =====
    const periodBtns = document.querySelectorAll('.period-btn');
    periodBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            periodBtns.forEach(b => {
                b.classList.remove('active');
                b.setAttribute('aria-pressed', 'false');
            });
            btn.classList.add('active');
            btn.setAttribute('aria-pressed', 'true');
            currentPeriod = parseInt(btn.dataset.period);
            renderStatsAdmin();
        });
    });
    const refreshStatsBtn = document.getElementById('refreshStatsBtn');
    if (refreshStatsBtn) {
        refreshStatsBtn.addEventListener('click', () => renderStatsAdmin(true));
    }
});

// ===== ПРАВИЛЬНЫЙ ВЫХОД ИЗ СИСТЕМЫ =====
const logoutBtns = document.querySelectorAll(
    '.admin-nav__link--exit, .admin-sidebar__bottom .admin-btn--text, #settingsLogoutBtn'
);
logoutBtns.forEach(btn => {
    btn.addEventListener('click', async (e) => {
        e.preventDefault();
        await _supabase.auth.signOut();
        setAdminAnalyticsExclusion(false);
        window.location.href = 'index.html';
    });
});

// ===== 6. УПРАВЛЕНИЕ ОТЗЫВАМИ =====
function escapeAdminHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function renderAdminStars(rating) {
    const r = Math.max(1, Math.min(5, Number(rating) || 5));
    let html = '<span style="color:#B08A5A; letter-spacing:1px;">';
    for (let i = 1; i <= 5; i++) {
        html += i <= r ? '★' : '☆';
    }
    html += '</span>';
    return html;
}

async function renderReviewsAdmin() {
    const container = document.getElementById('reviewsAdminList');
    if (!container) return;

    container.innerHTML = '<p style="padding: 20px; color: #666;">Загрузка отзывов...</p>';

    const { data: reviews, error } = await _supabase
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = `<p style="padding:20px; color:red;">Ошибка загрузки: ${error.message}</p>`;
        return;
    }

    if (!reviews || reviews.length === 0) {
        container.innerHTML = '<p style="padding:20px; color:#666;">Отзывов пока нет.</p>';
        return;
    }

    container.innerHTML = reviews.map(rev => {
        const date = new Date(rev.created_at).toLocaleString('ru-RU');
        return `
            <div class="admin-card review-admin-card" style="margin-bottom:16px;">
                <div class="admin-card__header" style="padding:16px 20px; gap:12px; flex-wrap:wrap;">
                    <div class="review-admin-meta">
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                            <strong style="font-size:16px; color:var(--text);">${escapeAdminHTML(rev.name)}</strong>
                            ${renderAdminStars(rev.rating)}
                        </div>
                        <span style="font-size:13px; color:var(--text-muted);">${date}</span>
                    </div>
                    <div class="review-admin-actions">
                        <label class="review-admin-verified">
                            <input type="checkbox" ${rev.verified ? 'checked' : ''}
                                   onchange="toggleReviewVerified('${rev.id}', this.checked)">
                            Проверенный
                        </label>
                        <button class="admin-icon-btn admin-icon-btn--delete" data-review-id="${rev.id}" data-photo-url="${rev.photo_url ? escapeAdminHTML(rev.photo_url) : ''}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="admin-card__body" style="padding:16px 20px;">
                    <p style="white-space:pre-wrap; word-break:break-word; margin:0 0 14px; color:var(--text); line-height:1.6;">
                        ${escapeAdminHTML(rev.text)}
                    </p>
                    ${rev.photo_url ? `
    <div style="margin-bottom:14px;">
        <a href="${escapeAdminHTML(rev.photo_url)}" target="_blank" rel="noopener" style="display:inline-block;">
            <img src="${escapeAdminHTML(rev.photo_url)}" alt="Фото клиента" style="max-height:160px; border-radius:10px; border:1px solid var(--border); display:block;">
        </a>
    </div>
` : ''}
                    <label style="display:block; font-size:13px; font-weight:600; margin-bottom:6px; color:var(--text-muted);">
                        Ответ администратора (показывается под отзывом на сайте)
                    </label>
                    <textarea id="reply-${rev.id}" class="admin-input review-admin-reply"
                              rows="2"
                              style="background:var(--bg-soft); border:1px solid var(--border);">${escapeAdminHTML(rev.admin_reply || '')}</textarea>
                    <button class="admin-btn admin-btn--primary" style="margin-top:8px; padding:8px 12px;"
                            onclick="saveReviewReply('${rev.id}')">Сохранить ответ</button>
                </div>
            </div>
        `;
    }).join('');
}

window.deleteReview = async (id, photoUrl) => {
    if (!confirm('Удалить этот отзыв навсегда?')) return;

    // Если к отзыву было прикреплено фото — удаляем и файл из облака
    if (photoUrl) {
        try {
            const marker = '/review-photos/';
            const idx = photoUrl.indexOf(marker);
            if (idx !== -1) {
                const filePath = photoUrl.slice(idx + marker.length);
                await _supabase.storage.from('review-photos').remove([filePath]);
            }
        } catch (e) {
            console.warn('Не удалось удалить файл фото:', e);
            // не прерываем удаление отзыва из-за этого
        }
    }

    const { error } = await _supabase.from('reviews').delete().eq('id', id);
    if (error) alert('Ошибка удаления: ' + error.message);
    else renderReviewsAdmin();
};

window.saveReviewReply = async (id) => {
    const textarea = document.getElementById('reply-' + id);
    if (!textarea) return;
    const { error } = await _supabase
        .from('reviews')
        .update({ admin_reply: textarea.value.trim() })
        .eq('id', id);
    if (error) alert('Ошибка сохранения ответа: ' + error.message);
    else alert('Ответ сохранён. Он появится на сайте под отзывом.');
};

window.toggleReviewVerified = async (id, checked) => {
    const { error } = await _supabase
        .from('reviews')
        .update({ verified: checked })
        .eq('id', id);
    if (error) alert('Ошибка сохранения: ' + error.message);
};

// ===== СТАТИСТИКА ПОСЕЩЕНИЙ =====
// Расчёты находятся в js/admin-stats.js и проверяются отдельно.
// Здесь — только загрузка данных из Supabase и оформление отчёта.
let visitsChart = null;
let currentPeriod = 7;
let statsCache = null;
let statsCacheAt = 0;
let statsInFlight = null;
const STATS_CACHE_MS = 30 * 1000;
const STATS_LOOKBACK_DAYS = 370;

const STAT_PAGE_NAMES = {
    'index': 'Главная',
    'reviews': 'Отзывы',
    'privacy': 'Политика',
    'request': 'Заявка на звонок',
    'other': 'Другая страница'
};

function formatNumber(value) {
    return Number(value || 0).toLocaleString('ru-RU');
}

function pluralRu(n, one, few, many) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
}

function formatStatsDate(date, withYear) {
    const options = { day: 'numeric', month: 'long' };
    if (withYear) options.year = 'numeric';
    return date.toLocaleDateString('ru-RU', options).replace(' г.', '');
}

function statsPeriodTitle(days) {
    if (days === 7) return 'последние 7 дней';
    if (days === 30) return 'последние 30 дней';
    return 'последние 90 дней';
}

function setStatsStatus(text, kind) {
    const el = document.getElementById('statsStatus');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'stats-status' + (kind ? ' stats-status--' + kind : '');
    el.hidden = !text;
}

function setStatText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

function renderTrend(elementId, current, previous, comparison) {
    const el = document.getElementById(elementId);
    if (!el) return;
    if (!previous && !current) {
        el.innerHTML = '<span class="stat-card__trend--neutral">— без изменений</span>';
        return;
    }
    if (!previous) {
        el.innerHTML = '<span class="stat-card__trend--neutral">нет данных для сравнения</span>';
        return;
    }
    const change = ((current - previous) / previous) * 100;
    const rounded = Math.round(Math.abs(change));
    if (rounded === 0) {
        el.innerHTML = '<span class="stat-card__trend--neutral">≈ без изменений ' + comparison + '</span>';
    } else if (change > 0) {
        el.innerHTML = '<span class="stat-card__trend--up">↑ ' + rounded + '% ' + comparison + '</span>';
    } else {
        el.innerHTML = '<span class="stat-card__trend--down">↓ ' + rounded + '% ' + comparison + '</span>';
    }
}

async function fetchAllVisitsSince(sinceISO) {
    const PAGE_SIZE = 1000;
    let allVisits = [];
    let from = 0;

    while (true) {
        const { data, error } = await _supabase
            .from('visits')
            .select('visited_at, page, referrer, visitor_id, is_new, is_session_start')
            .gte('visited_at', sinceISO)
            .order('visited_at', { ascending: false })
            .range(from, from + PAGE_SIZE - 1);

        if (error) throw error;
        if (!data || data.length === 0) break;

        allVisits = allVisits.concat(data);
        if (data.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
    }
    return allVisits;
}

async function renderStatsAdmin(force) {
    const refreshBtn = document.getElementById('refreshStatsBtn');

    // Переключатель периода пересчитывает уже загруженные данные без лишнего запроса.
    if (!force && statsCache && (Date.now() - statsCacheAt) < STATS_CACHE_MS) {
        renderStatsReport(AdminStats.buildReport(statsCache, new Date(), currentPeriod));
        return;
    }

    if (statsInFlight) {
        try { await statsInFlight; } catch (e) {}
        if (statsCache) renderStatsReport(AdminStats.buildReport(statsCache, new Date(), currentPeriod));
        return;
    }

    if (refreshBtn) refreshBtn.disabled = true;
    setStatsStatus('Загружаю статистику…', 'loading');

    statsInFlight = (async () => {
        // Глубина истории нужна, чтобы отличить нового посетителя от вернувшегося
        // и корректно построить сравнения с прошлыми периодами.
        const sinceDate = new Date(Date.now() - STATS_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
        const allVisits = await fetchAllVisitsSince(sinceDate.toISOString());
        return Array.isArray(allVisits) ? allVisits : [];
    })();

    try {
        statsCache = await statsInFlight;
        statsCacheAt = Date.now();
        renderStatsReport(AdminStats.buildReport(statsCache, new Date(), currentPeriod));
        setStatsStatus('', '');
    } catch (err) {
        console.error('Ошибка статистики:', err);
        setStatsStatus('Не удалось загрузить статистику. Проверьте интернет и попробуйте ещё раз.', 'error');
        ['topPagesList', 'trafficSourcesList', 'weekdaysChart'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = '<p class="stats-placeholder">Данные временно недоступны</p>';
        });
    } finally {
        statsInFlight = null;
        if (refreshBtn) refreshBtn.disabled = false;
    }
}

function renderStatsReport(report) {
    const c = report.cards;

    setStatText('statToday', formatNumber(c.today));
    setStatText('statWeek', formatNumber(c.week));
    setStatText('statMonth', formatNumber(c.month));
    setStatText('statAvgDay', Number(c.avgPerDay).toLocaleString('ru-RU', { maximumFractionDigits: 1 }));
    setStatText('statNew', formatNumber(c.newVisitors));
    setStatText('statReturning', formatNumber(c.returningVisitors));

    renderTrend('trendToday', c.today, c.yesterdayLikeForLike, 'ко вчерашнему дню');
    renderTrend('trendWeek', c.week, c.prevWeekLikeForLike, 'к прошлой неделе');
    renderTrend('trendMonth', c.month, c.prevMonthLikeForLike, 'к прошлому периоду');

    const start = report.periodStart;
    const end = report.now;
    const periodLabel = document.getElementById('statsPeriodCaption');
    if (periodLabel) {
        periodLabel.textContent = 'Показаны ' + statsPeriodTitle(report.period) + ': ' +
            formatStatsDate(start, false) + ' — ' + formatStatsDate(end, true);
    }

    const periodSummary = document.getElementById('visitsPeriodSummary');
    if (periodSummary) {
        const v = report.periodTotals.visits;
        const w = report.periodTotals.views;
        periodSummary.innerHTML =
            '<span><strong>' + formatNumber(v) + '</strong> ' + pluralRu(v, 'визит', 'визита', 'визитов') + '</span>' +
            '<span><strong>' + formatNumber(w) + '</strong> ' + pluralRu(w, 'просмотр', 'просмотра', 'просмотров') + '</span>';
    }

    const updated = document.getElementById('statsUpdated');
    if (updated) updated.textContent = 'Обновлено в ' + report.now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    renderVisitsChart(report);
    renderTopPages(report);
    renderTrafficSources(report);
    renderWeekdaysChart(report);
    renderStatsQuality(report);

    // Период мог быть переключён во время загрузки — синхронизируем кнопки.
    document.querySelectorAll('.period-btn').forEach(btn => {
        const active = Number(btn.dataset.period) === report.period;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
}

function renderVisitsChart(report) {
    const wrap = document.querySelector('.visits-chart-wrap');
    if (!wrap) return;
    if (visitsChart) { visitsChart.destroy(); visitsChart = null; }

    // Новый canvas на каждый перерисов: так не остаётся старого графика.
    wrap.innerHTML = '<canvas id="visitsChart" role="img" aria-label="График визитов и просмотров по дням"></canvas>';
    const ctx = document.getElementById('visitsChart');
    if (!ctx) return;

    if (typeof Chart === 'undefined') {
        wrap.innerHTML = '<p class="stats-placeholder">График недоступен: библиотека не загрузилась. Цифры и списки ниже продолжают работать.</p>';
        return;
    }

    const labels = report.daily.map(day => {
        const d = day.date;
        return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    });
    const visitsData = report.daily.map(day => day.visits);
    const viewsData = report.daily.map(day => day.views);
    const isMobile = window.matchMedia('(max-width: 600px)').matches;
    let ticksLimit = report.period === 7 ? 7 : (isMobile ? 6 : 12);
    if (report.period === 90 && !isMobile) ticksLimit = 10;
    const pointRadius = report.period === 7 ? 3 : (report.period === 30 ? 2 : 0);

    visitsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: 'Визиты',
                    data: visitsData,
                    borderColor: '#6B2F3C',
                    backgroundColor: 'rgba(107, 47, 60, 0.10)',
                    borderWidth: 2.5,
                    fill: true,
                    tension: 0.32,
                    pointBackgroundColor: '#6B2F3C',
                    pointBorderColor: '#FFFFFF',
                    pointBorderWidth: 1.5,
                    pointRadius,
                    pointHoverRadius: 5
                },
                {
                    label: 'Просмотры страниц',
                    data: viewsData,
                    borderColor: '#A57E4F',
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    borderDash: [5, 4],
                    fill: false,
                    tension: 0.32,
                    pointBackgroundColor: '#A57E4F',
                    pointBorderColor: '#FFFFFF',
                    pointBorderWidth: 1.5,
                    pointRadius: report.period === 90 ? 0 : 2,
                    pointHoverRadius: 5
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        boxWidth: 8,
                        boxHeight: 8,
                        padding: 16,
                        color: '#4A4642',
                        font: { family: "'Manrope', sans-serif", size: isMobile ? 11 : 12, weight: '600' }
                    }
                },
                tooltip: {
                    backgroundColor: '#1F2428',
                    titleColor: '#F7F3EC',
                    bodyColor: '#F7F3EC',
                    padding: 12,
                    cornerRadius: 8,
                    titleFont: { family: "'Manrope', sans-serif", size: 12 },
                    bodyFont: { family: "'Manrope', sans-serif", size: 12 },
                    callbacks: {
                        title: items => {
                            const day = report.daily[items[0].dataIndex];
                            return day ? day.date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
                        },
                        label: ctx => ctx.dataset.label + ': ' + formatNumber(ctx.parsed.y)
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0,
                        color: '#5B5F63',
                        font: { family: "'Manrope', sans-serif", size: 11 }
                    },
                    grid: { color: 'rgba(0,0,0,0.06)' },
                    border: { display: false }
                },
                x: {
                    ticks: {
                        color: '#5B5F63',
                        maxRotation: 0,
                        autoSkip: true,
                        maxTicksLimit: ticksLimit,
                        font: { family: "'Manrope', sans-serif", size: 11 }
                    },
                    grid: { display: false },
                    border: { display: false }
                }
            }
        }
    });
}

function renderTopPages(report) {
    const container = document.getElementById('topPagesList');
    if (!container) return;
    if (!report.pages.length) {
        container.innerHTML = '<p class="stats-placeholder">За выбранный период просмотров страниц пока нет.</p>';
        return;
    }
    const maxViews = Math.max(...report.pages.map(p => p.views), 1);
    container.innerHTML = '<div class="analytics-list">' + report.pages.map((item, index) => {
        const name = STAT_PAGE_NAMES[item.page] || item.page;
        const visitors = Number(item.visitors || 0);
        return '<div class="analytics-item">' +
            '<div class="analytics-item__top">' +
                '<span class="analytics-item__label"><span class="analytics-item__rank">' + (index + 1) + '</span>' + escapeAdminHTML(name) + '</span>' +
                '<span class="analytics-item__value">' + formatNumber(item.views) + ' <small>просм.</small></span>' +
            '</div>' +
            '<div class="analytics-bar__track"><div class="analytics-bar__fill" style="width:' + Math.round(item.views / maxViews * 100) + '%"></div></div>' +
            '<div class="analytics-item__meta">' + formatNumber(visitors) + ' ' + pluralRu(visitors, 'посетитель', 'посетителя', 'посетителей') + ' · ' + item.share + '% от всех просмотров</div>' +
        '</div>';
    }).join('') + '</div>';
}

function renderTrafficSources(report) {
    const container = document.getElementById('trafficSourcesList');
    if (!container) return;
    if (!report.periodSessions.length) {
        container.innerHTML = '<p class="stats-placeholder">За выбранный период визитов пока нет.</p>';
        return;
    }
    const visible = report.sources.filter(s => s.count > 0);
    container.innerHTML = '<div class="analytics-list">' + visible.map(item => {
        return '<div class="analytics-item">' +
            '<div class="analytics-item__top">' +
                '<span class="analytics-item__label">' + escapeAdminHTML(item.label) + '</span>' +
                '<span class="analytics-item__value">' + formatNumber(item.count) + ' <small>' + item.share + '%</small></span>' +
            '</div>' +
            '<div class="analytics-bar__track"><div class="analytics-bar__fill analytics-bar__fill--source" style="width:' + item.share + '%"></div></div>' +
        '</div>';
    }).join('') + '</div>' +
    '<p class="analytics-footnote">Доля считается от визитов за выбранный период. Переходы внутри сайта источником не считаются.</p>';
}

function renderWeekdaysChart(report) {
    const container = document.getElementById('weekdaysChart');
    if (!container) return;
    if (!report.periodSessions.length) {
        container.innerHTML = '<p class="stats-placeholder">За выбранный период визитов пока нет.</p>';
        return;
    }
    const maxCount = Math.max(...report.weekdays.map(d => d.count), 1);
    container.innerHTML = '<div class="weekdays-chart">' + report.weekdays.map(day => {
        const height = day.count > 0 ? Math.max(6, Math.round(day.count / maxCount * 100)) : 0;
        return '<div class="weekday-item" aria-label="' + day.name + ': ' + day.count + '">' +
            '<div class="weekday-value">' + formatNumber(day.count) + '</div>' +
            '<div class="weekday-bar-track"><div class="weekday-bar" style="height:' + height + '%"></div></div>' +
            '<div class="weekday-label">' + day.name + '</div>' +
        '</div>';
    }).join('') + '</div>' +
    '<p class="analytics-footnote">Число визитов по дням недели за выбранный период.</p>';
}

function renderStatsQuality(report) {
    const el = document.getElementById('statsQualityNote');
    if (!el) return;
    const notes = [];
    const intro = 'С 25 декабря 2026 года все публичные страницы учитываются по новым правилам: только видимое время, без фоновых вкладок и роботов. Более ранние данные могли быть неполными — например, заявка и политика тогда не отслеживались.';
    if (report.quality.legacyPeriodCount > 0) {
        notes.push('В периоде есть старые записи без признака начала визита (' + formatNumber(report.quality.legacyPeriodCount) + '). Они восстановлены по правилу «пауза больше 30 минут — новый визит».');
    }
    if (report.quality.missingVisitorCount > 0) {
        notes.push('У части старых просмотров (' + formatNumber(report.quality.missingVisitorCount) + ') нет обезличенного ID посетителя — они входят в число просмотров, но не в число уникальных посетителей.');
    }
    el.innerHTML = '<p class="stats-quality__method">' + escapeAdminHTML(intro) + '</p>' +
        (notes.length ? '<p><strong>Как прочитаны старые данные:</strong> ' + notes.map(escapeAdminHTML).join(' ') + '</p>' : '');
    el.hidden = false;
}

// ===== 7. УПРАВЛЕНИЕ ЗАЯВКАМИ =====
let requestsCache = [];

async function updateRequestsBadge() {
    const badge = document.getElementById('requestsBadge');
    if (!badge) return;
    const { count, error } = await _supabase
        .from('requests')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'new');
    if (error) {
        console.warn('Ошибка подсчёта новых заявок:', error.message);
        return;
    }
    const n = count || 0;
    if (n > 0) {
        badge.textContent = n > 99 ? '99+' : String(n);
        badge.style.display = 'inline-flex';
    } else {
        badge.style.display = 'none';
    }
}

function renderRequestStatusBadge(status) {
    const map = {
        new: ['request-status--new', 'Новая'],
        read: ['request-status--read', 'Прочитана'],
        done: ['request-status--done', 'Обработана']
    };
    const [cls, label] = map[status] || map.new;
    return `<span class="request-status ${cls}">${label}</span>`;
}

async function renderRequestsAdmin() {
    const container = document.getElementById('requestsAdminList');
    if (!container) return;

    container.innerHTML = '<p style="padding: 20px; color: #666;">Загрузка заявок...</p>';

    const { data: requests, error } = await _supabase
        .from('requests')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = `<p style="padding:20px; color:red;">Ошибка загрузки: ${escapeAdminHTML(error.message)}</p>`;
        return;
    }

    requestsCache = requests || [];
    const filterEl = document.getElementById('requestsFilter');
    const filter = filterEl ? filterEl.value : 'all';

    let list = requestsCache;
    if (filter !== 'all') {
        list = list.filter(r => r.status === filter);
    }

    if (!list.length) {
        container.innerHTML = '<p style="padding:20px; color:#666;">Заявок нет.</p>';
        return;
    }

    container.innerHTML = list.map(req => {
        const date = new Date(req.created_at).toLocaleString('ru-RU');
        const isNew = req.status === 'new';
        const safePhone = escapeAdminHTML(req.phone);
        const phoneHref = 'tel:' + String(req.phone || '').replace(/[^0-9+]/g, '');

        return `
            <div class="admin-card request-admin-card" style="margin-bottom:16px; ${isNew ? 'border-color: var(--accent);' : ''}">
                <div class="admin-card__header" style="padding:16px 20px; gap:12px; flex-wrap:wrap;">
                    <div class="request-admin-meta">
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                            <strong style="font-size:16px; color:var(--text);">${escapeAdminHTML(req.name)}</strong>
                            ${renderRequestStatusBadge(req.status)}
                        </div>
                        <span style="font-size:13px; color:var(--text-muted);">${escapeAdminHTML(date)}</span>
                    </div>
                    <div class="request-admin-actions">
                        ${req.status === 'new' ? `<button class="admin-btn admin-btn--text" style="color: var(--accent);" onclick="updateRequestStatus('${req.id}', 'read')">Отметить прочитанной</button>` : ''}
                        ${req.status !== 'done' ? `<button class="admin-btn admin-btn--text" style="color: #2e7d32;" onclick="updateRequestStatus('${req.id}', 'done')">Обработана</button>` : ''}
                        <button class="admin-icon-btn admin-icon-btn--delete" onclick="deleteRequest('${req.id}')" title="Удалить">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="admin-card__body" style="padding:16px 20px;">
                    <p style="margin:0 0 10px; font-size:15px;">
                        Телефон: <a class="request-admin-phone" href="${phoneHref}">${safePhone}</a>
                    </p>
                    <p style="margin:0 0 10px; font-size:14px; color: var(--text-muted);">
                        Удобное время: <strong style="color:var(--text);">${escapeAdminHTML(req.preferred_time || 'Любое время')}</strong>
                    </p>
                    ${req.message ? `
                        <div style="margin-top: 10px; padding: 12px 14px; background: var(--bg-soft); border-radius: 8px; border-left: 3px solid var(--brass); font-size: 14px; line-height: 1.6; color: var(--text);">
                            ${escapeAdminHTML(req.message)}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

window.updateRequestStatus = async (id, status) => {
    const { error } = await _supabase
        .from('requests')
        .update({ status })
        .eq('id', id);
    if (error) {
        alert('Ошибка сохранения статуса: ' + error.message);
        return;
    }
    await renderRequestsAdmin();
    await updateRequestsBadge();
};

window.deleteRequest = async (id) => {
    if (!confirm('Удалить эту заявку навсегда?')) return;
    const { error } = await _supabase
        .from('requests')
        .delete()
        .eq('id', id);
    if (error) {
        alert('Ошибка удаления: ' + error.message);
        return;
    }
    await renderRequestsAdmin();
    await updateRequestsBadge();
};

// Делегирование клика по кнопке удаления отзыва
document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-review-id]');
    if (!btn) return;
    const id = btn.dataset.reviewId;
    const photoUrl = btn.dataset.photoUrl || null;
    deleteReview(id, photoUrl);
});
