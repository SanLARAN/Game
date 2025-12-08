// Telegram WebApp
const tg = window.Telegram?.WebApp;

// Состояние приложения
const state = {
    currentUserId: null,
    viewingUserId: null,
    selectedRating: 0,
    reviewsOffset: 0,
    reviewsLoading: false
};

// ===== Инициализация =====
document.addEventListener('DOMContentLoaded', () => {
    // Инициализируем Telegram WebApp
    if (tg) {
        tg.ready();
        tg.expand();
        
        // Применяем тему Telegram
        applyTelegramTheme();
        
        // Получаем данные пользователя
        if (tg.initDataUnsafe?.user) {
            state.currentUserId = tg.initDataUnsafe.user.id;
        }
    }
    
    // Проверяем параметры URL
    const urlParams = new URLSearchParams(window.location.search);
    const userIdFromUrl = urlParams.get('user_id');
    
    if (userIdFromUrl) {
        state.viewingUserId = parseInt(userIdFromUrl);
    } else if (state.currentUserId) {
        state.viewingUserId = state.currentUserId;
    }
    
    // Инициализируем компоненты
    initNavigation();
    initSearch();
    initStarRating();
    initReviewForm();
    
    // Загружаем профиль
    if (state.viewingUserId) {
        loadProfile(state.viewingUserId);
    } else {
        // Демо-данные если нет пользователя
        loadDemoProfile();
    }
});

// ===== Тема Telegram =====
function applyTelegramTheme() {
    if (!tg?.themeParams) return;
    
    const root = document.documentElement;
    const tp = tg.themeParams;
    
    if (tp.bg_color) root.style.setProperty('--bg-color', tp.bg_color);
    if (tp.text_color) root.style.setProperty('--text-color', tp.text_color);
    if (tp.hint_color) root.style.setProperty('--hint-color', tp.hint_color);
    if (tp.button_color) root.style.setProperty('--button-color', tp.button_color);
    if (tp.button_text_color) root.style.setProperty('--button-text', tp.button_text_color);
    if (tp.secondary_bg_color) {
        root.style.setProperty('--secondary-bg', tp.secondary_bg_color);
        root.style.setProperty('--card-bg', tp.secondary_bg_color);
    }
}

// ===== Навигация =====
function initNavigation() {
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            // Переключаем активную вкладку
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
            
            tab.classList.add('active');
            const screen = document.getElementById(tab.dataset.tab);
            if (screen) {
                screen.classList.add('active');
            }
            
            // Загружаем данные для отзывов
            if (tab.dataset.tab === 'reviews' && state.viewingUserId) {
                loadReviews(true);
            }
        });
    });
}

// ===== Загрузка профиля =====
async function loadProfile(userId) {
    try {
        const response = await fetch(`/api/profile/${userId}`);
        
        if (!response.ok) {
            throw new Error('Профиль не найден');
        }
        
        const profile = await response.json();
        updateProfileUI(profile);
        
    } catch (error) {
        console.error('Error loading profile:', error);
        showToast('Ошибка загрузки профиля', 'error');
        loadDemoProfile();
    }
}

function loadDemoProfile() {
    // Демо-данные для тестирования без API
    const demoProfile = {
        id: 123456789,
        username: 'demo_user',
        first_name: 'Demo',
        rating: 42.5,
        rating_formatted: '+42.5',
        rank_name: '🟢 Проверенный',
        total_positive: 15,
        total_negative: 2,
        total_reviews: 17,
        first_seen: new Date().toISOString()
    };
    
    updateProfileUI(demoProfile);
}

function updateProfileUI(profile) {
    // Аватар
    const avatar = document.getElementById('avatar');
    avatar.textContent = (profile.first_name || profile.username || '?')[0].toUpperCase();
    
    // Имя
    const username = document.getElementById('username');
    username.textContent = profile.username ? `@${profile.username}` : profile.first_name;
    
    // ID
    const userId = document.getElementById('user-id');
    userId.textContent = `ID: ${profile.id}`;
    
    // Рейтинг
    const rating = document.getElementById('rating');
    rating.textContent = profile.rating_formatted || formatRating(profile.rating);
    rating.className = 'rating-value' + (profile.rating < 0 ? ' negative' : '');
    
    // Ранг
    const rank = document.getElementById('rank');
    rank.textContent = profile.rank_name;
    
    // Статистика
    document.getElementById('positive').textContent = profile.total_positive;
    document.getElementById('negative').textContent = profile.total_negative;
    document.getElementById('total-reviews').textContent = profile.total_reviews;
    
    // Дата регистрации
    const memberSince = document.getElementById('member-since');
    if (profile.first_seen) {
        const date = new Date(profile.first_seen);
        memberSince.textContent = date.toLocaleDateString('ru-RU');
    }
}

function formatRating(rating) {
    if (rating >= 0) {
        return `+${rating.toFixed(1)}`;
    }
    return rating.toFixed(1);
}

// ===== Отзывы =====
async function loadReviews(reset = false) {
    if (state.reviewsLoading) return;
    if (!state.viewingUserId) {
        loadDemoReviews();
        return;
    }
    
    state.reviewsLoading = true;
    
    if (reset) {
        state.reviewsOffset = 0;
        document.getElementById('reviews-list').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    }
    
    try {
        const response = await fetch(`/api/reviews/${state.viewingUserId}?offset=${state.reviewsOffset}&limit=20`);
        
        if (!response.ok) throw new Error('Ошибка загрузки');
        
        const data = await response.json();
        renderReviews(data.reviews, reset);
        
        document.getElementById('load-more').style.display = data.has_more ? 'block' : 'none';
        state.reviewsOffset += data.reviews.length;
        
    } catch (error) {
        console.error('Error loading reviews:', error);
        loadDemoReviews();
    } finally {
        state.reviewsLoading = false;
    }
}

function loadDemoReviews() {
    const demoReviews = [
        {
            id: 1,
            author_name: 'Алексей',
            author_username: 'alex',
            score: 1,
            text: 'Отличный продавец! Быстрая доставка, товар соответствует описанию.',
            created_at: new Date(Date.now() - 86400000).toISOString()
        },
        {
            id: 2,
            author_name: 'Мария',
            author_username: null,
            score: 1,
            text: 'Спасибо за помощь!',
            created_at: new Date(Date.now() - 172800000).toISOString()
        },
        {
            id: 3,
            author_name: 'Иван',
            author_username: 'ivan_test',
            score: -1,
            text: null,
            created_at: new Date(Date.now() - 259200000).toISOString(),
            reply_text: 'Была недопоставка, вопрос решён'
        }
    ];
    
    renderReviews(demoReviews, true);
}

function renderReviews(reviews, reset) {
    const container = document.getElementById('reviews-list');
    
    if (reset) {
        container.innerHTML = '';
    }
    
    if (reviews.length === 0 && reset) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">📭</span>
                <p>Отзывов пока нет</p>
            </div>
        `;
        return;
    }
    
    reviews.forEach(review => {
        const card = document.createElement('div');
        card.className = 'review-card';
        
        const authorName = review.author_username 
            ? `@${review.author_username}` 
            : review.author_name;
        
        const date = new Date(review.created_at).toLocaleDateString('ru-RU');
        const scoreIcon = review.score > 0 ? '👍' : '👎';
        
        card.innerHTML = `
            <div class="review-header">
                <div class="review-avatar">${(review.author_name || 'U')[0].toUpperCase()}</div>
                <div class="review-author">
                    <div class="review-author-name">${escapeHtml(authorName)}</div>
                    <div class="review-date">${date}</div>
                </div>
                <div class="review-score">${scoreIcon}</div>
            </div>
            ${review.text ? `<div class="review-text">${escapeHtml(review.text)}</div>` : ''}
            ${review.reply_text ? `
                <div class="review-reply">
                    <div class="review-reply-label">↩️ Ответ:</div>
                    ${escapeHtml(review.reply_text)}
                </div>
            ` : ''}
        `;
        
        container.appendChild(card);
    });
}

// ===== Поиск =====
function initSearch() {
    const searchInput = document.getElementById('search-input');
    const searchBtn = document.getElementById('search-btn');
    
    searchBtn.addEventListener('click', doSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') doSearch();
    });
    
    document.getElementById('load-more').addEventListener('click', () => loadReviews(false));
}

async function doSearch() {
    const query = document.getElementById('search-input').value.trim();
    
    if (query.length < 2) {
        showToast('Введите минимум 2 символа');
        return;
    }
    
    const container = document.getElementById('search-results');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    
    try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        
        if (!response.ok) throw new Error('Ошибка поиска');
        
        const data = await response.json();
        renderSearchResults(data.users);
        
    } catch (error) {
        console.error('Search error:', error);
        // Демо результаты
        renderSearchResults([
            { id: 1, username: query, first_name: 'User', rating: '+10.0', rank: '🔵 Новичок' }
        ]);
    }
}

function renderSearchResults(users) {
    const container = document.getElementById('search-results');
    container.innerHTML = '';
    
    if (users.length === 0) {
        container.innerHTML = '<p style="text-align:center;color:var(--hint-color);padding:20px">Пользователи не найдены</p>';
        return;
    }
    
    users.forEach(user => {
        const item = document.createElement('div');
        item.className = 'search-result';
        item.innerHTML = `
            <div class="review-avatar">${(user.first_name || user.username || 'U')[0].toUpperCase()}</div>
            <div class="search-result-info">
                <div class="search-result-name">${user.username ? '@' + user.username : user.first_name}</div>
                <div class="search-result-rank">${user.rank}</div>
            </div>
            <div class="search-result-rating">${user.rating}</div>
        `;
        
        item.addEventListener('click', () => showWriteReviewForm(user));
        container.appendChild(item);
    });
}

// ===== Форма отзыва =====
function initStarRating() {
    document.querySelectorAll('.star').forEach(star => {
        star.addEventListener('click', () => {
            state.selectedRating = parseInt(star.dataset.value);
            updateStars();
            updateSubmitButton();
        });
    });
}

function updateStars() {
    const hints = ['', '😞 Ужасно', '😕 Плохо', '😐 Нормально', '🙂 Хорошо', '😍 Отлично!'];
    
    document.querySelectorAll('.star').forEach((star, index) => {
        star.classList.toggle('active', index < state.selectedRating);
    });
    
    document.getElementById('rating-hint').textContent = hints[state.selectedRating] || 'Выберите оценку';
}

function updateSubmitButton() {
    const btn = document.getElementById('submit-review');
    btn.disabled = state.selectedRating === 0;
}

function initReviewForm() {
    document.getElementById('cancel-review').addEventListener('click', hideWriteReviewForm);
    document.getElementById('submit-review').addEventListener('click', submitReview);
}

function showWriteReviewForm(user) {
    state.viewingUserId = user.id;
    state.selectedRating = 0;
    updateStars();
    updateSubmitButton();
    
    document.getElementById('target-user').innerHTML = `
        <div class="review-avatar">${(user.first_name || user.username || 'U')[0].toUpperCase()}</div>
        <div class="search-result-info">
            <div class="search-result-name">${user.username ? '@' + user.username : user.first_name}</div>
            <div class="search-result-rank">${user.rating} • ${user.rank}</div>
        </div>
    `;
    
    document.getElementById('review-text').value = '';
    document.getElementById('write-review').style.display = 'block';
    document.getElementById('search-results').style.display = 'none';
}

function hideWriteReviewForm() {
    document.getElementById('write-review').style.display = 'none';
    document.getElementById('search-results').style.display = 'block';
}

async function submitReview() {
    if (!state.selectedRating) {
        showToast('Выберите оценку', 'error');
        return;
    }
    
    const text = document.getElementById('review-text').value.trim();
    
    try {
        const response = await fetch('/api/reviews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                target_id: state.viewingUserId,
                score: state.selectedRating,
                text: text || null,
                init_data: tg?.initData || ''
            })
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Ошибка отправки');
        }
        
        showToast('Отзыв отправлен!', 'success');
        
        if (tg?.HapticFeedback) {
            tg.HapticFeedback.notificationOccurred('success');
        }
        
        hideWriteReviewForm();
        
    } catch (error) {
        console.error('Submit error:', error);
        showToast(error.message, 'error');
        
        if (tg?.HapticFeedback) {
            tg.HapticFeedback.notificationOccurred('error');
        }
    }
}

// ===== Утилиты =====
function showToast(message, type = '') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast show ' + type;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
