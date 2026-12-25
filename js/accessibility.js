// =========================================================
// РЕЖИМ ДЛЯ СЛАБОВИДЯЩИХ
// Одна кнопка включает крупный текст, высокий контраст
// и упрощённый вид. Выбор запоминается на всех страницах.
// =========================================================

(function () {
    'use strict';

    const STORAGE_KEY = 'atelier_large_text';
    let enabled = false;
    let toggleButton = null;

    function readPreference() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved === '1') return true;
            if (saved === '0') return false;
        } catch (e) {}
        try { return sessionStorage.getItem(STORAGE_KEY) === '1'; } catch (e) {}
        return false;
    }

    function savePreference(value) {
        try { localStorage.setItem(STORAGE_KEY, value ? '1' : '0'); } catch (e) {
            try { sessionStorage.setItem(STORAGE_KEY, value ? '1' : '0'); } catch (e2) {}
        }
    }

    function applyState(value) {
        enabled = Boolean(value);
        const root = document.documentElement;
        root.classList.toggle('a11y-large', enabled);
        root.setAttribute('data-a11y', enabled ? 'large' : 'normal');
        if (toggleButton) updateButton();
    }

    function updateButton() {
        if (!toggleButton) return;
        const aria = enabled
            ? 'Выключить крупный шрифт и вернуть обычный вид сайта'
            : 'Включить крупный шрифт и версию сайта для слабовидящих';
        toggleButton.setAttribute('aria-label', aria);
        toggleButton.setAttribute('title', aria);
        toggleButton.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }

    function toggle() {
        applyState(!enabled);
        savePreference(enabled);
        // Открытое мобильное меню закрываем, чтобы человек сразу увидел изменения.
        const openNav = document.querySelector('.nav.active');
        if (openNav) {
            openNav.classList.remove('active');
            const burger = document.querySelector('.burger');
            if (burger) {
                burger.classList.remove('active');
                burger.setAttribute('aria-expanded', 'false');
            }
            document.body.style.overflow = '';
        }
    }

    function addButton() {
        if (toggleButton) return;
        const right = document.querySelector('.header__right');
        if (!right) return;

        toggleButton = document.createElement('button');
        toggleButton.type = 'button';
        toggleButton.className = 'a11y-toggle';
        toggleButton.id = 'a11yToggle';
        toggleButton.innerHTML = [
            '<svg class="a11y-toggle__glasses" viewBox="0 0 40 24" aria-hidden="true" focusable="false">',
            '  <g class="a11y-toggle__lenses">',
            '    <rect x="4.5" y="6.5" width="14" height="12" rx="6"/>',
            '    <rect x="21.5" y="6.5" width="14" height="12" rx="6"/>',
            '  </g>',
            '  <g class="a11y-toggle__frame">',
            '    <path d="M18.5 10.8c.9-1.1 2.1-1.1 3 0"/>',
            '    <path d="M5.7 8.4 2.8 4"/>',
            '    <path d="M34.3 8.4 37.2 4"/>',
            '  </g>',
            '</svg>'
        ].join('');
        toggleButton.addEventListener('click', toggle);

        const burger = right.querySelector('.burger');
        if (burger) right.insertBefore(toggleButton, burger);
        else right.appendChild(toggleButton);

        document.body.classList.add('has-a11y-toggle');
        updateButton();
    }

    // --- Раннее применение: без «мигания» обычной версии при загрузке ---
    enabled = readPreference();
    try {
        const params = new URLSearchParams(window.location.search);
        const queryValue = params.get('large');
        if (queryValue === '1' || queryValue === '0') {
            enabled = queryValue === '1';
            savePreference(enabled);
            // Убираем параметр из адреса, чтобы кнопка могла свободно переключать режим.
            params.delete('large');
            const query = params.toString();
            const cleanUrl = window.location.pathname + (query ? '?' + query : '') + window.location.hash;
            try { window.history.replaceState(null, '', cleanUrl); } catch (e) {}
        }
    } catch (e) {}
    applyState(enabled);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', addButton, { once: true });
    } else {
        addButton();
    }
})();
