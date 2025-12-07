const tg = window.Telegram.WebApp;
tg.expand(); // На весь экран

// Начальное состояние
let state = {
    wood: 100,
    gold: 100,
    buildings: { townhall: 1, lumber: 1 },
    army: [],
    power: 0
};

// Загрузка данных пользователя
const user = tg.initDataUnsafe.user;
if (user) {
    document.getElementById('username').innerText = user.first_name;
    // Если есть фото (нужен прокси для отображения, но оставим заглушку если нет)
    if (user.photo_url) document.getElementById('avatar').src = user.photo_url;
    else document.getElementById('avatar').style.display = 'none';
}

// Рендер ресурсов
function updateUI() {
    document.getElementById('wood').innerText = Math.floor(state.wood);
    document.getElementById('gold').innerText = Math.floor(state.gold);
    document.getElementById('townhall-lvl').innerText = state.buildings.townhall;
    document.getElementById('lumber-lvl').innerText = state.buildings.lumber;
    document.getElementById('income').innerText = state.buildings.lumber * 1;

    // Рендер армии
    const armyList = document.getElementById('army-list');
    if (state.army.length > 0) {
        armyList.innerHTML = state.army.map(u => `<div>${u.icon} ${u.name} (Сила: ${u.power})</div>`).join('');
    }
}

// Пассивная добыча
setInterval(() => {
    state.wood += state.buildings.lumber * 1;
    updateUI();
}, 1000);

// Переключение табов
window.showTab = function(tabName) {
    document.querySelectorAll('.content').forEach(el => el.style.display = 'none');
    document.getElementById(tabName).style.display = 'block';

    document.querySelectorAll('.tabs button').forEach(el => el.classList.remove('active-tab'));
    event.target.classList.add('active-tab');
}

// Улучшение зданий
window.upgradeBuilding = function(type) {
    let cost = 0;
    if (type === 'townhall') cost = state.buildings.townhall * 100;
    if (type === 'lumber') cost = state.buildings.lumber * 50;

    if (state.wood >= cost) {
        state.wood -= cost;
        state.buildings[type]++;
        tg.HapticFeedback.notificationOccurred('success'); // Вибрация
        updateUI();
    } else {
        tg.HapticFeedback.notificationOccurred('error');
        alert("Не хватает дерева!");
    }
}

// Гача (Сундуки)
const units = [
    { name: "Солдат", power: 10, icon: "🛡️", chance: 0.6 },
    { name: "Лучник", power: 20, icon: "🏹", chance: 0.3 },
    { name: "Дракон", power: 100, icon: "🐲", chance: 0.1 }
];

window.openChest = function() {
    if (state.gold >= 100) {
        state.gold -= 100;
        const rand = Math.random();
        let unit;

        if (rand < 0.1) unit = units[2]; // Дракон
        else if (rand < 0.4) unit = units[1]; // Лучник
        else unit = units[0]; // Солдат

        state.army.push(unit);
        state.power += unit.power;

        tg.HapticFeedback.impactOccurred('heavy');
        tg.showPopup({
            title: 'Новый юнит!',
            message: `Вы получили: ${unit.icon} ${unit.name}`,
            buttons: [{type: 'ok'}]
        });
        updateUI();
    } else {
        alert("Не хватает золота!");
    }
}

// Атака (PvP симуляция)
window.attack = function() {
    // Сила врага (случайная)
    const enemyPower = Math.floor(Math.random() * (state.power + 50));
    const log = document.getElementById('battle-log');

    tg.HapticFeedback.impactOccurred('medium');

    if (state.power > enemyPower) {
        const loot = Math.floor(Math.random() * 200);
        state.gold += loot;
        log.innerHTML = `<span style="color:#4cd964">Победа! Враг: ${enemyPower} силы. Награблено: ${loot} 💰</span>`;
    } else {
        log.innerHTML = `<span style="color:#ff3b30">Поражение... Враг оказался сильнее (${enemyPower}).</span>`;
    }
    updateUI();
}

updateUI();