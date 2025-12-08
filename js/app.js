// webapp/js/app.js
const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

// Состояние приложения
const state = {
    currentUserId: null,
    viewingUserId: null,
    initData: tg.initData,
    reviewsOffset: 0,
    selectedRating: 0
};

// Утилиты
function $(selector) {
    return document.querySelector(selector);
}

function $$(selector) {
    return document.querySelectorAll(selector);
}

function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

async function api(endpoint, options = {}) {
    const url = new URL(endpoint, window.location.origin);
    url.searchParams.set('init_data', state.initData);

    try {
        const response = await fetch(url, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Ошибка сервера');
        }

        return await response.json();
    } catch (error) {
        showToast(error.message);
        throw error;
    }
}

// Навигация
function initNavigation() {
    $$('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            $$('.tab').forEach(t => t.classList.remove('active'));
            $$('.screen').forEach(s => s.classList.remove('active'));

            tab.classList.add('active');
            $(`#${tab.dataset.tab}`).classList.add('active');

            // Загружаем данные при переключении
            if (tab.dataset.tab === 'reviews') {
                loadReviews();
            }
        });
    });
}

// Профиль
async function loadProfile(userId = null) {
    const targetId = userId || tg.initDataUnsafe?.user?.id;
    if (!targetId) return;

    state.viewingUserId = targetId;

    try {
        const profile = await api(`/api/profile/${targetId}`);

        // Обновляем UI
        $('#username').textContent = profile.username
            ? `@${profile.username}`
            : profile.first_name;
        $('#user-id').textContent = `ID: ${profile.id}`;
        $('#avatar').textContent = profile.first_name[0].toUpperCase();

        // Рейтинг
        const ratingEl = $('#rating');
        ratingEl.textContent = profile.rating_formatted;
        ratingEl.className = 'rating-value' + (profile.rating < 0 ? ' negative' : '');

        $('#rank').textContent = profile.rank_name;
        $('#positive').textContent = profile.total_positive;
        $('#negative').textContent = profile.total_negative;

        // Загружаем график
        loadRatingChart(targetId);

    } catch (error) {
        console.error('Failed to load profile:', error);
    }
}

// График рейтинга
let chartInstance = null;

async function loadRatingChart(userId) {
    try {
        const { history } = await api(`/api/profile/${userId}/history`);

        if (chartInstance) {
            chartInstance.destroy();
        }

        const ctx = $('#rating-chart').getContext('2d');

        chartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: history.map(h => {
                    const date = new Date(h.date);
                    return date.toLocaleDateString('ru', {
                        day: 'numeric',
                        month: 'short'
                    });
                }),
                datasets: [{
                    label: 'Рейтинг',
                    data: history.map(h => h.rating),
                    borderColor: '#007aff',
                    backgroundColor: 'rgba(0, 122, 255, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        display: false
                    },
                    y: {
                        grid: {
                            color: 'rgba(255,255,255,0.1)'
                        },
                        ticks: {
                            color: '#8e8e93'
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Failed to load chart:', error);
    }
}

// Отзывы
async function loadReviews(reset = true) {
    const userId = state.viewingUserId || tg.initDataUnsafe?.user?.id;
    if (!userId) return;

    if (reset) {
        state.reviewsOffset = 0;
        $('#reviews-list').innerHTML = '';
    }

    try {
        const { reviews, has_more } = await api(
            `/api/reviews/${userId}?offset=${state.reviewsOffset}&limit=20`
        );

        const container = $('#reviews-list');

        reviews.forEach(review => {
            const card = document.createElement('div');
            card.className = 'review-card';
            card.innerHTML = `
                <div class="review-header">
                    <div class="review-avatar">${review.author_name[0]}</div>
                    <div class="review-author">
                        <div class="review-author-name">
                            ${review.author_username ? '@' + review.author_username : review.author_name}
                        </div>
                        <div class="review-date">
                            ${new Date(review.created_at).toLocaleDateString('ru')}
                        </div>
                    </div>
                    <div class="review-score ${review.score > 0 ? 'positive' : 'negative'}"></div>
                </div>
                ${review.text ? `<div class="review-text">${review.text}</div>` : ''}
                ${review.reply_text ? `
                    <div class="review-reply">
                        <div class="review-reply-label">Ответ владельца:</div>
                        ${review.reply_text}
                    </div>
                ` : ''}
            `;
            container.appendChild(card);
        });

        state.reviewsOffset += reviews.length;
        $('#load-more').style.display = has_more ? 'block' : 'none';

    } catch (error) {
        console.error('Failed to load reviews:', error);
    }
}

// Поиск
function initSearch() {
    const searchInput = $('#search-input');
    const searchBtn = $('#search-btn');

    async function doSearch() {
        const query = searchInput.value.trim();
        if (query.length < 2) {
            showToast('Введите минимум 2 символа');
            return;
        }

        try {
            const { users } = await api(`/api/search?q=${encodeURIComponent(query)}`);

            const container = $('#search-results');
            container.innerHTML = '';

            if (users.length === 0) {
                container.innerHTML = '<p style="text-align:center;color:var(--tg-theme-hint-color)">Пользователи не найдены</p>';
                return;
            }

            users.forEach(user => {
                const item = document.createElement('div');
                item.className = 'search-result';
                item.innerHTML = `
                    <div class="review-avatar">${user.first_name[0]}</div>
                    <div style="flex:1">
                        <div>${user.username ? '@' + user.username : user.first_name}</div>
                        <div style="font-size:12px;color:var(--tg-theme-hint-color)">${user.rank}</div>
                    </div>
                    <div style="font-weight:600">${user.rating}</div>
                `;
                item.addEventListener('click', () => showWriteReview(user));
                container.appendChild(item);
            });

        } catch (error) {
            console.error('Search failed:', error);
        }
    }

    searchBtn.addEventListener('click', doSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') doSearch();
    });
}

// Форма отзыва
function showWriteReview(user) {
    state.viewingUserId = user.id;

    $('#target-user').innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
            <div class="review-avatar">${user.first_name[0]}</div>
            <div>
                <div style="font-weight:600">${user.username ? '@' + user.username : user.first_name}</div>
                <div style="color:var(--tg-theme-hint-color)">${user.rating} • ${user.rank}</div>
            </div>
        </div>
    `;

    $('#write-review').style.display = 'block';
    state.selectedRating = 0;
    updateStars();
}

function initStarRating() {
    $$('.star').forEach(star => {
        star.addEventListener('click', () => {
            state.selectedRating = parseInt(star.dataset.value);
            updateStars();
        });
    });
}

function updateStars() {
    $$('.star').forEach((star, index) => {
        star.classList.toggle('active', index < state.selectedRating);
    });
}

async function submitReview() {
    if (!state.selectedRating) {
        showToast('Выберите оценку');
        return;
    }

    const text = $('#review-text').value.trim();

    try {
        await api('/api/reviews', {
            method: 'POST',
            body: JSON.stringify({
                target_id: state.viewingUserId,
                score: state.selectedRating,
                text: text || null
            })
        });

        showToast('Отзыв отправлен!');
        tg.HapticFeedback.notificationOccurred('success');

        // Очистка формы
        $('#write-review').style.display = 'none';
        $('#review-text').value = '';
        state.selectedRating = 0;
        updateStars();

    } catch (error) {
        tg.HapticFeedback.notificationOccurred('error');
    }
}

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
    // Применяем тему Telegram
    document.body.style.setProperty('--tg-theme-bg-color', tg.themeParams.bg_color || '#1c1c1e');
    document.body.style.setProperty('--tg-theme-text-color', tg.themeParams.text_color || '#ffffff');
    document.body.style.setProperty('--tg-theme-hint-color', tg.themeParams.hint_color || '#8e8e93');
    document.body.style.setProperty('--tg-theme-button-color', tg.themeParams.button_color || '#007aff');
    document.body.style.setProperty('--tg-theme-secondary-bg-color', tg.themeParams.secondary_bg_color || '#2c2c2e');

    // Получаем ID из параметров
    const urlParams = new URLSearchParams(window.location.search);
    const userIdFromUrl = urlParams.get('user_id');

    state.currentUserId = tg.initDataUnsafe?.user?.id;

    // Инициализация компонентов
    initNavigation();
    initSearch();
    initStarRating();

    // Загружаем профиль
    loadProfile(userIdFromUrl ? parseInt(userIdFromUrl) : null);

    // Обработчики
    $('#load-more').addEventListener('click', () => loadReviews(false));
    $('#submit-review').addEventListener('click', submitReview);
});