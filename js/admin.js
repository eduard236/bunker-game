// ===== ПОДКЛЮЧЕНИЕ К SUPABASE =====
const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===== ПРОВЕРКА: ПУСКАТЬ ЛИ В АДМИНКУ? =====
async function checkAdminAuth() {
    const { data: { session } } = await _supabase.auth.getSession();
    if (!session) {
        window.location.href = 'index.html';
    }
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
    if (newPass.length < 6) {
        alert('Пароль должен быть не менее 6 символов!');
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
            periodBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentPeriod = parseInt(btn.dataset.period);
            renderStatsAdmin();
        });
    });
});

// ===== ПРАВИЛЬНЫЙ ВЫХОД ИЗ СИСТЕМЫ =====
const logoutBtns = document.querySelectorAll(
    '.admin-nav__link--exit, .admin-sidebar__bottom .admin-btn--text, #settingsLogoutBtn'
);
logoutBtns.forEach(btn => {
    btn.addEventListener('click', async (e) => {
        e.preventDefault();
        await _supabase.auth.signOut();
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

// ===== СТАТИСТИКА ПОСЕЩЕНИЙ (ТОЧНАЯ: СЕССИИ + ПРОСМОТРЫ) =====
let visitsChart = null;
let currentPeriod = 7;

function isSessionStart(v) {
    // Старые записи без поля (null/undefined) считаем стартом сессии
    return v.is_session_start !== false;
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

async function renderStatsAdmin() {
    try {
        // Берём данные за последние 95 дней (хватает для 90-дневного графика и сравнений)
        const sinceDate = new Date(Date.now() - 95 * 24 * 60 * 60 * 1000);
        const allVisits = await fetchAllVisitsSince(sinceDate.toISOString());

        if (!allVisits || allVisits.length === 0) {
            showEmptyStats();
            return;
        }

        // Сессии — только строки, где is_session_start !== false
        const sessionVisits = allVisits.filter(isSessionStart);

        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        const yesterdayStart = new Date(todayStart);
        yesterdayStart.setDate(yesterdayStart.getDate() - 1);

        // 7 дней включая сегодня: дни 0..-6
        const weekStart = new Date(todayStart);
        weekStart.setDate(weekStart.getDate() - 6);

        // Предыдущие 7 дней: дни -7..-13
        const prevWeekStart = new Date(todayStart);
        prevWeekStart.setDate(prevWeekStart.getDate() - 13);

        // 30 дней включая сегодня: дни 0..-29
        const monthStart = new Date(todayStart);
        monthStart.setDate(monthStart.getDate() - 29);

        // Предыдущие 30 дней: дни -30..-59
        const prevMonthStart = new Date(todayStart);
        prevMonthStart.setDate(prevMonthStart.getDate() - 59);

        let today = 0, yesterday = 0, week = 0, month = 0, prevWeek = 0, prevMonth = 0;

        sessionVisits.forEach(v => {
            const d = new Date(v.visited_at);

            if (d >= todayStart) today++;
            if (d >= yesterdayStart && d < todayStart) yesterday++;
            if (d >= weekStart) week++;
            if (d >= monthStart) month++;
            if (d >= prevWeekStart && d < weekStart) prevWeek++;
            if (d >= prevMonthStart && d < monthStart) prevMonth++;
        });

        // Уникальные посетители за 30 дней
        const uniqueVisitorsMonth = new Set();
        const newVisitorsMonth = new Set();
        const returningVisitorsMonth = new Set();

        allVisits.forEach(v => {
            const d = new Date(v.visited_at);
            if (!v.visitor_id || d < monthStart) return;

            uniqueVisitorsMonth.add(v.visitor_id);
            if (v.is_new) {
                newVisitorsMonth.add(v.visitor_id);
            } else {
                returningVisitorsMonth.add(v.visitor_id);
            }
        });

        // Карточки (считают сессии)
        updateStatCard('statToday', today, yesterday, 'дн');
        updateStatCard('statWeek', week, prevWeek, 'нед');
        updateStatCard('statMonth', month, prevMonth, 'мес');

        const avgDay = month > 0 ? (month / 30).toFixed(1) : '0';
        const avgEl = document.getElementById('statAvgDay');
        if (avgEl) avgEl.textContent = avgDay;

        // Новые и вернувшиеся (уникальные посетители за 30 дней)
        const newCount = newVisitorsMonth.size;
        const returningCount = [...returningVisitorsMonth]
            .filter(id => !newVisitorsMonth.has(id)).length;

        const newEl = document.getElementById('statNew');
        const retEl = document.getElementById('statReturning');
        if (newEl) newEl.textContent = newCount;
        if (retEl) retEl.textContent = returningCount;

        // График и блоки
        renderVisitsChart(sessionVisits, currentPeriod); // график — по сессиям
        renderTopPages(allVisits);                       // топ страниц — по всем просмотрам
        renderTrafficSources(sessionVisits);             // источники — по стартам сессий
        renderWeekdaysChart(sessionVisits);              // дни недели — по сессиям

    } catch (err) {
        console.error('Ошибка статистики:', err);
    }
}

function updateStatCard(elementId, current, previous, periodLabel) {
    const valueEl = document.getElementById(elementId);
    const trendEl = document.getElementById('trend' + elementId.replace('stat', ''));

    if (!valueEl) return;
    valueEl.textContent = current;

    if (!trendEl || previous === 0) {
        if (trendEl) trendEl.innerHTML = '<span class="stat-card__trend--neutral">—</span>';
        return;
    }

    const change = ((current - previous) / previous) * 100;
    const isUp = change > 0;
    const isDown = change < 0;
    const changePercent = Math.abs(change).toFixed(0);

    if (isUp) {
        trendEl.innerHTML = `<span class="stat-card__trend--up">↑ ${changePercent}% за ${periodLabel}</span>`;
    } else if (isDown) {
        trendEl.innerHTML = `<span class="stat-card__trend--down">↓ ${changePercent}% за ${periodLabel}</span>`;
    } else {
        trendEl.innerHTML = '<span class="stat-card__trend--neutral">— без изменений</span>';
    }
}

function showEmptyStats() {
    const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };
    setText('statToday', '0');
    setText('statWeek', '0');
    setText('statMonth', '0');
    setText('statAvgDay', '0');
    setText('statNew', '0');
    setText('statReturning', '0');

    ['trendToday', 'trendWeek', 'trendMonth'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '';
    });

    ['topPagesList', 'trafficSourcesList', 'weekdaysChart'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '<p style="color: var(--text-soft); text-align: center;">Данных пока нет</p>';
    });
}

function getLocalDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function renderVisitsChart(sessionVisits, days = 30) {
    const daysData = {};
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        d.setDate(d.getDate() - i);
        daysData[getLocalDateKey(d)] = 0;
    }

    sessionVisits.forEach(v => {
        const key = getLocalDateKey(new Date(v.visited_at));
        if (key in daysData) {
            daysData[key]++;
        }
    });

    const labels = Object.keys(daysData).map(key => {
        const [y, m, d] = key.split('-').map(Number);
        return new Date(y, m - 1, d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    });
    const values = Object.values(daysData);

    const ctx = document.getElementById('visitsChart');
    if (!ctx) return;

    if (visitsChart) {
        visitsChart.destroy();
    }

    visitsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Посещения',
                data: values,
                borderColor: '#6B2F3C',
                backgroundColor: 'rgba(107, 47, 60, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.3,
                pointBackgroundColor: '#6B2F3C',
                pointRadius: 3,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#1F2428',
                    titleColor: '#F7F3EC',
                    bodyColor: '#F7F3EC',
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: (ctx) => `Сессий: ${ctx.parsed.y}`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1,
                        color: '#5B5F63',
                        precision: 0
                    },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                x: {
                    ticks: {
                        color: '#5B5F63',
                        maxRotation: 45,
                        minRotation: 0
                    },
                    grid: { display: false }
                }
            }
        }
    });
}

function renderTopPages(allVisits) {
    const container = document.getElementById('topPagesList');
    if (!container) return;

    if (!allVisits || allVisits.length === 0) {
        container.innerHTML = '<p style="color: var(--text-soft); text-align: center;">Данных пока нет</p>';
        return;
    }

    const pageCounts = {};
    const pageVisitors = {};

    const pageNames = {
        'index': 'Главная',
        'reviews': 'Отзывы',
        'privacy': 'Политика',
        'request': 'Заявка'
    };

    allVisits.forEach(v => {
        const page = v.page || 'index';
        pageCounts[page] = (pageCounts[page] || 0) + 1;

        if (v.visitor_id) {
            if (!pageVisitors[page]) pageVisitors[page] = new Set();
            pageVisitors[page].add(v.visitor_id);
        }
    });

    const sorted = Object.entries(pageCounts).sort((a, b) => b[1] - a[1]);
    const total = allVisits.length;
    const maxCount = sorted[0]?.[1] || 1;

    const legend = `
        <div style="font-size:11px; color:var(--text-soft); margin-bottom:10px; text-align:right;">
            просмотры / уник. (доля)
        </div>
    `;

    container.innerHTML = legend + sorted.map(([page, count]) => {
        const unique = pageVisitors[page] ? pageVisitors[page].size : 0;
        const percent = Math.round((count / total) * 100);
        const barWidth = Math.round((count / maxCount) * 100);
        const name = pageNames[page] || page;

        return `
            <div class="analytics-item">
                <div class="analytics-item__top">
                    <span class="analytics-item__label">${name}</span>
                    <span class="analytics-item__value" title="Просмотры / уникальные посетители (доля от всех просмотров)">
                        ${count} / ${unique} (${percent}%)
                    </span>
                </div>
                <div class="analytics-bar__track">
                    <div class="analytics-bar__fill" style="width: ${barWidth}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderTrafficSources(sessionVisits) {
    const container = document.getElementById('trafficSourcesList');
    if (!container) return;

    if (!sessionVisits || sessionVisits.length === 0) {
        container.innerHTML = '<p style="color: var(--text-soft); text-align: center;">Данных пока нет</p>';
        return;
    }

    const sources = {
        'Напрямую': 0,
        'Поиск': 0,
        'VK': 0,
        'MAX': 0,
        'Telegram': 0,
        'Другое': 0
    };

    sessionVisits.forEach(v => {
        const ref = (v.referrer || '').toLowerCase();

        if (ref.includes('vk.') || ref.includes('vk.com')) {
            sources['VK']++;
        } else if (ref.includes('max') || ref.includes('max.ru')) {
            sources['MAX']++;
        } else if (ref.includes('telegram') || ref.includes('t.me')) {
            sources['Telegram']++;
        } else if (ref.includes('google') || ref.includes('yandex') || ref.includes('яндекс')) {
            sources['Поиск']++;
        } else if (ref) {
            sources['Другое']++;
        } else {
            sources['Напрямую']++;
        }
    });

    const sorted = Object.entries(sources).sort((a, b) => b[1] - a[1]);
    const total = sessionVisits.length;
    const maxCount = sorted[0]?.[1] || 1;

    container.innerHTML = sorted.map(([source, count]) => {
        const percent = Math.round((count / total) * 100);
        const barWidth = Math.round((count / maxCount) * 100);

        return `
            <div class="analytics-item">
                <div class="analytics-item__top">
                    <span class="analytics-item__label">${source}</span>
                    <span class="analytics-item__value">${count} (${percent}%)</span>
                </div>
                <div class="analytics-bar__track">
                    <div class="analytics-bar__fill" style="width: ${barWidth}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderWeekdaysChart(sessionVisits) {
    const container = document.getElementById('weekdaysChart');
    if (!container) return;

    if (!sessionVisits || sessionVisits.length === 0) {
        container.innerHTML = '<p style="color: var(--text-soft); text-align: center;">Данных пока нет</p>';
        return;
    }

    const weekdays = [0, 0, 0, 0, 0, 0, 0];
    const weekdayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

    sessionVisits.forEach(v => {
        const day = new Date(v.visited_at).getDay();
        weekdays[day]++;
    });

    const maxCount = Math.max(...weekdays) || 1;

    container.innerHTML = `
        <div class="weekdays-chart">
            ${weekdays.map((count, index) => {
                const height = Math.round((count / maxCount) * 100);
                return `
                    <div class="weekday-item">
                        <div class="weekday-bar" style="height: ${height}%" data-value="${count}"></div>
                        <div class="weekday-label">${weekdayNames[index]}</div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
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