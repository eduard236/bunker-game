// ===== СТРАНИЦА ОТЗЫВОВ — ПОЛНАЯ ЛОГИКА =====
(() => {
    const supabaseUrl = 'https://euqmipsipjqckwvnwssg.supabase.co';
    const supabaseAnonKey = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu';

    const client = (typeof _supabase !== 'undefined')
        ? _supabase
        : supabase.createClient(supabaseUrl, supabaseAnonKey);

    const reviewsContainer = document.getElementById('reviews-container');
    const loadMoreBtn = document.getElementById('loadMoreBtn');

    const avgRatingEl = document.getElementById('avgRating');
    const reviewsCountEl = document.getElementById('reviewsCount');
    const recommendPercentEl = document.getElementById('recommendPercent');

    const searchInput = document.getElementById('reviewsSearch');
    const ratingFilter = document.getElementById('reviewsRatingFilter');
    const sortSelect = document.getElementById('reviewsSort');

    const reviewModal = document.getElementById('reviewModal');
    const openReviewModalBtn = document.getElementById('openReviewModalBtn');
    const closeReviewBtn = document.getElementById('closeReviewBtn');
    const reviewModalOverlay = document.getElementById('reviewModalOverlay');
    const reviewForm = document.getElementById('reviewForm');
    const reviewNameInput = document.getElementById('reviewName');
    const reviewTextInput = document.getElementById('reviewText');
    const reviewWebsiteInput = document.getElementById('reviewWebsite');
    const reviewError = document.getElementById('reviewError');
    const wordCountDisplay = document.getElementById('wordCount');
    const wordProgressBar = document.getElementById('wordProgressBar');
    const ratingPicker = document.getElementById('ratingPicker');
    const toast = document.getElementById('toast');

    // ===== ЗАГРУЗКА ФОТО К ОТЗЫВУ =====
const photoInput = document.getElementById('reviewPhotoInput');
const photoPreview = document.getElementById('photoPreview');
const photoPreviewImg = document.getElementById('photoPreviewImg');
const photoRemoveBtn = document.getElementById('photoRemoveBtn');
const photoError = document.getElementById('photoError');
const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 МБ
let selectedPhotoFile = null; // сюда кладём выбранный файл

// Показать или скрыть ошибку загрузки
function showPhotoError(message) {
    if (!photoError) return;
    photoError.textContent = message || '';
    photoError.classList.toggle('active', Boolean(message));
}

// Полный сброс состояния фото
function resetPhotoState() {
    selectedPhotoFile = null;
    if (photoInput) photoInput.value = '';
    if (photoPreview) photoPreview.hidden = true;
    if (photoPreviewImg) photoPreviewImg.src = '';
    showPhotoError('');
}

// Клиент выбрал файл — проверяем и показываем превью
if (photoInput) {
    photoInput.addEventListener('change', () => {
        const file = photoInput.files && photoInput.files[0];
        if (!file) { resetPhotoState(); return; }

        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            showPhotoError('Можно прикрепить только фото: JPG, PNG или WebP.');
            resetPhotoState();
            return;
        }
        if (file.size > MAX_PHOTO_SIZE) {
            showPhotoError('Фото слишком большое. Максимум 5 МБ.');
            resetPhotoState();
            return;
        }

        selectedPhotoFile = file;
        showPhotoError('');
        const reader = new FileReader();
        reader.onload = (e) => {
            if (photoPreviewImg) photoPreviewImg.src = e.target.result;
            if (photoPreview) photoPreview.hidden = false;
        };
        reader.readAsDataURL(file);
    });
}

// Кнопка «✕» — убрать выбранное фото
if (photoRemoveBtn) {
    photoRemoveBtn.addEventListener('click', resetPhotoState);
}

// Загрузка файла в Supabase Storage → возвращаем публичную ссылку
async function uploadReviewPhoto(file) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const uniqueName = 'review_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + ext;

    const { error: uploadError } = await client
        .storage
        .from('review-photos')
        .upload(uniqueName, file, { cacheControl: '3600', upsert: false });

    if (uploadError) throw new Error('Не удалось загрузить фото. Попробуйте ещё раз.');

    const { data } = client
        .storage
        .from('review-photos')
        .getPublicUrl(uniqueName);

    return data.publicUrl;
}

    const PAGE_SIZE = 10;
    const MIN_WORDS = 5;

    let allReviews = [];
    let filteredReviews = [];
    let visibleCount = PAGE_SIZE;
    let selectedRating = 5;
    let toastTimer = null;

    // ===== УТИЛИТЫ =====
    function escapeHTML(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function getInitials(name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return 'А';
        return parts.slice(0, 2).map(p => p[0].toUpperCase()).join('');
    }

    function formatDate(iso) {
        const d = new Date(iso);
        if (isNaN(d)) return '';
        return d.toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    }

    function renderStars(rating) {
        const r = Math.max(1, Math.min(5, Number(rating) || 5));
        let html = '<div class="review-stars" aria-label="Оценка ' + r + ' из 5">';
        for (let i = 1; i <= 5; i++) {
            html += `<span class="${i <= r ? 'filled' : 'empty'}">★</span>`;
        }
        html += '</div>';
        return html;
    }

    function showToast(message, isError = false) {
        if (!toast) return;
        toast.textContent = message;
        toast.classList.toggle('toast--error', isError);
        toast.classList.add('active');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('active'), 3200);
    }

    function countWords(text) {
        const t = String(text || '').trim();
        return t ? t.split(/\s+/).length : 0;
    }

    // ===== СКЕЛЕТОНЫ И ПУСТОЕ СОСТОЯНИЕ =====
    function renderSkeletons() {
        if (!reviewsContainer) return;
        const item = `
            <div class="review-skeleton">
                <div class="review-skeleton__line review-skeleton__line--title"></div>
                <div class="review-skeleton__line review-skeleton__line--short"></div>
                <div class="review-skeleton__line review-skeleton__line--text"></div>
                <div class="review-skeleton__line review-skeleton__line--text"></div>
                <div class="review-skeleton__line review-skeleton__line--last"></div>
            </div>
        `;
        reviewsContainer.innerHTML = item.repeat(4);
    }

    function renderEmpty() {
    if (!reviewsContainer) return;
    reviewsContainer.innerHTML = `
        <div class="reviews-empty">
            <div class="reviews-empty__title">Отзывов пока нет</div>
            <p>Станьте первым — оставьте отзыв о нашей работе.</p>
        </div>
    `;
}

    // ===== СТАТИСТИКА И SEO =====
    function updateStats(reviews) {
        const count = reviews.length;
        if (reviewsCountEl) reviewsCountEl.textContent = count;

        if (!count) {
            if (avgRatingEl) avgRatingEl.textContent = '—';
            if (recommendPercentEl) recommendPercentEl.textContent = '—';
            return;
        }

        const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
        const avg = sum / count;
        if (avgRatingEl) avgRatingEl.textContent = avg.toFixed(1);

        const recommend = reviews.filter(r => (Number(r.rating) || 5) >= 4).length;
        if (recommendPercentEl) {
            recommendPercentEl.textContent = Math.round((recommend / count) * 100) + '%';
        }
    }

    function updateReviewSchema(reviews) {
        const old = document.getElementById('reviews-schema');
        if (old) old.remove();
        if (!reviews.length) return;

        const avg = reviews.reduce((s, r) => s + (Number(r.rating) || 5), 0) / reviews.length;

        const data = {
            "@context": "https://schema.org",
            "@type": "LocalBusiness",
            "name": "Ателье | Оренбург",
            "aggregateRating": {
                "@type": "AggregateRating",
                "ratingValue": Number(avg.toFixed(1)),
                "reviewCount": reviews.length
            },
            "review": reviews.slice(0, 10).map(r => ({
                "@type": "Review",
                "author": { "@type": "Person", "name": r.name },
                "datePublished": r.created_at,
                "reviewBody": r.text,
                "reviewRating": {
                    "@type": "Rating",
                    "ratingValue": Number(r.rating) || 5,
                    "bestRating": 5
                }
            }))
        };

        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.id = 'reviews-schema';
        script.textContent = JSON.stringify(data);
        document.head.appendChild(script);
    }

    // ===== ФИЛЬТРЫ И СОРТИРОВКА =====
    function applyFilters(resetPage = true) {
        const search = (searchInput?.value || '').trim().toLowerCase();
        const ratingValue = ratingFilter?.value || 'all';
        const sortValue = sortSelect?.value || 'new';

        filteredReviews = allReviews.filter(r => {
            const rRating = Number(r.rating) || 5;
            if (ratingValue !== 'all' && rRating !== Number(ratingValue)) return false;

            if (search) {
                const hay = `${r.name || ''} ${r.text || ''}`.toLowerCase();
                if (!hay.includes(search)) return false;
            }
            return true;
        });

        if (sortValue === 'old') {
            filteredReviews.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        } else if (sortValue === 'high') {
            filteredReviews.sort((a, b) => (Number(b.rating) || 5) - (Number(a.rating) || 5));
        } else {
            filteredReviews.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        }

        if (resetPage) visibleCount = PAGE_SIZE;
        renderReviews();
    }

    // ===== ОТРИСОВКА КАРТОЧЕК =====
    function renderReviews() {
        if (!reviewsContainer) return;

        if (!filteredReviews.length) {
            renderEmpty();
            if (loadMoreBtn) loadMoreBtn.style.display = 'none';
            return;
        }

        const visible = filteredReviews.slice(0, visibleCount);

        reviewsContainer.innerHTML = visible.map(rev => {
            const rating = Number(rev.rating) || 5;
            const text = String(rev.text || '');
            const isLong = text.length > 320;
            const reply = rev.admin_reply ? String(rev.admin_reply).trim() : '';
            const verified = !!rev.verified;

            return `
                <article class="review-card">
                    <span class="review-card__quote" aria-hidden="true">“</span>

                    <div class="review-card__top">
                        <div class="review-avatar" aria-hidden="true">${escapeHTML(getInitials(rev.name))}</div>
                        <div class="review-card__meta">
                            <div class="review-card__name-row">
                                <span class="review-card__name">${escapeHTML(rev.name)}</span>
                                ${verified ? `
                                    <span class="review-verified">
                                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3">
                                            <polyline points="20 6 9 17 4 12"/>
                                        </svg>
                                        Проверенный клиент
                                    </span>
                                ` : ''}
                            </div>
                            <span class="review-card__date">${formatDate(rev.created_at)}</span>
                        </div>
                    </div>

                    ${renderStars(rating)}

                    <p class="review-card__text ${isLong ? 'is-collapsed' : ''}">${escapeHTML(text)}</p>

                    ${isLong ? `
                        <button class="review-card__more" type="button">Читать полностью</button>
                    ` : ''}

                    ${rev.photo_url ? `
    <a href="${escapeHTML(rev.photo_url)}" target="_blank" rel="noopener" class="review-card__photo">
        <img src="${escapeHTML(rev.photo_url)}" alt="Фото от клиента" loading="lazy">
    </a>
` : ''}

                    ${reply ? `
                        <div class="review-card__reply">
                            <strong>Ответ ателье</strong>
                            ${escapeHTML(reply)}
                        </div>
                    ` : ''}
                </article>
            `;
        }).join('');

        // Кнопки "Читать полностью"
        reviewsContainer.querySelectorAll('.review-card__more').forEach(btn => {
            btn.addEventListener('click', () => {
                const card = btn.closest('.review-card');
                const textEl = card?.querySelector('.review-card__text');
                if (!textEl) return;

                const collapsed = textEl.classList.toggle('is-collapsed');
                btn.textContent = collapsed ? 'Читать полностью' : 'Свернуть';
            });
        });

        if (loadMoreBtn) {
            loadMoreBtn.style.display = visibleCount < filteredReviews.length ? 'inline-flex' : 'none';
        }
    }

    // ===== ЗАГРУЗКА ИЗ БАЗЫ =====
    async function loadReviews() {
        if (!reviewsContainer) return;
        renderSkeletons();

        const { data, error } = await client
            .from('reviews')
            .select('*')
            .eq('status', 'published')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Ошибка загрузки отзывов:', error);
            reviewsContainer.innerHTML = `
                <div class="reviews-empty" style="column-span:all;">
                    <div class="reviews-empty__title">Не удалось загрузить отзывы</div>
                    <p style="margin-bottom:16px;">Попробуйте обновить страницу чуть позже.</p>
                    <button class="btn btn--secondary" id="retryReviewsBtn" type="button">Повторить</button>
                </div>
            `;
            document.getElementById('retryReviewsBtn')?.addEventListener('click', loadReviews);
            if (loadMoreBtn) loadMoreBtn.style.display = 'none';
            return;
        }

        allReviews = data || [];
        updateStats(allReviews);
        updateReviewSchema(allReviews);
        applyFilters(true);
    }

    // ===== МОДАЛЬНОЕ ОКНО =====
    function setRatingPicker(value) {
        selectedRating = Math.max(1, Math.min(5, Number(value) || 5));
        ratingPicker?.querySelectorAll('.rating-star').forEach(btn => {
            const r = Number(btn.dataset.rating);
            btn.classList.toggle('active', r <= selectedRating);
        });
    }

    function resetFormState() {
    reviewForm?.reset();
    setRatingPicker(5);
    if (wordCountDisplay) wordCountDisplay.textContent = `0 / ${MIN_WORDS} слов`;
    if (wordProgressBar) wordProgressBar.style.width = '0%';
    if (reviewError) {
        reviewError.textContent = '';
        reviewError.classList.remove('active');
    }
    resetPhotoState(); // ← сбрасываем и фото
}

    function openModal() {
        if (!reviewModal) return;
        reviewModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        resetFormState();
        setTimeout(() => reviewNameInput?.focus(), 100);
    }

    function closeModal() {
        if (!reviewModal) return;
        reviewModal.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (openReviewModalBtn) openReviewModalBtn.addEventListener('click', openModal);
    if (closeReviewBtn) closeReviewBtn.addEventListener('click', closeModal);
    if (reviewModalOverlay) reviewModalOverlay.addEventListener('click', closeModal);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && reviewModal?.classList.contains('active')) {
            closeModal();
        }
    });

    // Делегирование для кнопок "Оставить отзыв" внутри пустого состояния и нижнего CTA
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-open-review]');
        if (btn) openModal();
    });

    // Выбор звёзд
    ratingPicker?.querySelectorAll('.rating-star').forEach(btn => {
        btn.addEventListener('click', () => {
            setRatingPicker(btn.dataset.rating);
        });
    });

    // Счётчик слов
    reviewTextInput?.addEventListener('input', () => {
        const words = countWords(reviewTextInput.value);
        if (wordCountDisplay) wordCountDisplay.textContent = `${words} / ${MIN_WORDS} слов`;

        if (wordProgressBar) {
            const percent = Math.min(100, (words / MIN_WORDS) * 100);
            wordProgressBar.style.width = percent + '%';
            wordProgressBar.style.background = words >= MIN_WORDS ? '#2e7d32' : 'var(--accent)';
        }

        if (wordCountDisplay) {
            wordCountDisplay.style.color = words >= MIN_WORDS ? '#2e7d32' : 'var(--text-soft)';
        }

        if (words >= MIN_WORDS && reviewError) {
            reviewError.classList.remove('active');
        }
    });

    // Отправка формы
    reviewForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (reviewError) {
            reviewError.textContent = '';
            reviewError.classList.remove('active');
        }

        // honeypot
        if (reviewWebsiteInput && reviewWebsiteInput.value.trim() !== '') {
            return;
        }

        const name = (reviewNameInput?.value || '').trim();
        const text = (reviewTextInput?.value || '').trim();
        const words = countWords(text);

        if (name.length < 2 || /\d/.test(name)) {
            if (reviewError) {
                reviewError.textContent = 'Укажите имя (минимум 2 буквы, без цифр).';
                reviewError.classList.add('active');
            }
            return;
        }

        if (words < MIN_WORDS) {
            if (reviewError) {
                reviewError.textContent = `Пожалуйста, напишите не менее ${MIN_WORDS} слов (сейчас ${words}).`;
                reviewError.classList.add('active');
            }
            return;
        }

        if (selectedRating < 1 || selectedRating > 5) {
            if (reviewError) {
                reviewError.textContent = 'Пожалуйста, выберите оценку.';
                reviewError.classList.add('active');
            }
            return;
        }

        const submitBtn = reviewForm.querySelector('button[type="submit"]');
        const originalText = submitBtn?.textContent || 'Отправить отзыв';
        if (submitBtn) {
            submitBtn.textContent = 'Отправка...';
            submitBtn.disabled = true;
        }

        // Если выбрали фото — сначала грузим его в облако
let photoUrl = null;
if (selectedPhotoFile) {
    if (submitBtn) submitBtn.textContent = 'Загрузка фото...';
    try {
        photoUrl = await uploadReviewPhoto(selectedPhotoFile);
    } catch (uploadErr) {
        if (reviewError) {
            reviewError.textContent = uploadErr.message;
            reviewError.classList.add('active');
        }
        if (submitBtn) {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
        return; // прерываем отправку отзыва
    }
}

const { error } = await client
    .from('reviews')
    .insert([{
        name,
        text,
        rating: selectedRating,
        status: 'published',
        photo_url: photoUrl // ← сюда пишем ссылку на фото (или null, если фото нет)
    }]);

        if (error) {
            if (reviewError) {
                reviewError.textContent = 'Не удалось отправить отзыв. Попробуйте ещё раз.';
                reviewError.classList.add('active');
            }
            if (submitBtn) {
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            }
            return;
        }

        if (submitBtn) {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }

        closeModal();
        showToast('Спасибо! Ваш отзыв опубликован.');
        resetFormState();
        loadReviews();
    });

    // ===== ФИЛЬТРЫ =====
    searchInput?.addEventListener('input', () => applyFilters(true));
    ratingFilter?.addEventListener('change', () => applyFilters(true));
    sortSelect?.addEventListener('change', () => applyFilters(true));

    loadMoreBtn?.addEventListener('click', () => {
        visibleCount += PAGE_SIZE;
        renderReviews();
    });

    // ===== СТАРТ =====
    loadReviews();
})();