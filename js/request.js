(() => {
    const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu';
    const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    const form = document.getElementById('requestForm');
    const successBlock = document.getElementById('requestSuccess');
    const successTextEl = document.getElementById('requestSuccessText');
    const againBtn = document.getElementById('requestAgainBtn');
    const errorEl = document.getElementById('requestError');
    const submitBtn = document.getElementById('requestSubmitBtn');

    const nameInput = document.getElementById('requestName');
    const phoneInput = document.getElementById('requestPhone');
    const dateInput = document.getElementById('requestDate');
    const customTimeField = document.getElementById('requestCustomTimeField');
    const customTimeInput = document.getElementById('requestCustomTime');
    const messageInput = document.getElementById('requestMessage');
    const websiteInput = document.getElementById('requestWebsite');
    const agreeInput = document.getElementById('requestAgree');
    const leadEl = document.getElementById('requestLead');

    // Звонки ежедневно с 11:00 до 21:00 (по Оренбургу, UTC+5)
    const CALL_START_HOUR = 11;
    const CALL_END_HOUR = 21;
    const MAX_DAYS_AHEAD = 60; // максимум на сколько дней вперёд можно оставить заявку

    function getOrenburgNow() {
        const formatter = new Intl.DateTimeFormat('ru-RU', {
            timeZone: 'Asia/Yekaterinburg',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });
        const parts = formatter.formatToParts(new Date()).reduce((acc, p) => {
            acc[p.type] = p.value;
            return acc;
        }, {});
        const rawHour = Number(parts.hour);
        return {
            year: Number(parts.year),
            month: Number(parts.month),
            day: Number(parts.day),
            hour: rawHour === 24 ? 0 : rawHour,
            minute: Number(parts.minute)
        };
    }

    function formatDateISO(year, month, day) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    function addDaysOrenburg(now, days) {
        const d = new Date(Date.UTC(now.year, now.month - 1, now.day + days));
        return formatDateISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }

    function formatRuDate(iso) {
        const [y, m, d] = String(iso || '').split('-');
        if (!y || !m || !d) return iso;
        return `${d}.${m}.${y}`;
    }

    function showError(msg) {
        if (!errorEl) return;
        errorEl.textContent = msg;
        errorEl.classList.toggle('active', Boolean(msg));
    }

    function normalizePhone(raw) {
        return String(raw || '').trim();
    }

    function isValidPhone(phone) {
        const cleaned = phone.replace(/[^\d+]/g, '');
        const digits = cleaned.replace(/\D/g, '');
        return /^[+\d][\d\s\-\(\)]{9,19}$/.test(phone) && digits.length >= 10 && digits.length <= 15;
    }

    function toggleCustomTime() {
        const mode = document.querySelector('input[name="time_mode"]:checked')?.value || 'any';
        const isCustom = mode === 'custom';
        if (customTimeField) customTimeField.hidden = !isCustom;
        if (!isCustom && customTimeInput) customTimeInput.value = '';
    }

    function initDateConstraints() {
        if (!dateInput) return;
        const now = getOrenburgNow();
        // Заявка всегда минимум на завтра: сегодня оставлять нельзя,
        // чтобы не проверять админку каждые 10 минут.
        const minDate = addDaysOrenburg(now, 1);
        const maxDate = addDaysOrenburg(now, MAX_DAYS_AHEAD);

        dateInput.min = minDate;
        dateInput.max = maxDate;

        if (!dateInput.value || dateInput.value < minDate || dateInput.value > maxDate) {
            dateInput.value = minDate;
        }
    }

    function updateLead() {
        if (!leadEl) return;
        const now = getOrenburgNow();
        const offline = now.hour < CALL_START_HOUR || now.hour >= CALL_END_HOUR;

        if (offline) {
            leadEl.innerHTML =
                'Сейчас мы не звоним (принимаем звонки ежедневно с 11:00 до 21:00).<br>' +
                'Оставьте заявку на удобный день — начиная с завтрашнего. Перезвоним в выбранное время (с 11:00 до 21:00).';
        } else {
            leadEl.innerHTML =
                'Оставьте заявку на другой день (начиная с завтрашнего) — перезвоним в удобное время (с 11:00 до 21:00).<br>' +
                'Мастерская: ПН–СБ 11:00–17:00, ВС — выходной.';
        }
    }

    function resetForm() {
        form.reset();
        initDateConstraints();
        updateLead();
        toggleCustomTime();
        showError('');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Отправить заявку';
        }
    }

    function getSuccessMessage(preferredTime) {
        const t = String(preferredTime || '').trim();
        if (t.includes('в течение дня')) {
            const datePart = t.split(',')[0];
            return `Перезвоним ${datePart} в течение дня (с 11:00 до 21:00).`;
        }
        if (t.includes(' в ')) {
            const [datePart, timePart] = t.split(' в ');
            return `Перезвоним ${datePart} в ${timePart}.`;
        }
        return `Перезвоним: ${t}.`;
    }

    // Инициализация при загрузке
    initDateConstraints();
    updateLead();
    toggleCustomTime();

    document.querySelectorAll('input[name="time_mode"]').forEach(radio => {
        radio.addEventListener('change', toggleCustomTime);
    });

    if (againBtn) {
        againBtn.addEventListener('click', () => {
            successBlock.hidden = true;
            form.hidden = false;
            resetForm();
            setTimeout(() => nameInput?.focus(), 50);
        });
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            showError('');

            // honeypot
            if (websiteInput && websiteInput.value.trim() !== '') {
                return;
            }

            const name = (nameInput?.value || '').trim();
            const phone = normalizePhone(phoneInput?.value);
            const dateVal = dateInput?.value || '';
            const timeMode = document.querySelector('input[name="time_mode"]:checked')?.value || 'any';
            const customTime = (customTimeInput?.value || '').trim();
            const message = (messageInput?.value || '').trim();

            if (name.length < 2 || /\d/.test(name)) {
                showError('Укажите имя (минимум 2 буквы, без цифр).');
                return;
            }
            if (!isValidPhone(phone)) {
                showError('Укажите корректный телефон (не менее 10 цифр).');
                return;
            }
            const now = getOrenburgNow();
            const todayISO = formatDateISO(now.year, now.month, now.day);

            if (!dateVal) {
                showError('Выберите дату звонка.');
                return;
            }
            if (dateVal <= todayISO || (dateInput.min && dateVal < dateInput.min)) {
                showError('Заявка оформляется начиная с завтрашнего дня. Выберите, пожалуйста, другой день.');
                dateInput?.focus();
                return;
            }

            let preferred_time = '';
            const ruDate = formatRuDate(dateVal);

            if (timeMode === 'custom') {
                if (!customTime) {
                    showError('Укажите время звонка (с 11:00 до 21:00).');
                    customTimeInput?.focus();
                    return;
                }
                const [hh, mm] = customTime.split(':').map(Number);
                if (
                    Number.isNaN(hh) || Number.isNaN(mm) ||
                    hh < CALL_START_HOUR ||
                    hh > CALL_END_HOUR ||
                    (hh === CALL_END_HOUR && mm > 0)
                ) {
                    showError('Время звонка должно быть с 11:00 до 21:00.');
                    return;
                }

                preferred_time = `${ruDate} в ${customTime}`;
            } else {
                preferred_time = `${ruDate}, в течение дня (11:00–21:00)`;
            }

            if (!agreeInput || !agreeInput.checked) {
                showError('Необходимо согласие на обработку персональных данных.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Отправка...';
            }

            let visitorId = null;
            try { visitorId = localStorage.getItem('atelier_visitor_id'); } catch (e) {}

            const { error } = await client
                .from('requests')
                .insert([{
                    name,
                    phone,
                    preferred_time,
                    message: message || null,
                    status: 'new',
                    visitor_id: visitorId
                }]);

            if (error) {
                console.error('Ошибка отправки заявки:', error);
                showError('Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Отправить заявку';
                }
                return;
            }

            form.hidden = true;
            if (successTextEl) {
                successTextEl.textContent = getSuccessMessage(preferred_time);
            }
            if (successBlock) {
                successBlock.hidden = false;
                successBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            resetForm();
        });
    }
})();