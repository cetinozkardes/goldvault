// =====================================================
// GOLDVAULT - Premium Altın Takip Uygulaması
// Faz 1: Kar/Zarar + İşlem Geçmişi
// =====================================================

// Güncel Piyasa Fiyatları (TL) - 24 Aralık 2024
const MARKET_PRICES = {
    gram: 6170.20,
    ceyrek: 10270.16,
    yarim: 20500.32,
    tam: 40855.32,
    cumhuriyet: 40877.00
};

const GOLD_NAMES = {
    gram: 'Gram Altın',
    ceyrek: 'Çeyrek Altın',
    yarim: 'Yarım Altın',
    tam: 'Tam Altın',
    cumhuriyet: 'Cumhuriyet Altını'
};

// DOM Elementleri
const els = {
    totalValue: document.getElementById('total-value'),
    totalCost: document.getElementById('total-cost'),
    profitValue: document.getElementById('profit-value'),
    amountInputs: document.querySelectorAll('input[data-field="amount"]'),
    costInputs: document.querySelectorAll('input[data-field="cost"]'),
    prices: {
        gram: document.getElementById('price-gram'),
        ceyrek: document.getElementById('price-ceyrek'),
        yarim: document.getElementById('price-yarim'),
        tam: document.getElementById('price-tam'),
        cumhuriyet: document.getElementById('price-cumhuriyet')
    },
    transactionsList: document.getElementById('transactions-list'),
    btnAddTransaction: document.getElementById('btn-add-transaction'),
    modalOverlay: document.getElementById('modal-overlay'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    transactionForm: document.getElementById('transaction-form'),
    txDate: document.getElementById('tx-date')
};

// State
let currentPrices = { ...MARKET_PRICES };
let userAssets = {
    gram: { amount: 0, cost: 0 },
    ceyrek: { amount: 0, cost: 0 },
    yarim: { amount: 0, cost: 0 },
    tam: { amount: 0, cost: 0 },
    cumhuriyet: { amount: 0, cost: 0 }
};
let transactions = [];

// Döviz Kurları (USD ve EUR için yaklaşık değerler)
const EXCHANGE_RATES = {
    TRY: 1,
    USD: 0.028,  // 1 TL = 0.028 USD (yaklaşık)
    EUR: 0.026   // 1 TL = 0.026 EUR (yaklaşık)
};

const CURRENCY_SYMBOLS = {
    TRY: '₺',
    USD: '$',
    EUR: '€'
};

// Ayarlar
let settings = {
    theme: 'dark',
    currency: 'TRY'
};

// Başlangıç
function init() {
    loadSettings(); // Ayarları yükle
    loadData();
    updateDisplay();
    setupEventListeners();

    // Bugünün tarihini varsayılan olarak ayarla
    els.txDate.valueAsDate = new Date();

    // İnternetten fiyat güncellemeyi dene
    tryFetchPrices();
}

// Event Listeners
function setupEventListeners() {
    // Miktar inputları
    els.amountInputs.forEach(input => {
        input.addEventListener('input', handleAmountChange);
    });

    // Maliyet inputları
    els.costInputs.forEach(input => {
        input.addEventListener('input', handleCostChange);
    });

    // Modal kontrolü
    els.btnAddTransaction.addEventListener('click', openModal);
    els.btnCloseModal.addEventListener('click', closeModal);
    els.modalOverlay.addEventListener('click', (e) => {
        if (e.target === els.modalOverlay) closeModal();
    });

    // Form submit
    els.transactionForm.addEventListener('submit', handleTransactionSubmit);

    // Tema değiştirme
    const themeBtn = document.getElementById('theme-toggle');
    themeBtn.addEventListener('click', toggleTheme);

    // Para birimi değiştirme
    const currencySelect = document.getElementById('currency-selector');
    currencySelect.addEventListener('change', (e) => {
        settings.currency = e.target.value;
        saveSettings();
        updateDisplay();
    });
}

// Verileri Yükle
function loadData() {
    const savedAssets = localStorage.getItem('userAssets_v2');
    if (savedAssets) {
        userAssets = JSON.parse(savedAssets);

        // Inputları doldur
        for (const [type, data] of Object.entries(userAssets)) {
            const amountInput = document.querySelector(`input[data-type="${type}"][data-field="amount"]`);
            const costInput = document.querySelector(`input[data-type="${type}"][data-field="cost"]`);

            if (amountInput && data.amount) amountInput.value = data.amount;
            if (costInput && data.cost) costInput.value = data.cost;
        }
    }

    const savedTransactions = localStorage.getItem('transactions');
    if (savedTransactions) {
        transactions = JSON.parse(savedTransactions);
    }
}

// Verileri Kaydet
function saveData() {
    localStorage.setItem('userAssets_v2', JSON.stringify(userAssets));
    localStorage.setItem('transactions', JSON.stringify(transactions));
}

// Miktar Değişikliği
function handleAmountChange(e) {
    const type = e.target.dataset.type;
    const val = parseFloat(e.target.value) || 0;
    userAssets[type].amount = val;
    saveData();
    updateDisplay();
}

// Maliyet Değişikliği
function handleCostChange(e) {
    const type = e.target.dataset.type;
    const val = parseFloat(e.target.value) || 0;
    userAssets[type].cost = val;
    saveData();
    updateDisplay();
}

// UI Güncelleme
function updateDisplay() {
    const symbol = CURRENCY_SYMBOLS[settings.currency];
    const rate = EXCHANGE_RATES[settings.currency];

    // Fiyatları göster (dönüştürülmüş)
    for (const [type, el] of Object.entries(els.prices)) {
        const converted = currentPrices[type] * rate;
        el.textContent = formatCurrency(converted) + " " + symbol;
    }

    // Toplam değer ve maliyet hesapla (TL bazında)
    let totalValueTRY = 0;
    let totalCostTRY = 0;

    for (const [type, data] of Object.entries(userAssets)) {
        totalValueTRY += data.amount * currentPrices[type];
        totalCostTRY += data.amount * data.cost;
    }

    // Dönüştür
    const totalValue = totalValueTRY * rate;
    const totalCost = totalCostTRY * rate;
    const profit = totalValue - totalCost;
    const isPositive = profit >= 0;

    // UI Güncelle
    els.totalValue.textContent = formatCurrency(totalValue);
    els.totalCost.textContent = symbol + formatCurrency(totalCost);

    const profitEl = els.profitValue;
    profitEl.textContent = (isPositive ? "+" : "") + symbol + formatCurrency(Math.abs(profit));
    profitEl.className = `pl-value ${isPositive ? 'positive' : 'negative'}`;

    // Para birimi sembolünü güncelle
    document.querySelector('.currency-symbol').textContent = symbol;

    // İşlem listesini güncelle
    renderTransactions();
}

// Tema Değiştir
function toggleTheme() {
    const body = document.body;
    const themeBtn = document.getElementById('theme-toggle');
    const icon = themeBtn.querySelector('i');

    if (body.classList.contains('light-theme')) {
        body.classList.remove('light-theme');
        icon.className = 'fa-solid fa-moon';
        settings.theme = 'dark';
    } else {
        body.classList.add('light-theme');
        icon.className = 'fa-solid fa-sun';
        settings.theme = 'light';
    }

    saveSettings();
}

// Ayarları Kaydet
function saveSettings() {
    localStorage.setItem('goldvault_settings', JSON.stringify(settings));
}

// Ayarları Yükle
function loadSettings() {
    const saved = localStorage.getItem('goldvault_settings');
    if (saved) {
        settings = JSON.parse(saved);

        // Temayı uygula
        if (settings.theme === 'light') {
            document.body.classList.add('light-theme');
            document.querySelector('#theme-toggle i').className = 'fa-solid fa-sun';
        }

        // Para birimini uygula
        document.getElementById('currency-selector').value = settings.currency;
    }
}

// İşlem Listesini Render Et
function renderTransactions() {
    if (transactions.length === 0) {
        els.transactionsList.innerHTML = `
            <div class="empty-state">
                <i class="fa-regular fa-clock"></i>
                <p>Henüz işlem kaydı yok</p>
            </div>
        `;
        return;
    }

    // En yeniden en eskiye sırala
    const sorted = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));

    els.transactionsList.innerHTML = sorted.map(tx => `
        <div class="transaction-item">
            <div class="tx-info">
                <span class="tx-type ${tx.action === 'buy' ? 'tx-buy' : 'tx-sell'}">
                    ${tx.action === 'buy' ? '↓ Alım' : '↑ Satım'} - ${GOLD_NAMES[tx.type]}
                </span>
                <span class="tx-date">${formatDate(tx.date)}</span>
            </div>
            <div class="tx-amount">
                <div class="amount">${tx.amount} Adet</div>
                <div class="price">₺${formatCurrency(tx.price)}/adet</div>
            </div>
        </div>
    `).join('');
}

// Modal Kontrolü
function openModal() {
    els.modalOverlay.classList.add('active');
}

function closeModal() {
    els.modalOverlay.classList.remove('active');
    els.transactionForm.reset();
    els.txDate.valueAsDate = new Date();
}

// İşlem Ekleme
function handleTransactionSubmit(e) {
    e.preventDefault();

    const action = document.getElementById('tx-action').value;
    const type = document.getElementById('tx-type').value;
    const amount = parseInt(document.getElementById('tx-amount').value);
    const price = parseFloat(document.getElementById('tx-price').value);
    const date = document.getElementById('tx-date').value;

    const transaction = {
        id: Date.now(),
        action,
        type,
        amount,
        price,
        date
    };

    transactions.push(transaction);
    saveData();
    updateDisplay();
    closeModal();
}

// İnternetten Fiyat Güncelleme
async function tryFetchPrices() {
    const targetUrl = "https://finans.truncgil.com/today.json";
    const proxies = [
        `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`
    ];

    for (const proxyUrl of proxies) {
        try {
            const response = await fetch(proxyUrl);
            if (!response.ok) continue;
            const data = await response.json();

            if (data["gram-altin"]) {
                currentPrices.gram = parsePrice(data["gram-altin"]["Satış"]);
                currentPrices.ceyrek = parsePrice(data["ceyrek-altin"]["Satış"]);
                currentPrices.yarim = parsePrice(data["yarim-altin"]["Satış"]);
                currentPrices.tam = parsePrice(data["tam-altin"]["Satış"]);
                currentPrices.cumhuriyet = parsePrice(data["cumhuriyet-altini"]["Satış"]);

                updateDisplay();
                console.log("✓ Canlı fiyatlar yüklendi!");
                return;
            }
        } catch (err) {
            // Sessizce devam et
        }
    }
    console.log("ℹ Sabit fiyatlar kullanılıyor");
}

function parsePrice(strPrice) {
    if (typeof strPrice === 'number') return strPrice;
    if (!strPrice) return 0;
    return parseFloat(strPrice.replace(/\./g, '').replace(',', '.'));
}

// Yardımcı Fonksiyonlar
function formatCurrency(amount) {
    return amount.toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatDate(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
}

// ============================================
// FAZ 3: GRAFİK VE FİYAT ALARMI
// ============================================

let priceChart = null;
let priceAlerts = [];

// Simüle Edilmiş 7 Günlük Fiyat Geçmişi
function generatePriceHistory(basePrice) {
    const history = [];
    const days = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
    let price = basePrice * 0.98; // 7 gün önce biraz düşük başla

    for (let i = 0; i < 7; i++) {
        // Rastgele %0.5 - %1.5 arası değişim
        const change = (Math.random() - 0.3) * 0.015;
        price = price * (1 + change);
        history.push({
            day: days[i],
            price: Math.round(price * 100) / 100
        });
    }

    // Son gün güncel fiyat olsun
    history[6].price = basePrice;

    return history;
}

// Grafik Oluştur
function initChart() {
    const ctx = document.getElementById('price-chart');
    if (!ctx) return;

    const selectedType = document.getElementById('chart-type-selector').value;
    const basePrice = currentPrices[selectedType];
    const history = generatePriceHistory(basePrice);

    const labels = history.map(h => h.day);
    const data = history.map(h => h.price);

    // Renk
    const isUp = data[6] >= data[0];
    const lineColor = isUp ? '#32d74b' : '#ff453a';
    const bgColor = isUp ? 'rgba(50, 215, 75, 0.1)' : 'rgba(255, 69, 58, 0.1)';

    if (priceChart) {
        priceChart.destroy();
    }

    priceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: GOLD_NAMES[selectedType],
                data: data,
                borderColor: lineColor,
                backgroundColor: bgColor,
                fill: true,
                tension: 0.4,
                pointRadius: 4,
                pointBackgroundColor: lineColor
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(255,255,255,0.05)'
                    },
                    ticks: {
                        color: '#8e8e93'
                    }
                },
                y: {
                    grid: {
                        color: 'rgba(255,255,255,0.05)'
                    },
                    ticks: {
                        color: '#8e8e93',
                        callback: function (value) {
                            return '₺' + value.toLocaleString('tr-TR');
                        }
                    }
                }
            }
        }
    });
}

// Fiyat Alarmları
function setupAlertListeners() {
    const btnSetAlert = document.getElementById('btn-set-alert');
    if (btnSetAlert) {
        btnSetAlert.addEventListener('click', addAlert);
    }

    const chartSelector = document.getElementById('chart-type-selector');
    if (chartSelector) {
        chartSelector.addEventListener('change', initChart);
    }

    loadAlerts();
    renderAlerts();
}

function addAlert() {
    const type = document.getElementById('alert-type').value;
    const priceInput = document.getElementById('alert-price');
    const targetPrice = parseFloat(priceInput.value);

    if (!targetPrice || targetPrice <= 0) {
        return;
    }

    const alert = {
        id: Date.now(),
        type: type,
        targetPrice: targetPrice,
        direction: targetPrice > currentPrices[type] ? 'up' : 'down'
    };

    priceAlerts.push(alert);
    saveAlerts();
    renderAlerts();

    priceInput.value = '';
}

function removeAlert(id) {
    priceAlerts = priceAlerts.filter(a => a.id !== id);
    saveAlerts();
    renderAlerts();
}

function renderAlerts() {
    const container = document.getElementById('alerts-list');
    if (!container) return;

    if (priceAlerts.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = priceAlerts.map(alert => `
        <div class="alert-item">
            <div class="alert-item-info">
                <span class="alert-item-type">${GOLD_NAMES[alert.type]}</span>
                <span class="alert-item-price">
                    ${alert.direction === 'up' ? '↑' : '↓'} ₺${formatCurrency(alert.targetPrice)}
                </span>
            </div>
            <button class="btn-remove-alert" onclick="removeAlert(${alert.id})">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `).join('');
}

function saveAlerts() {
    localStorage.setItem('priceAlerts', JSON.stringify(priceAlerts));
}

function loadAlerts() {
    const saved = localStorage.getItem('priceAlerts');
    if (saved) {
        priceAlerts = JSON.parse(saved);
    }
}

// Alarm Kontrolü (fiyat güncellemelerinde çağrılır)
function checkAlerts() {
    priceAlerts.forEach(alert => {
        const currentPrice = currentPrices[alert.type];
        let triggered = false;

        if (alert.direction === 'up' && currentPrice >= alert.targetPrice) {
            triggered = true;
        } else if (alert.direction === 'down' && currentPrice <= alert.targetPrice) {
            triggered = true;
        }

        if (triggered) {
            // Tarayıcı bildirimi
            if (Notification.permission === 'granted') {
                new Notification('GoldVault Fiyat Alarmı! 🔔', {
                    body: `${GOLD_NAMES[alert.type]} hedef fiyata ulaştı: ₺${formatCurrency(currentPrice)}`,
                    icon: '💰'
                });
            }
            // Alarmı kaldır
            removeAlert(alert.id);
        }
    });
}

// Bildirim İzni İste
function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}

// ============================================
// FAZ 4: DIŞA AKTARMA VE PAYLAŞIM
// ============================================

function setupExportListeners() {
    const btnExportCSV = document.getElementById('btn-export-csv');
    const btnShareWhatsApp = document.getElementById('btn-share-whatsapp');
    const btnShareTelegram = document.getElementById('btn-share-telegram');

    if (btnExportCSV) btnExportCSV.addEventListener('click', exportToCSV);
    if (btnShareWhatsApp) btnShareWhatsApp.addEventListener('click', shareToWhatsApp);
    if (btnShareTelegram) btnShareTelegram.addEventListener('click', shareToTelegram);
}

// CSV Dışa Aktarma
function exportToCSV() {
    const symbol = CURRENCY_SYMBOLS[settings.currency];
    const rate = EXCHANGE_RATES[settings.currency];

    // CSV başlık
    let csv = 'Altın Türü,Adet,Birim Fiyat,Toplam Değer,Alış Fiyatı,Kar/Zarar\n';

    // Her varlık için satır ekle
    for (const [type, data] of Object.entries(userAssets)) {
        if (data.amount > 0) {
            const unitPrice = currentPrices[type] * rate;
            const totalValue = data.amount * unitPrice;
            const totalCost = data.amount * data.cost * rate;
            const profit = totalValue - totalCost;

            csv += `${GOLD_NAMES[type]},`;
            csv += `${data.amount},`;
            csv += `${symbol}${formatCurrency(unitPrice)},`;
            csv += `${symbol}${formatCurrency(totalValue)},`;
            csv += `${symbol}${formatCurrency(data.cost * rate)},`;
            csv += `${profit >= 0 ? '+' : ''}${symbol}${formatCurrency(profit)}\n`;
        }
    }

    // Toplam satır
    let totalValue = 0;
    let totalCost = 0;
    for (const [type, data] of Object.entries(userAssets)) {
        totalValue += data.amount * currentPrices[type] * rate;
        totalCost += data.amount * data.cost * rate;
    }
    const totalProfit = totalValue - totalCost;

    csv += `\nTOPLAM,,,${symbol}${formatCurrency(totalValue)},${symbol}${formatCurrency(totalCost)},${totalProfit >= 0 ? '+' : ''}${symbol}${formatCurrency(totalProfit)}\n`;

    // İşlem geçmişi ekle
    if (transactions.length > 0) {
        csv += '\n\nİŞLEM GEÇMİŞİ\n';
        csv += 'Tarih,İşlem,Altın Türü,Adet,Birim Fiyat\n';

        transactions.forEach(tx => {
            csv += `${tx.date},`;
            csv += `${tx.action === 'buy' ? 'Alım' : 'Satım'},`;
            csv += `${GOLD_NAMES[tx.type]},`;
            csv += `${tx.amount},`;
            csv += `₺${formatCurrency(tx.price)}\n`;
        });
    }

    // Dosyayı indir
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `goldvault_rapor_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
}

// WhatsApp Paylaşımı
function shareToWhatsApp() {
    const message = generateShareMessage();
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
}

// Telegram Paylaşımı
function shareToTelegram() {
    const message = generateShareMessage();
    const url = `https://t.me/share/url?url=&text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
}

// Paylaşım Mesajı Oluştur
function generateShareMessage() {
    const symbol = CURRENCY_SYMBOLS[settings.currency];
    const rate = EXCHANGE_RATES[settings.currency];

    let totalValue = 0;
    let totalCost = 0;

    for (const [type, data] of Object.entries(userAssets)) {
        totalValue += data.amount * currentPrices[type] * rate;
        totalCost += data.amount * data.cost * rate;
    }

    const profit = totalValue - totalCost;
    const profitPercent = totalCost > 0 ? ((profit / totalCost) * 100).toFixed(2) : 0;

    let message = '💰 *GoldVault Portföy Özeti*\n\n';

    // Varlık listesi
    for (const [type, data] of Object.entries(userAssets)) {
        if (data.amount > 0) {
            message += `🥇 ${GOLD_NAMES[type]}: ${data.amount} adet\n`;
        }
    }

    message += `\n📊 *Toplam Değer:* ${symbol}${formatCurrency(totalValue)}\n`;
    message += `💵 *Maliyet:* ${symbol}${formatCurrency(totalCost)}\n`;
    message += `${profit >= 0 ? '📈' : '📉'} *Kar/Zarar:* ${profit >= 0 ? '+' : ''}${symbol}${formatCurrency(profit)} (${profitPercent}%)\n`;
    message += `\n📅 ${new Date().toLocaleDateString('tr-TR')}`;

    return message;
}

// Başlat
document.addEventListener('DOMContentLoaded', () => {
    init();
    setTimeout(() => {
        initChart();
        setupAlertListeners();
        setupExportListeners();
        requestNotificationPermission();
    }, 100);
});
