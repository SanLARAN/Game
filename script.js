const tg = window.Telegram.WebApp;
tg.expand();

// Данные игры
let gameState = {
    resources: { wood: 200, gold: 200 },
    power: 0,
    // Карта 5x5: null - пусто, объект - здание
    map: Array(25).fill(null), 
    army: []
};

// Конфиг зданий
const BUILDINGS = {
    house: { name: "Дом", icon: "🏠", cost: 50, income: 0 },
    lumber: { name: "Лесопилка", icon: "🛖", cost: 100, income: 1 }, // Дерево в сек
    barracks: { name: "Казарма", icon: "⛺", cost: 150, income: 0 }
};

// Инициализация
function init() {
    // Получаем юзера
    const user = tg.initDataUnsafe.user;
    if (user) {
        document.getElementById('username').innerText = user.first_name;
        if(user.photo_url) document.getElementById('avatar').src = user.photo_url;
    }

    // Ставим Ратушу в центр (12 индекс)
    gameState.map[12] = { type: 'townhall', lvl: 1, icon: '🏰' };
    
    renderResources();
    renderMap();
    gameLoop();
}

// Рендер ресурсов
function renderResources() {
    document.getElementById('wood').innerText = Math.floor(gameState.resources.wood);
    document.getElementById('gold').innerText = Math.floor(gameState.resources.gold);
    document.getElementById('power').innerText = gameState.power;
}

// Рендер Карты
function renderMap() {
    const grid = document.getElementById('map-grid');
    grid.innerHTML = ''; // Очистка

    gameState.map.forEach((tile, index) => {
        const el = document.createElement('div');
        el.className = 'tile';
        
        if (tile) {
            el.classList.add('building');
            el.innerHTML = `${tile.icon} <span class="lvl-badge">${tile.lvl}</span>`;
            el.onclick = () => openBuildingMenu(index);
        } else {
            el.classList.add('grass');
            el.onclick = () => openBuildMenu(index);
        }
        
        grid.appendChild(el);
    });
}

// Модальное окно: Строительство
let selectedTileIndex = -1;

function openBuildMenu(index) {
    selectedTileIndex = index;
    const modal = document.getElementById('build-modal');
    const title = document.getElementById('modal-title');
    const actions = document.getElementById('build-actions');
    
    title.innerText = "Свободная земля";
    document.getElementById('modal-desc').innerText = "Выберите постройку:";
    actions.innerHTML = '';

    // Генерация кнопок
    for (let key in BUILDINGS) {
        const b = BUILDINGS[key];
        const btn = document.createElement('button');
        btn.className = 'action-btn';
        btn.innerHTML = `${b.icon} ${b.name} (${b.cost}🪵)`;
        btn.onclick = () => build(key);
        actions.appendChild(btn);
    }
    
    modal.classList.remove('hidden');
}

// Модальное окно: Улучшение
function openBuildingMenu(index) {
    const tile = gameState.map[index];
    if (tile.type === 'townhall') {
        alert("Это ваша база! Защищайте её.");
        return;
    }

    // Простая логика улучшения (для примера удаление)
    if(confirm(`Снести здание ${tile.icon}?`)) {
        gameState.map[index] = null;
        renderMap();
    }
}

function closeModal() {
    document.getElementById('build-modal').classList.add('hidden');
}

// Логика стройки
function build(type) {
    const cost = BUILDINGS[type].cost;
    if (gameState.resources.wood >= cost) {
        gameState.resources.wood -= cost;
        gameState.map[selectedTileIndex] = { 
            type: type, 
            lvl: 1, 
            icon: BUILDINGS[type].icon 
        };
        closeModal();
        renderResources();
        renderMap();
        tg.HapticFeedback.impactOccurred('light');
    } else {
        tg.showAlert("Не хватает дерева!");
    }
}

// Игровой цикл (добыча ресурсов)
function gameLoop() {
    setInterval(() => {
        let woodIncome = 0;
        gameState.map.forEach(tile => {
            if (tile && tile.type === 'lumber') woodIncome += tile.lvl;
        });
        
        gameState.resources.wood += woodIncome;
        renderResources();
    }, 1000);
}

// --- АРМИЯ И ГАЧА ---
function openChest() {
    if (gameState.resources.gold >= 100) {
        gameState.resources.gold -= 100;
        const units = ["⚔️ Рыцарь", "🏹 Лучник", "🧙 Маг"];
        const unit = units[Math.floor(Math.random() * units.length)];
        
        gameState.army.push(unit);
        gameState.power += 10;
        
        const grid = document.getElementById('army-grid');
        grid.innerHTML += `<div style="font-size:24px; display:inline-block; margin:5px;">${unit.split(' ')[0]}</div>`;
        
        tg.showPopup({ title: 'Улов!', message: `Выпал: ${unit}` });
        renderResources();
    } else {
        tg.showAlert("Нужно 100 золота!");
    }
}

// --- UI Навигация ---
window.toggleScreen = function(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(screenId).classList.remove('hidden');
    
    // Если открыли битву, генерируем врагов
    if (screenId === 'battle-screen') generateEnemies();
}

window.showMap = function() {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
}

// Генерация списка врагов
function generateEnemies() {
    const list = document.getElementById('enemy-list');
    list.innerHTML = '';
    
    for(let i=0; i<3; i++) {
        const power = Math.floor(Math.random() * 100) + 10;
        const div = document.createElement('div');
        div.className = 'enemy-card';
        div.innerHTML = `
            <div>👿 Форт Гоблина (Сила: ${power})</div>
            <button class="action-btn" style="width:auto; padding:5px 10px;" onclick="attack(${power})">⚔️</button>
        `;
        list.appendChild(div);
    }
}

window.attack = function(enemyPower) {
    if (gameState.power >= enemyPower) {
        const loot = Math.floor(Math.random() * 50) + 10;
        gameState.resources.gold += loot;
        tg.showAlert(`Победа! Вы украли ${loot} золота.`);
        renderResources();
    } else {
        tg.showAlert("Ваша армия слишком слаба!");
    }
}

// Старт
init();
