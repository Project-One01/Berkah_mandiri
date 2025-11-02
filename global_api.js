// global_api.js - CLEANED VERSION
const APPS_SCRIPT_URL = `https://script.google.com/macros/s/AKfycbwzcFMfNY5ggW5QRQ3joebvmHvl-AKQD9u_8Mj3-0enOD-dq02tgCTcvDNZyxSpkr9X/exec`;

// =========================================================================
// TIMEZONE UTILITIES - FIXED untuk WIB (UTC+7)
// =========================================================================

function parseYYYYMMDD(dateString) {
    if (!dateString) return new Date();
    
    if (dateString instanceof Date) return dateString;
    
    const match = dateString.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
        const year = parseInt(match[1]);
        const month = parseInt(match[2]) - 1;
        const day = parseInt(match[3]);
        
        return new Date(year, month, day);
    }
    
    return new Date(dateString);
}

function getTodayWIB() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getNowWIB() {
    return new Date().toISOString();
}

function getLocalDateString(dateInput) {
    if (!dateInput) return getTodayWIB();
    
    if (typeof dateInput === 'string') {
        const match = dateInput.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            return `${match[1]}-${match[2]}-${match[3]}`;
        }
    }
    
    const date = parseYYYYMMDD(dateInput);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    return `${year}-${month}-${day}`;
}

function parseToWIBDate(dateString) {
    if (!dateString) return new Date();
    return parseYYYYMMDD(dateString);
}

function isSameDay(date1, date2) {
    const d1 = getLocalDateString(date1);
    const d2 = getLocalDateString(date2);
    return d1 === d2;
}

// =========================================================================
// UTILITY FUNCTIONS
// =========================================================================
function isOnline() {
    return navigator.onLine; 
}

function formatRupiah(number) {
    if (isNaN(number) || number === null) number = 0;
    return new Intl.NumberFormat('id-ID', { 
        style: 'currency', 
        currency: 'IDR', 
        minimumFractionDigits: 0 
    }).format(number);
}

function formatDate(dateInput) {
    if (!dateInput) return '-';
    const date = parseToWIBDate(dateInput);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
}

function formatDateTime(dateInput) {
    if (!dateInput) return '-';
    const date = new Date(dateInput);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

function updateDateTime() {
    const now = new Date();
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric', 
        hour: '2-digit', 
        minute: '2-digit',
        timeZone: 'Asia/Jakarta'
    };
    const dateTimeEl = document.getElementById('dateTime');
    if (dateTimeEl) {
        dateTimeEl.textContent = now.toLocaleString('id-ID', options);
    }
    
    const currentDateTime = document.getElementById('currentDateTime');
    if (currentDateTime) {
        currentDateTime.textContent = now.toLocaleString('id-ID', options);
    }
}

function getBarangModalPrice(barang, isKotak) {
    if (!barang) return 0;
    
    const kelompok = barang.kelompok || 'satuan';
    const banyakItem = barang.banyakItem || 1;
    const hargaModal = barang.hargaModal || 0;
    
    // Untuk kelompok satuan, tidak ada perbedaan kotak/satuan
    if (kelompok === 'satuan') {
        return hargaModal;
    }
    
    // Untuk kelompok lainnya
    if (isKotak) {
        // Harga modal untuk kelompok utama (kotak/kodi/meter/kg/liter)
        return hargaModal;
    } else {
        // Harga modal untuk satuan turunan
        return banyakItem > 0 ? hargaModal / banyakItem : hargaModal;
    }
}

function getKelompokLabel(kelompok) {
    const labels = {
        'satuan': 'Satuan',
        'kotak': 'Kotak',
        'kodi': 'Kodi',
        'meter': 'Meter',
        'kilogram': 'Kg',
        'liter': 'Liter'
    };
    return labels[kelompok] || 'Satuan';
}

// ✅ DITAMBAHKAN: Fungsi untuk mendapatkan label satuan turunan
function getSatuanTurunanLabel(kelompok) {
    const labels = {
        'satuan': 'Satuan',
        'kotak': 'Item',
        'kodi': 'Item',
        'meter': 'Cm',
        'kilogram': 'Gram',
        'liter': 'Ml'
    };
    return labels[kelompok] || 'Satuan';
}

// ✅ DITAMBAHKAN: Fungsi untuk konversi qty berdasarkan kelompok
function convertQtyToSatuan(qty, isKotak, kelompok, banyakItem) {
    if (!isKotak || kelompok === 'satuan') {
        return qty;
    }
    
    // Jika membeli dalam kelompok (kotak/kodi/meter/kg/liter)
    // Konversi ke satuan untuk update stok
    return qty * (banyakItem || 1);
}

// =========================================================================
// API COMMUNICATION - DIRECT TO SHEETS
// =========================================================================
async function sendToSheet(action, data) {
    if (!isOnline()) {
        throw new Error('Tidak ada koneksi internet');
    }

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000);
        
        const response = await fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'cors',
            cache: 'no-cache',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ action, ...data }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP Error: ${response.status} - ${errorText}`);
        }

        const result = await response.json();
        return result;

    } catch (error) {
        throw error;
    }
}

// =========================================================================
// DATA LOADING FROM SHEETS
// =========================================================================
async function loadBarangData() {
    const response = await sendToSheet('FETCH_BARANG', {});
    
    if (response.success) {
        // ✅ Pastikan semua barang memiliki kelompok dan banyakItem
        return response.result.map(barang => ({
            ...barang,
            kelompok: barang.kelompok || 'satuan',
            banyakItem: barang.banyakItem || 1,
            hargaModalKotak: barang.hargaModal || 0,
            hargaModalSatuan: (barang.banyakItem > 0) 
                ? (barang.hargaModal || 0) / barang.banyakItem 
                : (barang.hargaModal || 0)
        }));
    }
    
    return [];
}

async function loadTransaksiData() {
    const response = await sendToSheet('FETCH_TRANSAKSI', {});
    
    if (response.success) {
        // ✅ Pastikan semua items memiliki stokSource
        const transactions = (response.result.transactions || []).map(trans => ({
            ...trans,
            items: (trans.items || []).map(item => ({
                ...item,
                stokSource: item.stokSource || 'BM1',
                qtyOriginal: item.qtyOriginal || item.qty
            }))
        }));
        
        return transactions;
    }
    
    return [];
}

async function loadBangunanData() {
    const response = await sendToSheet('FETCH_BANGUNAN', {});
    return response.success ? response.result : [];
}

async function loadTakTerdugaData() {
    const response = await sendToSheet('FETCH_TAK_TERDUGA', {});
    return response.success ? response.result : [];
}

// =========================================================================
// SAVE DATA TO SHEETS
// =========================================================================
async function saveBarangData(data) {
    // ✅ Pastikan semua barang memiliki kelompok dan banyakItem sebelum disimpan
    const dataToSave = Array.isArray(data) ? data : [data];
    const validatedData = dataToSave.map(barang => ({
        ...barang,
        kelompok: barang.kelompok || 'satuan',
        banyakItem: barang.banyakItem || 1
    }));
    
    return await sendToSheet('SAVE_BARANG', { data: validatedData });
}

async function saveTransaksiData(transaksi, detailData = []) {
    // ✅ Validasi data transaksi
    const transaksiArray = Array.isArray(transaksi) ? transaksi : [transaksi];
    
    // ✅ Validasi detail data - pastikan semua item punya stokSource
    const validatedDetailData = detailData.map(detail => ({
        ...detail,
        stokSource: detail.stokSource || 'BM1',
        qtyOriginal: detail.qtyOriginal || detail.qty
    }));
    
    console.log('[SAVE_TRANSAKSI] Sending data:', {
        transactions: transaksiArray.length,
        details: validatedDetailData.length
    });
    
    return await sendToSheet('SAVE_TRANSAKSI', { 
        data: transaksiArray, 
        detailData: validatedDetailData 
    });
}

async function saveBangunanData(data) {
    return await sendToSheet('SAVE_BANGUNAN', { 
        data: Array.isArray(data) ? data : [data] 
    });
}

async function saveTakTerdugaData(data) {
    return await sendToSheet('SAVE_TAK_TERDUGA', { 
        data: Array.isArray(data) ? data : [data] 
    });
}

// =========================================================================
// DELETE DATA FROM SHEETS
// =========================================================================
async function deleteBarangById(id) {
    return await sendToSheet('DELETE_BARANG', { id });
}

async function deleteBangunanByData(tanggal, keterangan, jumlah) {
    return await sendToSheet('DELETE_BANGUNAN', { tanggal, keterangan, jumlah });
}

async function deleteTakTerdugaByData(waktu, biaya) {
    return await sendToSheet('DELETE_TAK_TERDUGA', { waktu, biaya });
}

// =========================================================================
// RELOAD PAGE DATA
// =========================================================================
async function reloadPageData() {
    window.dispatchEvent(new CustomEvent('dataReloaded'));
}

// =========================================================================
// CONNECTION STATUS
// =========================================================================
function updateConnectionStatus() {
    const statusEl = document.getElementById('connectionStatus');
    const statusText = document.getElementById('statusText');
    
    if (!statusEl || !statusText) return;
    
    if (isOnline()) {
        statusEl.className = 'connection-status online';
        statusText.textContent = 'Online';
    } else {
        statusEl.className = 'connection-status offline';
        statusText.textContent = 'Offline';
    }
}

window.addEventListener('online', () => {
    updateConnectionStatus();
    reloadPageData();
});

window.addEventListener('offline', () => {
    updateConnectionStatus();
});

// =========================================================================
// TERBILANG FUNCTION (untuk print invoice)
// =========================================================================
function terbilang(angka) {
    const bilangan = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];
    if (angka === 0) return "Nol";
    if (angka < 12) return bilangan[angka];
    if (angka < 20) return terbilang(angka - 10) + " Belas";
    if (angka < 100) return terbilang(Math.floor(angka / 10)) + " Puluh " + terbilang(angka % 10);
    if (angka < 200) return "Seratus " + terbilang(angka - 100);
    if (angka < 1000) return terbilang(Math.floor(angka / 100)) + " Ratus " + terbilang(angka % 100);
    if (angka < 2000) return "Seribu " + terbilang(angka - 1000);
    if (angka < 1000000) return terbilang(Math.floor(angka / 1000)) + " Ribu " + terbilang(angka % 1000);
    if (angka < 1000000000) return terbilang(Math.floor(angka / 1000000)) + " Juta " + terbilang(angka % 1000000);
    if (angka < 1000000000000) return terbilang(Math.floor(angka / 1000000000)) + " Miliar " + terbilang(angka % 1000000000);
    return "Angka terlalu besar";
}

// =========================================================================
// INITIALIZATION
// =========================================================================
function initGlobalAPI() {
    console.log('[GLOBAL_API] Initializing...');
    
    updateDateTime();
    setInterval(updateDateTime, 1000);
    
    updateConnectionStatus();
    setInterval(updateConnectionStatus, 5000);
    
    console.log('[GLOBAL_API] Ready!');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGlobalAPI);
} else {
    initGlobalAPI();
}