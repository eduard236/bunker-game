// =========================================================
// АТЕЛЬЕ | ОРЕНБУРГ — интерактив
// Функциональность полностью сохранена
// =========================================================

// ===== ПОДКЛЮЧЕНИЕ К SUPABASE =====
const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co'; // Ваш URL из настроек Supabase
const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu'; // Ваш anon ключ
// Если библиотека Supabase не загрузилась (нет интернета), сайт не должен
// ломаться целиком: поиск и статичные разделы продолжат работать.
let _supabase = null;
if (typeof supabase !== 'undefined' && supabase) {
    try {
        _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } catch (e) {
        console.warn('Supabase недоступен, работаем с резервными данными:', e);
    }
}
window.__atelierSupabase = _supabase;

// ===== АККОРДЕОН =====
const accordionHeaders = document.querySelectorAll('.accordion__header');
accordionHeaders.forEach(header => {
    header.addEventListener('click', () => {
        const content = header.nextElementSibling;
        if (!content) return;
        const isActive = content.classList.toggle('active');
        header.setAttribute('aria-expanded', isActive);
        const icon = header.querySelector('.accordion__icon');
        if (icon) {
            icon.textContent = isActive ? '−' : '+';
        }
    });
});

// ===== ПЛАВНЫЙ СКРОЛЛ =====
const anchorLinks = document.querySelectorAll('a[href^="#"]');
anchorLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (href === '#') return;
        e.preventDefault();
        const targetId = href.substring(1);
        const targetElement = document.getElementById(targetId);
        if (targetElement) {
            const smooth = !document.documentElement.classList.contains('a11y-large');
            targetElement.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
        }
    });
});

// ===== БУРГЕР-МЕНЮ =====
const burger = document.querySelector('.burger');
const nav = document.querySelector('.nav');

if (burger && nav) {
    const navLinks = document.querySelectorAll('.nav__link');
    const closeMenuBtn = document.getElementById('closeMenuBtn');

    const closeMenu = () => {
        burger.classList.remove('active');
        nav.classList.remove('active');
        burger.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
    };

    burger.addEventListener('click', () => {
    burger.classList.toggle('active');
    nav.classList.toggle('active');
    const isOpen = nav.classList.contains('active');
    burger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    document.body.style.overflow = isOpen ? 'hidden' : '';
});

    if (closeMenuBtn) {
        closeMenuBtn.addEventListener('click', closeMenu);
    }

    navLinks.forEach(link => {
        link.addEventListener('click', closeMenu);
    });
}

// ===== ПЛАВАЮЩАЯ КНОПКА =====
const floatingBtn = document.getElementById('floatingBtn');
const floatingMenu = document.getElementById('floatingMenu');

if (floatingBtn && floatingMenu) {
    floatingBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isActive = floatingMenu.classList.toggle('active');
        floatingBtn.setAttribute('aria-expanded', isActive);
    });

    document.addEventListener('click', (e) => {
        if (!floatingMenu.contains(e.target) && !floatingBtn.contains(e.target)) {
            floatingMenu.classList.remove('active');
            floatingBtn.setAttribute('aria-expanded', 'false');
        }
    });

    let scrollTimeout;
    window.addEventListener('scroll', () => {
        if (floatingMenu.classList.contains('active')) {
            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(() => {
                floatingMenu.classList.remove('active');
                floatingBtn.setAttribute('aria-expanded', 'false');
            }, 100);
        }
    });
}

// ===== ЗАКРЫТИЕ МЕНЮ И МОДАЛКИ ПО ESCAPE =====
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (nav && nav.classList.contains('active')) {
            burger.classList.remove('active');
            nav.classList.remove('active');
            document.body.style.overflow = '';
        }
        if (floatingMenu && floatingMenu.classList.contains('active')) {
            floatingMenu.classList.remove('active');
            if (floatingBtn) floatingBtn.setAttribute('aria-expanded', 'false');
        }
    }
});

// ===== ДИНАМИЧЕСКИЙ ГОД В ПОДВАЛЕ =====
const yearElement = document.getElementById('current-year');
if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}

// ===== МОДАЛЬНОЕ ОКНО FAQ =====
const faqModal = document.getElementById('faqModal');
const openFaqBtn = document.getElementById('openFaqBtn');
const closeFaqBtn = document.getElementById('closeFaqBtn');
const faqModalOverlay = document.getElementById('faqModalOverlay');

function openFaqModal() {
    if (faqModal) {
        faqModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeFaqModal() {
    if (faqModal) {
        faqModal.classList.remove('active');
        document.body.style.overflow = '';
    }
}

if (openFaqBtn) {
    openFaqBtn.addEventListener('click', openFaqModal);
}

if (closeFaqBtn) {
    closeFaqBtn.addEventListener('click', closeFaqModal);
}

if (faqModalOverlay) {
    faqModalOverlay.addEventListener('click', closeFaqModal);
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && faqModal && faqModal.classList.contains('active')) {
        closeFaqModal();
    }
});

// ===== МЕНЮ СВИТЕРОВ =====
const sweatersOrderBtn = document.getElementById('sweatersOrderBtn');
const sweatersMenu = document.getElementById('sweatersMenu');

if (sweatersOrderBtn && sweatersMenu) {
    sweatersOrderBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sweatersMenu.classList.toggle('active');
    });

    document.addEventListener('click', (e) => {
        if (!sweatersMenu.contains(e.target) && !sweatersOrderBtn.contains(e.target)) {
            sweatersMenu.classList.remove('active');
        }
    });
}

// ===== МОДАЛЬНОЕ ОКНО АДМИНКИ =====
const adminModal = document.getElementById('adminModal');
const openAdminLoginBtn = document.getElementById('openAdminLoginBtn');
const closeAdminBtn = document.getElementById('closeAdminBtn');
const adminModalOverlay = document.getElementById('adminModalOverlay');
const adminLoginForm = document.getElementById('adminLoginForm');
const adminPasswordInput = document.getElementById('adminPassword');
// ===== ГЛАЗИК ДЛЯ ПАРОЛЯ В АДМИНКЕ =====
const toggleAdminPassword = document.getElementById('toggleAdminPassword');

if (toggleAdminPassword && adminPasswordInput) {
    toggleAdminPassword.addEventListener('click', () => {
        const isPassword = adminPasswordInput.type === 'password';
        adminPasswordInput.type = isPassword ? 'text' : 'password';

        const eyeOpen = toggleAdminPassword.querySelector('.eye-open');
        const eyeClosed = toggleAdminPassword.querySelector('.eye-closed');

        if (eyeOpen && eyeClosed) {
            eyeOpen.style.display = isPassword ? 'none' : 'block';
            eyeClosed.style.display = isPassword ? 'block' : 'none';
        }

        toggleAdminPassword.setAttribute(
            'aria-label',
            isPassword ? 'Скрыть пароль' : 'Показать пароль'
        );
    });
}
const adminError = document.getElementById('adminError');

function openAdminModal() {
    if (adminModal) {
        adminModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        setTimeout(() => adminPasswordInput.focus(), 100); // Автофокус на поле
    }
}

function closeAdminModal() {
        if (adminPasswordInput) adminPasswordInput.type = 'password';
    const toggleBtn = document.getElementById('toggleAdminPassword');
    if (toggleBtn) {
        const eyeOpen = toggleBtn.querySelector('.eye-open');
        const eyeClosed = toggleBtn.querySelector('.eye-closed');
        if (eyeOpen) eyeOpen.style.display = 'block';
        if (eyeClosed) eyeClosed.style.display = 'none';
    }
    if (adminModal) {
        adminModal.classList.remove('active');
        document.body.style.overflow = '';
        adminLoginForm.reset();
        adminError.classList.remove('active');
    }
}

if (openAdminLoginBtn) openAdminLoginBtn.addEventListener('click', openAdminModal);
if (closeAdminBtn) closeAdminBtn.addEventListener('click', closeAdminModal);
if (adminModalOverlay) adminModalOverlay.addEventListener('click', closeAdminModal);

// Обработка отправки формы
if (adminLoginForm) {
    adminLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault(); 
        
        const enteredPassword = adminPasswordInput.value;
        
        // Пытаемся официально войти в Supabase
        const { data, error } = await _supabase.auth.signInWithPassword({
            email: 'admin@atelier.ru', // Тот email, который вы создали в Supabase
            password: enteredPassword
        });

        if (!error && data.user) {
            // Если пароль верный и база нас узнала — перекидываем в админку
            window.location.href = 'admin.html'; 
        } else {
            // Если пароль неверный — показываем ошибку
            adminError.classList.add('active');
            adminPasswordInput.value = ''; 
            adminPasswordInput.focus();
            setTimeout(() => adminError.classList.remove('active'), 3000);
        }
    });
}

// ===== ДИНАМИЧЕСКИЙ ПРАЙС ИЗ SUPABASE =====
async function renderPriceOnMainSite() {
    const priceContainer = document.getElementById('dynamic-price-container');
    if (!priceContainer) return;

    let categories = null;

    // Основной источник — актуальный прайс из Supabase.
    if (_supabase) {
        try {
            const { data, error } = await _supabase
                .from('categories')
                .select(`
                    id, 
                    title, 
                    items ( id, name, price )
                `)
                .order('id', { ascending: true });
            if (!error && Array.isArray(data) && data.length) categories = data;
            else if (error) console.warn('Не удалось загрузить прайс из Supabase, используем резервную копию:', error);
        } catch (e) {
            console.warn('Не удалось загрузить прайс из Supabase, используем резервную копию:', e);
        }
    }

    // Если интернета или Supabase нет, сайт показывает синхронизированную
    // резервную копию из js/data.js — те же цены, что и в умном поиске.
    if (!categories && typeof fullPriceData !== 'undefined' && Array.isArray(fullPriceData) && fullPriceData.length) {
        categories = JSON.parse(JSON.stringify(fullPriceData));
    }
    if (!categories) {
        priceContainer.innerHTML = '<p style="text-align:center; color: var(--text-muted); padding: 20px 0;">Не удалось загрузить прайс. Позвоните нам — назовём цены.</p>';
        return;
    }

        // Сортируем услуги внутри каждой категории по их ID (по возрастанию)
    categories.forEach(cat => {
        if (cat.items) {
            cat.items.sort((a, b) => a.id - b.id);
        }
    });

    let html = '';

    categories.forEach((cat) => {
        // Если в категории нет услуг, пропускаем
        if (!cat.items || cat.items.length === 0) return;

        const listItems = cat.items.map(item => `
            <li><span>${item.name}</span><span>${item.price !== 'договорная' && item.price !== 'Не делаем' ? item.price + ' ₽' : item.price}</span></li>
        `).join('');

        html += `
            <div class="accordion">
                <button class="accordion__header" aria-expanded="false">
                    <span>${cat.title}</span>
                    <span class="accordion__icon">+</span>
                </button>
                <div class="accordion__content">
                    <ul class="price-list">
                        ${listItems}
                    </ul>
                </div>
            </div>
        `;
    });

    priceContainer.innerHTML = html;
    
    // Навешиваем клики для аккордеона
    const newAccordionHeaders = priceContainer.querySelectorAll('.accordion__header');
    newAccordionHeaders.forEach(header => {
        header.addEventListener('click', () => {
            const content = header.nextElementSibling;
            const isActive = content.classList.toggle('active');
            header.setAttribute('aria-expanded', isActive);
            const icon = header.querySelector('.accordion__icon');
            if (icon) icon.textContent = isActive ? '−' : '+';
        });
    });
}

// Запускаем отрисовку
renderPriceOnMainSite().catch(e => console.warn('Ошибка загрузки прайса:', e));

// ===== ДИНАМИЧЕСКИЕ УСЛУГИ И ТЕКСТЫ НА ГЛАВНОЙ =====
function renderDynamicContent() {
    const defaultsTexts =
        (typeof defaultTextsData !== 'undefined' && defaultTextsData) ? defaultTextsData : {};

    let textsData = defaultsTexts;
    try {
        const saved = JSON.parse(localStorage.getItem('atelier_texts') || 'null');
        if (saved && typeof saved === 'object') {
            textsData = { ...defaultsTexts, ...saved };
        }
    } catch (e) {
        console.warn('Ошибка чтения atelier_texts:', e);
    }

    const heroTitleEl = document.querySelector('.hero__title');
    const heroSubEl = document.querySelector('.hero__subtitle');

    if (heroTitleEl && textsData.heroTitle) {
        // Обычный заголовок может менять администратор. В режиме для слабовидящих
        // вместо длинного слогана показываем короткое понятное описание.
        heroTitleEl.innerHTML =
            '<span class="a11y-normal">' + textsData.heroTitle + '</span>' +
            '<span class="a11y-alt">Пошив и ремонт одежды в Оренбурге</span>';
    }
    if (heroSubEl && textsData.heroSubtitle) heroSubEl.textContent = textsData.heroSubtitle;

    const defaultsServices =
        (typeof defaultServicesData !== 'undefined' && Array.isArray(defaultServicesData))
            ? defaultServicesData
            : [];

    let servicesData = defaultsServices;
    try {
        const saved = JSON.parse(localStorage.getItem('atelier_services') || 'null');
        if (Array.isArray(saved) && saved.length) {
            servicesData = saved;
        }
    } catch (e) {
        console.warn('Ошибка чтения atelier_services:', e);
    }

    const servicesGrid = document.querySelector('.services__grid');

    if (servicesGrid && servicesData.length > 0) {
        const defaultIcons = [
            '<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M6 9c1 1 1 5 0 6"/><path d="M18 9c-1 1-1 5 0 6"/>',
            '<path d="M2 18V7"/><path d="M22 18v-5a3 3 0 0 0-3-3H10v8"/><path d="M2 16h20"/><path d="M6 10v3"/>',
            '<path d="M8 3l4 2 4-2 5 4-3 3v10H6V10L3 7z"/>',
            '<path d="M8 3l4 2 4-2 5 4-3 3v11H6V10L3 7z"/><path d="M12 5v15"/>',
            '<path d="M2 3h20"/><path d="M6 3v18"/><path d="M18 3v18"/><path d="M10 3c0 6 4 6 4 18"/><path d="M14 3c0 6-4 6-4 18"/>',
            '<path d="M12 3v14"/><path d="M9 5h6"/><path d="M9 8h6"/><path d="M9 11h6"/><path d="M9 14h6"/><rect x="10" y="17" width="4" height="4" rx="1"/>'
        ];

        let html = '';
        servicesData.forEach((srv, index) => {
            const iconPath = defaultIcons[index] || defaultIcons[0];
            html += `
                <div class="service-card">
                    <div class="service-card__icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                            ${iconPath}
                        </svg>
                    </div>
                    <h3 class="service-card__title">${srv.title}</h3>
                    <p class="service-card__text">${srv.desc}</p>
                </div>
            `;
        });
        servicesGrid.innerHTML = html;
    }
}

// Запускаем
renderDynamicContent();

// ===== ДИНАМИЧЕСКИЕ КОНТАКТЫ НА САЙТЕ =====
async function renderContactsOnSite() {
    let contactsData = {
        phoneMain: "+79226214535",
        phoneAdd: "+79677753473",
        address: "г. Оренбург,<br>ул. Братьев Башиловых, 9",
        maxLink: "https://max.ru/u/f9LHodD0cOJqVEyPuXk_Nz_fNTE24ton5Qwi4z__mgrRxpgrj1htF1a34sU",
        vkLink: "https://vk.ru/hsiye"
    };

    // Берем данные из базы
    const { data } = await _supabase.from('settings').select('value').eq('key', 'contacts').single();
    if (data && data.value) {
        try {
            const parsed = JSON.parse(data.value);
            if (parsed && typeof parsed === 'object') {
                contactsData = { ...contactsData, ...parsed };
            }
        } catch (e) {
            console.warn('Ошибка чтения контактов из БД:', e);
        }
    }

    // 1. Меняем телефоны в шапке
    const phoneMainLink = document.querySelector('.header__phone');
    if (phoneMainLink) {
        phoneMainLink.href = 'tel:' + contactsData.phoneMain.replace(/[^0-9+]/g, '');
        phoneMainLink.querySelector('.header__phone-text').textContent = contactsData.phoneMain;
    }

        // Меняем ссылки на соцсети, ИГНОРИРУЯ кнопки в подвале (Отдел контроля качества)
    const maxLinks = document.querySelectorAll('a[href*="max.ru"]:not(.footer__legal-btn)');
    maxLinks.forEach(link => link.href = contactsData.maxLink);

    const vkLinks = document.querySelectorAll('a[href*="vk.ru"]:not(.footer__legal-btn)');
    vkLinks.forEach(link => link.href = contactsData.vkLink);

    // 3. Меняем адрес
    const addressEl = document.querySelector('.contacts__address');
    if (addressEl) addressEl.innerHTML = contactsData.address;

    // 4. Меняем телефоны в блоке "Контакты" и в плавающей кнопке
    const contactPhones = document.querySelectorAll('.contacts__phone');
    if (contactPhones.length >= 2) {
        contactPhones[0].textContent = contactsData.phoneMain;
        contactPhones[0].href = 'tel:' + contactsData.phoneMain.replace(/[^0-9+]/g, '');
        contactPhones[1].textContent = contactsData.phoneAdd;
        contactPhones[1].href = 'tel:' + contactsData.phoneAdd.replace(/[^0-9+]/g, '');
    }
    
    const floatPhone = document.querySelector('.floating-menu__link[href^="tel:"]');
    if (floatPhone) floatPhone.href = 'tel:' + contactsData.phoneMain.replace(/[^0-9+]/g, '');

    const ctaPhone = document.querySelector('.cta-btn--phone');
    if (ctaPhone) ctaPhone.href = 'tel:' + contactsData.phoneMain.replace(/[^0-9+]/g, '');
}

// Запускаем
renderContactsOnSite().catch(e => console.warn('Ошибка загрузки контактов:', e));

// ===== КАРТА: ВЫБОР ПРИЛОЖЕНИЯ НА МОБИЛЬНЫХ =====
document.addEventListener('DOMContentLoaded', () => {
    const mapLink = document.getElementById('mapLink');
    if (!mapLink) return;

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const geoUrl = mapLink.getAttribute('href');
    const webUrl = geoUrl;

    mapLink.addEventListener('click', (e) => {
        if (isMobile) {
            e.preventDefault();
            // На мобильном открываем Яндекс.Карты в браузере
            window.location.href = geoUrl;

            // Если через 1.5 секунды ничего не произошло (нет карт), 
            // можно показать сообщение или открыть веб-версию
            setTimeout(() => {
                // Если пользователь всё ещё на странице (geo не сработал)
                // window.location.href = webUrl; // можно раскомментировать
            }, 1500);
        } else {
            // На ПК открываем веб-версию Яндекс.Карт как раньше
            e.preventDefault();
            window.open(webUrl, '_blank', 'noopener');
        }
    });
});

// ===== ЛАЙТБОКС: ОТКРЫТИЕ ФОТО НА ВЕСЬ ЭКРАН =====
(() => {
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const lightboxCloseBtn = document.getElementById('lightboxCloseBtn');
    const lightboxBackdrop = document.getElementById('lightboxBackdrop');

    // Если элементов нет (например, на другой странице) — выходим
    if (!lightbox || !lightboxImg) return;

    // Открыть лайтбокс: берём src и alt из кликнутых фото
    function openLightbox(src, altText) {
        lightboxImg.src = src;
        lightboxImg.alt = altText || '';
        if (lightboxCaption) lightboxCaption.textContent = altText || '';
        lightbox.classList.add('active');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden'; // блокируем скролл страницы
    }

    // Закрыть лайтбокс
    function closeLightbox() {
        lightbox.classList.remove('active');
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';        // возвращаем скролл
        // Чистим src, чтобы фото не грузилось в фоне, когда окно закрыто
        setTimeout(() => { lightboxImg.src = ''; }, 300);
    }

    // Вешаем клик на все фото свитеров (делегирование — надёжно, даже если фото добавятся)
    document.addEventListener('click', (e) => {
        const photo = e.target.closest('.sweaters__photo');
        if (photo) {
            openLightbox(photo.src, photo.alt);
        }
    });

    document.addEventListener('keydown', (e) => {
    const photo = document.activeElement;
    if (
        photo &&
        photo.classList &&
        photo.classList.contains('sweaters__photo') &&
        (e.key === 'Enter' || e.key === ' ')
    ) {
        e.preventDefault();
        openLightbox(photo.src, photo.alt);
    }
});

    // Крестик
    if (lightboxCloseBtn) {
        lightboxCloseBtn.addEventListener('click', closeLightbox);
    }

    // Клик по тёмному фону (не по фото!)
    if (lightboxBackdrop) {
        lightboxBackdrop.addEventListener('click', closeLightbox);
    }

    // Клик по самому фото — НЕ закрываем (останавливаем всплытие)
    if (lightboxImg) {
        lightboxImg.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }

    // Клавиша Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && lightbox.classList.contains('active')) {
            closeLightbox();
        }
    });
})();

// ===== ИСКЛЮЧЕНИЕ АДМИНА ИЗ СТАТИСТИКИ =====
// "Волшебная ссылка": добавь ?admin=eduard2026 к адресу сайта
// Пример: atelie-orenburg.ru/?admin=eduard2026

(function() {
    // Проверяем, есть ли "волшебный" параметр в адресе
    const urlParams = new URLSearchParams(window.location.search);
    const adminKey = urlParams.get('admin');
    
    // Если параметр совпадает с нашим секретным ключом — ставим метку
    if (adminKey === 'eduard2026') {
        localStorage.setItem('site_admin', 'true');
        document.cookie = 'site_admin=true; Max-Age=31536000; Path=/; SameSite=Lax' +
            (location.protocol === 'https:' ? '; Secure' : '');
        console.log('✅ Режим админа включён. Ваши посещения не считаются.');
    }
    
    // Функция проверки: является ли текущий пользователь админом?
    window.isAdmin = function() {
        return localStorage.getItem('site_admin') === 'true';
    };
    
    // Функция для сброса (если нужно снова считать свои посещения)
    // Вызови в консоли браузера: clearAdmin()
    window.clearAdmin = function() {
        localStorage.removeItem('site_admin');
        document.cookie = 'site_admin=; Max-Age=0; Path=/; SameSite=Lax' +
            (location.protocol === 'https:' ? '; Secure' : '');
        console.log('❌ Режим админа выключен.');
    };
})();
