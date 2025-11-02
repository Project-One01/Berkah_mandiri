// owner.js - FINAL VERSION (Direct Sheets Storage Only)

// =========================================================================
// GLOBAL VARIABLES
// =========================================================================
let barangData = [];
let transaksiData = [];
let bangunanData = [];
let takTerdugaData = [];
let currentKeuanganFilter = 'semua';
// =========================================================================
// LOADING INDICATOR
// =========================================================================
function showLoading(show) {
  let loader = document.getElementById('globalLoader');
  
  if (!loader && show) {
    loader = document.createElement('div');
    loader.id = 'globalLoader';
    loader.innerHTML = '<div class="loader-spinner"></div><p>Memuat data...</p>';
    loader.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.7);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:9999;color:#fff;';
    document.body.appendChild(loader);
  }
  
  if (loader) {
    loader.style.display = show ? 'flex' : 'none';
  }
}

// =========================================================================
// LOAD INITIAL DATA
// =========================================================================
async function loadInitialData() {
  console.log('[Load] Memuat data dari Sheets...');
  
  try {
    if (!isOnline()) {
      alert('❌ Tidak ada koneksi internet. Aplikasi memerlukan koneksi untuk bekerja.');
      return;
    }
    
    showLoading(true);
    
    const [barang, transaksi, bangunan, takTerduga] = await Promise.all([
      loadBarangData(),
      loadTransaksiData(),
      loadBangunanData(),
      loadTakTerdugaData()
    ]);
    
    barangData = barang;
    transaksiData = transaksi.transactions || transaksi;
    bangunanData = bangunan;
    takTerdugaData = takTerduga;
    
    console.log('[Load] Data dimuat - Barang:', barangData.length, 'Transaksi:', transaksiData.length, 'Bangunan:', bangunanData.length, 'TakTerduga:', takTerdugaData.length);
    
    if (barangData.length === 0) {
      console.warn('[Load] WARNING: Data barang kosong! Gross profit tidak akan akurat.');
    }
    
  } catch (error) {
    console.error('[Load] Error:', error);
    alert('❌ Gagal memuat data dari server. Silakan cek koneksi internet dan refresh halaman.');
  } finally {
    showLoading(false);
  }
}

// =========================================================================
// NAVIGATION
// =========================================================================
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const pages = document.querySelectorAll('.page');
  const sidebar = document.querySelector('.sidebar');
  
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetPage = item.dataset.page;
      
      if (window.realtimeInterval && targetPage !== 'realtime-diagram') {
        clearInterval(window.realtimeInterval);
        window.realtimeInterval = null;
      }
      
      navItems.forEach(nav => nav.classList.remove('active'));
      pages.forEach(page => page.classList.remove('active'));
      
      item.classList.add('active');
      document.getElementById(targetPage).classList.add('active');
      document.getElementById('pageTitle').textContent = item.querySelector('span').textContent;
      
      loadPageData(targetPage);
      if (sidebar) sidebar.classList.remove("show");
    });
  });
  
  const btnMenu = document.getElementById('btnMenu');
  if (btnMenu) {
    btnMenu.addEventListener('click', () => {
      if (sidebar) sidebar.classList.toggle('show');
    });
  }

  document.addEventListener("click", (e) => {
    if (!sidebar) return;
    const isClickInsideSidebar = sidebar.contains(e.target);
    const isClickOnMenuButton = btnMenu && btnMenu.contains(e.target);
    
    if (!isClickInsideSidebar && !isClickOnMenuButton && sidebar.classList.contains("show")) {
      sidebar.classList.remove("show");
    }
  });
}

// =========================================================================
// LOAD PAGE DATA
// =========================================================================
async function loadPageData(page) {
  console.log('[LoadPage] Loading page:', page);
  
  try {
    showLoading(true);
    
    if (isOnline()) {
      const [barang, transaksi, bangunan, takTerduga] = await Promise.all([
        loadBarangData(),
        loadTransaksiData(),
        loadBangunanData(),
        loadTakTerdugaData()
      ]);
      
      barangData = barang;
      transaksiData = transaksi.transactions || transaksi;
      bangunanData = bangunan;
      takTerdugaData = takTerduga;
      
      console.log('[LoadPage] Data refreshed - Barang:', barangData.length);
    } else {
      alert('⚠️ Mode Offline. Data mungkin tidak terbaru.');
    }
    
  } catch (error) {
    console.error('[LoadPage] Error:', error);
    alert('⚠️ Gagal memuat data terbaru.');
  } finally {
    showLoading(false);
  }

  switch(page) {
    case 'dashboard':
      updateDashboard();
      break;
    case 'stok':
      renderStokTable();
      resetStokForm();
      break;
    case 'keuangan':
      initKeuangan();
      renderKeuanganTable();
      break;
    case 'realtime-diagram':
      updateRealtime();
      
      if (window.realtimeInterval) {
        clearInterval(window.realtimeInterval);
      }
      window.realtimeInterval = setInterval(() => {
        const currentPage = document.querySelector('.page.active');
        if (currentPage && currentPage.id === 'realtime-diagram') {
          updateRealtime();
        }
      }, 10000);
      
      const activePeriod = document.querySelector('#realtime-diagram .btn-filter.active')?.dataset.period || 'daily';
      updateDiagram(activePeriod);
      break;
    case 'pengeluaran':
      renderBangunanTable();
      renderTakTerdugaTable();
      break;
  }
}

// =========================================================================
// DASHBOARD
// =========================================================================
function updateDashboard() {
  console.log('[Dashboard] Updating with barangData:', barangData.length, 'transaksiData:', transaksiData.length);
  
  document.getElementById('totalBarang').textContent = barangData.length;
  
  const today = getTodayWIB();
  console.log('[Dashboard] Today WIB:', today);
  
  const todayTransactions = transaksiData.filter(t => {
    const tDate = getLocalDateString(t.tanggal);
    const isToday = tDate === today;
    const isPemasukan = t.jenis === 'Pemasukan';
    const notRefundExchange = !t.tipeProses;
    
    if (isToday && isPemasukan && notRefundExchange) {
      console.log('[Dashboard] Found transaction:', t.nama, t.total);
    }
    
    return isToday && isPemasukan && notRefundExchange;
  });
  
  console.log('[Dashboard] Today transactions:', todayTransactions.length);
  
  const todayIncome = todayTransactions.reduce((sum, t) => sum + (t.total || 0), 0);
  console.log('[Dashboard] Today income:', todayIncome);
  
  document.getElementById('pemasukanHariIni').textContent = formatRupiah(todayIncome);
  document.getElementById('transaksiHariIni').textContent = todayTransactions.length;
  
  const lowStock = barangData.filter(b => (b.stokBM1 + b.stokBM2) < 20);
  document.getElementById('stokMenipis').textContent = lowStock.length;
  
  renderRecentTransactions();
  renderLowStockAlert(lowStock);
}

function renderRecentTransactions() {
  const container = document.getElementById('recentTransList');
  const recent = transaksiData
    .filter(t => t.jenis === 'Pemasukan' && !t.tipeProses) 
    .slice(-5).reverse();
  
  if (recent.length === 0) {
    container.innerHTML = '<p class="empty-message">Belum ada transaksi</p>';
    return;
  }
  
  container.innerHTML = recent.map(t => {
    let barangDisplay = t.barang;
    if (barangDisplay && barangDisplay.length > 30) {
      barangDisplay = barangDisplay.substring(0, 30) + '...';
    }
    
    return `
      <div class="trans-item">
        <div class="trans-info">
          <h4>${t.nama || 'Transaksi'}</h4>
          <p>${formatDateTime(t.waktu)} - ${barangDisplay}</p>
        </div>
        <div class="trans-amount">${formatRupiah(t.total)}</div>
      </div>
    `;
  }).join('');
}

function renderLowStockAlert(lowStock) {
  const container = document.getElementById('lowStockList');
  
  if (lowStock.length === 0) {
    container.innerHTML = '<p class="empty-message">Semua stok aman</p>';
    return;
  }
  
  container.innerHTML = lowStock.map(b => {
    return `
      <div class="stock-item">
        <div class="stock-info">
          <h4>${b.nama}</h4>
          <p>ID: ${b.id}</p>
        </div>
        <div class="stock-alert">${b.stokBM1 + b.stokBM2} item</div>
      </div>
    `;
  }).join('');
}

// =========================================================================
// STOK MANAGEMENT
// =========================================================================
// Update initStokManagement() function in owner.js

function initStokManagement() {
  const searchInput = document.getElementById('searchBarangStok');
  const btnSearch = document.getElementById('btnSearchStok');
  const form = document.getElementById('formStokInput');
  const idInput = document.getElementById('stokIdBarang');
  
  // Initialize Kelompok Barang buttons
  initKelompokButtons();
  
  function performSearchStok() {
    const query = searchInput.value.toLowerCase().trim();
    const barang = barangData.find(b => b.id.toLowerCase() === query || b.nama.toLowerCase().includes(query));
    
    if (barang) {
      fillStokForm(barang);
      document.getElementById('stokIsNew').value = 'false';
      document.getElementById('idStokAlert').style.display = 'block';
      document.getElementById('stokButtonText').textContent = 'Update Stok & Harga';
    } else {
      resetStokForm();
      if (query && !isNaN(query)) {
        idInput.value = query;
      }
    }
    renderStokTable();
  }
  
  if (btnSearch) {
    btnSearch.addEventListener('click', performSearchStok);
  }
  
  if (searchInput) {
    searchInput.addEventListener('keyup', (e) => {
      if (e.key === 'Enter') {
        performSearchStok();
      }
    });
  }

  if (idInput) {
    idInput.addEventListener('input', () => {
      const id = idInput.value;
      const barang = barangData.find(b => b.id === id);

      if (barang) {
        document.getElementById('stokIsNew').value = 'false';
        document.getElementById('idStokAlert').style.display = 'block';
        document.getElementById('stokButtonText').textContent = 'Update Stok & Harga';
        fillStokForm(barang);
      } else {
        document.getElementById('stokIsNew').value = 'true';
        document.getElementById('idStokAlert').style.display = 'none';
        document.getElementById('stokButtonText').textContent = 'Tambah Barang';
        document.getElementById('stokIndex').value = '';
      }
    });
  }
  
  if (form) {
    form.addEventListener('submit', handleStokFormSubmit);
  }
  
  const btnReset = document.getElementById('btnResetStok');
  if (btnReset) {
    btnReset.addEventListener('click', resetStokForm);
  }
  
  // Auto-calculate harga turunan
  const hargaKotakInput = document.getElementById('stokHargaKotak');
  const banyakItemInput = document.getElementById('stokBanyakItem');
  
  if (hargaKotakInput) {
    hargaKotakInput.addEventListener('input', calculateHargaTurunan);
  }
  
  if (banyakItemInput) {
    banyakItemInput.addEventListener('input', calculateHargaTurunan);
  }
}

function initKelompokButtons() {
  const buttons = document.querySelectorAll('.btn-kelompok');
  const kelompokInput = document.getElementById('stokKelompok');
  const groupBanyakItem = document.getElementById('groupBanyakItem');
  const groupTurunan = document.getElementById('groupTurunan');
  const banyakItemInput = document.getElementById('stokBanyakItem');
  
  const labelBanyakItem = document.getElementById('labelBanyakItem');
  const labelModalKelompok = document.getElementById('labelModalKelompok');
  const labelJualKelompok = document.getElementById('labelJualKelompok');
  const labelTurunan = document.getElementById('labelTurunan');
  const infoTurunan = document.getElementById('infoTurunan');
  
  buttons.forEach(btn => {
    btn.addEventListener('click', function() {
      // Remove active from all
      buttons.forEach(b => b.classList.remove('active'));
      
      // Add active to clicked
      this.classList.add('active');
      
      const kelompok = this.dataset.kelompok;
      kelompokInput.value = kelompok;
      
      // Reset
      groupBanyakItem.style.display = 'none';
      groupTurunan.style.display = 'none';
      banyakItemInput.value = 1;
      
      // Update based on kelompok
      switch(kelompok) {
        case 'satuan':
          labelModalKelompok.textContent = 'Satuan';
          labelJualKelompok.textContent = 'Satuan';
          break;
          
        case 'kotak':
          labelModalKelompok.textContent = 'Kotak';
          labelJualKelompok.textContent = 'Kotak';
          labelBanyakItem.textContent = 'Kotak';
          labelTurunan.textContent = 'Item';
          infoTurunan.textContent = 'Harga per item (otomatis dihitung dari harga kotak ÷ banyak item)';
          groupBanyakItem.style.display = 'block';
          groupTurunan.style.display = 'block';
          break;
          
        case 'kodi':
          labelModalKelompok.textContent = 'Kodi';
          labelJualKelompok.textContent = 'Kodi';
          labelBanyakItem.textContent = 'Kodi';
          labelTurunan.textContent = 'Item';
          infoTurunan.textContent = '1 Kodi = 20 item (otomatis)';
          banyakItemInput.value = 20;
          banyakItemInput.readOnly = true;
          groupBanyakItem.style.display = 'block';
          groupTurunan.style.display = 'block';
          break;
          
        case 'meter':
          labelModalKelompok.textContent = 'Meter';
          labelJualKelompok.textContent = 'Meter';
          labelBanyakItem.textContent = 'Meter';
          labelTurunan.textContent = 'Sentimeter';
          infoTurunan.textContent = '1 Meter = 100 sentimeter (otomatis)';
          banyakItemInput.value = 100;
          banyakItemInput.readOnly = true;
          groupBanyakItem.style.display = 'block';
          groupTurunan.style.display = 'block';
          break;
          
        case 'kilogram':
          labelModalKelompok.textContent = 'Kilogram';
          labelJualKelompok.textContent = 'Kilogram';
          labelBanyakItem.textContent = 'Kilogram';
          labelTurunan.textContent = 'Gram';
          infoTurunan.textContent = '1 Kilogram = 1000 gram (otomatis)';
          banyakItemInput.value = 1000;
          banyakItemInput.readOnly = true;
          groupBanyakItem.style.display = 'block';
          groupTurunan.style.display = 'block';
          break;
          
        case 'liter':
          labelModalKelompok.textContent = 'Liter';
          labelJualKelompok.textContent = 'Liter';
          labelBanyakItem.textContent = 'Liter';
          labelTurunan.textContent = 'Mililiter';
          infoTurunan.textContent = '1 Liter = 1000 mililiter (otomatis)';
          banyakItemInput.value = 1000;
          banyakItemInput.readOnly = true;
          groupBanyakItem.style.display = 'block';
          groupTurunan.style.display = 'block';
          break;
      }
      
      calculateHargaTurunan();
    });
  });
  
  // Set default active
  const defaultBtn = document.querySelector('.btn-kelompok[data-kelompok="satuan"]');
  if (defaultBtn) defaultBtn.classList.add('active');
}

function calculateHargaTurunan() {
  const kelompok = document.getElementById('stokKelompok').value;
  const hargaKotak = parseFloat(document.getElementById('stokHargaKotak').value) || 0;
  const banyakItem = parseFloat(document.getElementById('stokBanyakItem').value) || 1;
  const hargaSatuanInput = document.getElementById('stokHargaSatuan');
  
  if (kelompok !== 'satuan' && banyakItem > 0) {
    const hargaTurunan = Math.round(hargaKotak / banyakItem);
    hargaSatuanInput.value = hargaTurunan;
  } else {
    hargaSatuanInput.value = 0;
  }
}

function fillStokForm(barang) {
  const index = barangData.findIndex(b => b.id === barang.id);

  document.getElementById('stokIndex').value = index;
  document.getElementById('stokIdBarang').value = barang.id;
  document.getElementById('stokNamaBarang').value = barang.nama;
  document.getElementById('stokHargaKotak').value = barang.hargaKotak || 0;
  document.getElementById('stokHargaSatuan').value = barang.hargaSatuan || 0;
  document.getElementById('stokHargaModal').value = barang.hargaModal || 0;
  document.getElementById('stokBM1').value = barang.stokBM1 || 0;
  document.getElementById('stokBM2').value = barang.stokBM2 || 0;
  
  // Set kelompok
  const kelompok = barang.kelompok || 'satuan';
  document.getElementById('stokKelompok').value = kelompok;
  
  // Set banyak item
  const banyakItem = barang.banyakItem || 1;
  document.getElementById('stokBanyakItem').value = banyakItem;
  
  // Activate correct button
  const buttons = document.querySelectorAll('.btn-kelompok');
  buttons.forEach(b => b.classList.remove('active'));
  const activeBtn = document.querySelector(`.btn-kelompok[data-kelompok="${kelompok}"]`);
  if (activeBtn) {
    activeBtn.click();
  }
}

function resetStokForm() {
  const form = document.getElementById('formStokInput');
  if (form) form.reset();
  
  document.getElementById('stokIsNew').value = 'true';
  document.getElementById('stokIndex').value = '';
  document.getElementById('idStokAlert').style.display = 'none';
  document.getElementById('stokButtonText').textContent = 'Tambah Barang';
  document.getElementById('stokBM1').value = 0;
  document.getElementById('stokBM2').value = 0;
  document.getElementById('stokHargaModal').value = 0;
  document.getElementById('stokHargaKotak').value = 0;
  document.getElementById('stokHargaSatuan').value = 0;
  document.getElementById('stokIdBarang').value = '';
  document.getElementById('stokBanyakItem').value = 1;
  
  const searchInput = document.getElementById('searchBarangStok');
  if (searchInput) searchInput.value = '';
  
  // Reset to satuan
  const buttons = document.querySelectorAll('.btn-kelompok');
  buttons.forEach(b => b.classList.remove('active'));
  const defaultBtn = document.querySelector('.btn-kelompok[data-kelompok="satuan"]');
  if (defaultBtn) defaultBtn.click();
}

async function handleStokFormSubmit(e) {
  e.preventDefault();
  
  if (!isOnline()) {
    alert('❌ Tidak ada koneksi internet. Simpan data memerlukan koneksi online.');
    return;
  }
  
  const isNew = document.getElementById('stokIsNew').value === 'true';
  const idBarang = document.getElementById('stokIdBarang').value.trim();
  const index = document.getElementById('stokIndex').value;
  
  if (!idBarang || !document.getElementById('stokNamaBarang').value) {
    alert('ID dan Nama Barang wajib diisi!');
    return;
  }

  const kelompok = document.getElementById('stokKelompok').value;
  const banyakItem = parseInt(document.getElementById('stokBanyakItem').value) || 1;
  const hargaModal = parseFloat(document.getElementById('stokHargaModal').value) || 0;
  const hargaKotak = parseFloat(document.getElementById('stokHargaKotak').value) || 0;
  const hargaSatuan = parseFloat(document.getElementById('stokHargaSatuan').value) || 0;

  const newBarangData = {
    id: idBarang,
    nama: document.getElementById('stokNamaBarang').value,
    kelompok: kelompok,
    banyakItem: banyakItem,
    hargaKotak: hargaKotak,
    hargaSatuan: hargaSatuan,
    hargaModal: hargaModal,
    stokBM1: parseInt(document.getElementById('stokBM1').value) || 0,
    stokBM2: parseInt(document.getElementById('stokBM2').value) || 0,
    tanggal: getTodayWIB(),
    hargaModalKotak: hargaModal,
    hargaModalSatuan: kelompok !== 'satuan' && banyakItem > 0 ? hargaModal / banyakItem : hargaModal
  };
  
  if (newBarangData.hargaModal === 0) {
    alert('Harga modal wajib diisi untuk perhitungan laba!');
    return;
  }

  if (isNew) {
    if (barangData.some(b => b.id === idBarang)) {
      alert('ID Barang sudah ada. Gunakan tombol update atau reset form.');
      return;
    }
    barangData.push(newBarangData);
  } else {
    const existingBarangIndex = barangData.findIndex(b => b.id === idBarang);
    if (existingBarangIndex !== -1 && existingBarangIndex !== parseInt(index)) {
      alert('ID Barang sudah dipakai oleh barang lain.');
      return;
    }
    barangData[parseInt(index)] = newBarangData;
  }
  
  try {
    showLoading(true);
    
    await saveBarangData(barangData);
    
    alert(isNew ? 'Barang berhasil ditambahkan!' : 'Barang berhasil diupdate!');
    
    renderStokTable();
    resetStokForm();
    updateDashboard();
    
  } catch (error) {
    console.error('[StokSubmit] Error:', error);
    alert('❌ Gagal menyimpan data. Silakan cek koneksi dan coba lagi.');
  } finally {
    showLoading(false);
  }
}

function renderStokTable() {
  const tbody = document.getElementById('stokTableBody');
  
  if (!tbody) return;
  
  if (barangData.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-message">Belum ada data barang</td></tr>';
    return;
  }
  
  tbody.innerHTML = barangData.map((item, index) => {
    const kelompokLabel = getKelompokLabel(item.kelompok || 'satuan');
    return `
      <tr>
        <td>${item.id}</td>
        <td>${item.nama}</td>
        <td><span class="kelompok-badge">${kelompokLabel}</span></td>
        <td>${item.stokBM1}</td>
        <td>${item.stokBM2}</td>
        <td><strong>${item.stokBM1 + item.stokBM2}</strong></td>
        <td>
          <button class="btn-edit" onclick="editBarangStok('${item.id}')">
            <i class="fas fa-edit"></i> Edit
          </button>
          <button class="btn-delete" onclick="deleteBarangStok(${index})">
            <i class="fas fa-trash"></i> Hapus
          </button>
        </td>
      </tr>
    `;
  }).join('');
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

window.editBarangStok = function(itemId) {
  const barang = barangData.find(b => b.id === itemId);
  if (barang) {
    fillStokForm(barang);
    document.getElementById('stokIsNew').value = 'false';
    document.getElementById('idStokAlert').style.display = 'block';
    document.getElementById('stokButtonText').textContent = 'Update Stok & Harga';
    document.getElementById('searchBarangStok').value = itemId;
    document.getElementById('stok').scrollIntoView({ behavior: 'smooth' });
  }
};

window.deleteBarangStok = async function(index) {
  if (!isOnline()) {
    alert('❌ Tidak ada koneksi internet. Hapus data memerlukan koneksi online.');
    return;
  }
  
  if (confirm('Yakin ingin menghapus barang ini? Tindakan ini tidak dapat dibatalkan!')) {
    const idToDelete = barangData[index].id;
    
    try {
      showLoading(true);
      
      await deleteBarangById(idToDelete);
      
      barangData.splice(index, 1);
      
      renderStokTable();
      alert('Barang berhasil dihapus!');
      updateDashboard();
      
    } catch (error) {
      console.error('[DeleteBarang] Error:', error);
      alert('❌ Gagal menghapus data. Silakan coba lagi.');
    } finally {
      showLoading(false);
    }
  }
};

// =========================================================================
// GROSS PROFIT CALCULATION
// =========================================================================
function calculateGrossProfit(transaction) {
  if (transaction.jenis !== 'Pemasukan' || !transaction.items || !Array.isArray(transaction.items)) {
    return 0;
  }
  
  if (!barangData || barangData.length === 0) {
    console.warn('[GrossProfit] barangData kosong, load ulang...');
    return 0;
  }
  
  let totalModal = 0;
  
  transaction.items.forEach(item => {
    if (item.hargaModalUnit && item.hargaModalUnit > 0) {
      totalModal += item.hargaModalUnit * item.qty;
      return;
    }
    
    const barang = barangData.find(b => b.id === item.id);
    
    if (!barang) {
      const estimatedModal = item.harga * 0.7;
      console.warn('[GrossProfit] Barang', item.id, 'tidak ditemukan, estimasi:', formatRupiah(estimatedModal));
      totalModal += estimatedModal * item.qty;
      return;
    }
    
    const modalUnit = getBarangModalPrice(barang, item.isKotak);
    totalModal += (modalUnit || 0) * item.qty;
  });
  
  return transaction.total - totalModal;
}

// =========================================================================
// KEUANGAN
// =========================================================================
function initKeuangan() {
  const filterBulan = document.getElementById('filterBulan');
  const filterTahun = document.getElementById('filterTahun');
  const btnPrintKeuangan = document.getElementById('btnPrintKeuangan');
  
  if (!filterBulan || !filterTahun) return;
  
  const currentYear = new Date().getFullYear();
  const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');
  
  if (filterTahun.options.length === 0) {
    for (let i = currentYear; i >= currentYear - 5; i--) {
      const option = document.createElement('option');
      option.value = i;
      option.textContent = i;
      filterTahun.appendChild(option);
    }
  }
  
  filterTahun.value = currentYear;
  filterBulan.value = currentMonth;

  filterBulan.onchange = renderKeuanganTable;
  filterTahun.onchange = renderKeuanganTable;
  
  if (btnPrintKeuangan) {
    btnPrintKeuangan.onclick = printKeuanganTable;
  }
  
  // Filter buttons
  const btnFilterSemua = document.getElementById('btnFilterSemua');
  const btnFilterTransaksi = document.getElementById('btnFilterTransaksi');
  const btnFilterPengeluaran = document.getElementById('btnFilterPengeluaran');
  const btnFilterBarang = document.getElementById('btnFilterBarang');
  
  if (btnFilterSemua) {
    btnFilterSemua.onclick = () => {
      currentKeuanganFilter = 'semua';
      updateFilterButtons();
      renderKeuanganTable();
    };
  }
  
  if (btnFilterTransaksi) {
    btnFilterTransaksi.onclick = () => {
      currentKeuanganFilter = 'transaksi';
      updateFilterButtons();
      renderKeuanganTable();
    };
  }
  
  if (btnFilterPengeluaran) {
    btnFilterPengeluaran.onclick = () => {
      currentKeuanganFilter = 'pengeluaran';
      updateFilterButtons();
      renderKeuanganTable();
    };
  }
  
  if (btnFilterBarang) {
    btnFilterBarang.onclick = () => {
      currentKeuanganFilter = 'barang';
      updateFilterButtons();
      renderKeuanganTable();
    };
  }
}

function updateFilterButtons() {
  const buttons = ['btnFilterSemua', 'btnFilterTransaksi', 'btnFilterPengeluaran', 'btnFilterBarang'];
  buttons.forEach(btnId => {
    const btn = document.getElementById(btnId);
    if (btn) btn.classList.remove('active');
  });
  
  const activeBtn = document.getElementById(`btnFilter${currentKeuanganFilter.charAt(0).toUpperCase() + currentKeuanganFilter.slice(1)}`);
  if (activeBtn) activeBtn.classList.add('active');
}

function renderKeuanganTable() {
  const bulan = document.getElementById('filterBulan').value;
  const tahun = document.getElementById('filterTahun').value;
  const tbody = document.getElementById('keuanganTableBody');
  
  if (!tbody) return;
  
  // Filter by month and year ONLY - tidak filter kategori di sini
  let allMonthData = transaksiData.filter(t => {
    const date = parseToWIBDate(t.tanggal);
    return String(date.getMonth() + 1).padStart(2, '0') === bulan && 
           date.getFullYear() === parseInt(tahun);
  });
  
  // ========================================================================
  // HITUNG SUMMARY DARI SEMUA DATA BULAN (TIDAK TERPENGARUH FILTER KATEGORI)
  // ========================================================================
  let totalPemasukan = 0;
  let totalPengeluaran = 0;
  let totalGrossProfit = 0;
  
  allMonthData.forEach(t => {
    // PEMASUKAN: Hanya transaksi penjualan biasa (bukan refund/exchange)
    if (t.jenis === 'Pemasukan' && !t.tipeProses) {
      totalPemasukan += t.total;
      totalGrossProfit += calculateGrossProfit(t);
    }
    
    // PENGELUARAN: Semua pengeluaran KECUALI refund/exchange
    if (t.jenis === 'Pengeluaran' && !t.tipeProses) {
      totalPengeluaran += t.total;
    }
    
    // PENGELUARAN: Biaya Tak Terduga
    if (t.jenis === 'Pengeluaran' && t.tipeProses === 'biaya') {
      totalPengeluaran += t.total;
    }
    
    // PENGELUARAN: Simpan Uang Bangunan
    if (t.jenis === 'Pengeluaran' && t.tipeProses === 'simpan-bangunan') {
      totalPengeluaran += t.total;
    }
  });
  
  // Update summary cards (SELALU MENGHITUNG SEMUA DATA)
  updateKeuanganSummary(totalPemasukan, totalPengeluaran, totalGrossProfit);
  
  // ========================================================================
  // FILTER DATA UNTUK TABEL (BERDASARKAN KATEGORI YANG DIPILIH)
  // ========================================================================
  let filteredForTable = [...allMonthData];
  
  if (currentKeuanganFilter === 'transaksi') {
    // Transaksi: Penjualan, refund, tukar
    filteredForTable = filteredForTable.filter(t => 
      t.jenis === 'Pemasukan' || 
      t.tipeProses === 'refund' || 
      t.tipeProses === 'exchange'
    );
  } else if (currentKeuanganFilter === 'pengeluaran') {
    // Pengeluaran: Simpan bangunan, biaya tak terduga
    filteredForTable = filteredForTable.filter(t => 
      t.tipeProses === 'biaya' || 
      (t.jenis === 'Pengeluaran' && !t.tipeProses && !t.items)
    );
  } else if (currentKeuanganFilter === 'barang') {
    // Barang: Barang masuk, barang baru
    filteredForTable = filteredForTable.filter(t => 
      t.jenis === 'Pengeluaran' && 
      !t.tipeProses && 
      t.barang && 
      t.barang !== 'Biaya Tak Terduga'
    );
  }
  // else: 'semua' - tampilkan semua data
  
  // Sort by date
  filteredForTable.sort((a, b) => new Date(a.waktu) - new Date(b.waktu));
  
  // ========================================================================
  // RENDER TABEL
  // ========================================================================
  if (filteredForTable.length === 0) {
    tbody.innerHTML = '<tr><td colspan="10" class="empty-message">Tidak ada data pada filter ini</td></tr>';
    return;
  }
  
  let currentMonth = null;
  let rowsHTML = '';
  
  filteredForTable.forEach((t, index) => {
    const tDate = parseToWIBDate(t.tanggal);
    const tMonth = tDate.getMonth();
    
    // Add month separator
    if (currentMonth !== null && currentMonth !== tMonth) {
      rowsHTML += '<tr class="month-separator"><td colspan="10"></td></tr>';
    }
    currentMonth = tMonth;
    
    let barangList = '<ul class="barang-list">';
    let hargaList = '<ul class="barang-list">';
    let labaKotor = 0;
    let totalDisplay = t.total;

    // TRANSAKSI PENJUALAN BIASA
    if (t.jenis === 'Pemasukan' && !t.tipeProses && t.items && t.items.length > 0) {
      labaKotor = calculateGrossProfit(t);

      t.items.forEach(item => {
        const unit = item.isKotak ? 'Kotak' : 'Satuan';
        const prefix = item.isRefunded ? '-' : '+';
        const displayQty = item.qty;
        const itemClass = item.isRefunded ? 'refunded-item' : '';

        barangList += `<li class="${itemClass}">${prefix} ${item.nama} (${displayQty} ${unit})</li>`;
        hargaList += `<li class="${itemClass}">${formatRupiah(item.harga)}</li>`;
      });
    } 
    // REFUND (Uang Keluar - TIDAK DIHITUNG DI SUMMARY)
    else if (t.tipeProses === 'refund') {
      labaKotor = 0; // Tidak ada laba

      if (t.items && t.items.length > 0) {
        t.items.forEach(item => {
          const unit = item.isKotak ? 'Kotak' : 'Satuan';
          const prefix = item.isRefunded ? '-' : '+';
          const displayQty = item.qty;
          const itemClass = item.isRefunded ? 'refunded-item' : 'success-item';

          barangList += `<li class="${itemClass}">${prefix} ${item.nama} (${displayQty} ${unit})</li>`;
          hargaList += `<li class="${itemClass}">${formatRupiah(item.harga)}</li>`;
        });
      }
    } 
    // TUKAR BARANG (Exchange)
    else if (t.tipeProses === 'exchange') {
      labaKotor = 0; // Tidak ada laba

      if (t.items && t.items.length > 0) {
        t.items.forEach(item => {
          const unit = item.isKotak ? 'Kotak' : 'Satuan';
          const prefix = item.isRefunded ? '-' : '+';
          const displayQty = item.qty;
          const itemClass = item.isRefunded ? 'refunded-item' : 'success-item';

          barangList += `<li class="${itemClass}">${prefix} ${item.nama} (${displayQty} ${unit})</li>`;
          hargaList += `<li class="${itemClass}">${formatRupiah(item.harga)}</li>`;
        });
      }
    } 
    // PENGELUARAN (Barang/Biaya)
    else if (t.jenis === 'Pengeluaran') {
      labaKotor = 0;
      barangList += `<li>${t.barang || '-'}</li>`;
      hargaList += `<li>${formatRupiah(t.total)}</li>`;
    }
    
    barangList += '</ul>';
    hargaList += '</ul>';

    let statusClass = '';
    if (t.status === 'Lunas') statusClass = 'status-lunas';
    else if (t.jenis === 'Pengeluaran' || t.tipeProses === 'refund' || t.tipeProses === 'exchange') statusClass = 'status-keluar';
    else statusClass = 'status-belum-lunas';

    const profitClass = labaKotor >= 0 ? 'profit-positive' : 'profit-negative';

    rowsHTML += `
      <tr>
        <td>${formatDate(t.tanggal)}</td>
        <td>${t.jenis}</td>
        <td>${t.nama}</td>
        <td>${t.alamat}</td>
        <td>${barangList}</td>
        <td>${hargaList}</td>
        <td>${formatRupiah(totalDisplay)}</td>
        <td><span class="${profitClass}">${formatRupiah(labaKotor)}</span></td>
        <td><span class="${statusClass}">${t.status}</span></td>
        <td>${t.catatan}</td>
      </tr>
    `;
  });
  
  tbody.innerHTML = rowsHTML;
}

function updateKeuanganSummary(pemasukan, pengeluaran, labaKotor) {
  const saldoBersih = pemasukan - pengeluaran;
  const labaBersih = labaKotor - pengeluaran;
  
  document.getElementById('totalPemasukan').textContent = formatRupiah(pemasukan);
  document.getElementById('totalPengeluaran').textContent = formatRupiah(pengeluaran);
  document.getElementById('saldoBulanan').textContent = formatRupiah(saldoBersih);
  document.getElementById('labaKotorBulanan').textContent = formatRupiah(labaKotor);
  document.getElementById('labaBersihBulanan').textContent = formatRupiah(labaBersih);
}

function printKeuanganTable() {
  const tableHTML = document.getElementById('keuanganTable').outerHTML;
  const filterBulan = document.getElementById('filterBulan').options[document.getElementById('filterBulan').selectedIndex].text;
  const filterTahun = document.getElementById('filterTahun').value;
  const totalPemasukan = document.getElementById('totalPemasukan').textContent;
  const totalPengeluaran = document.getElementById('totalPengeluaran').textContent;
  const saldoBulanan = document.getElementById('saldoBulanan').textContent;
  const labaKotorBulanan = document.getElementById('labaKotorBulanan').textContent;

  const printContent = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <title>Cetak Rekap Keuangan UD.BM</title>
      <style>
        body { font-family: Arial, sans-serif; }
        h2 { text-align: center; margin-bottom: 5px; }
        p { text-align: center; margin-top: 0; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #000; padding: 8px; text-align: left; font-size: 12px; }
        th { background-color: #f2f2f2; }
        .summary { margin-top: 20px; text-align: right; }
        .summary div { font-weight: bold; margin-bottom: 5px; }
        .barang-list { margin: 0; padding-left: 0; list-style-type: none; }
        @media print {
          .data-table th:nth-child(9), .data-table td:nth-child(9) { display: none; }
        }
      </style>
    </head>
    <body>
      <h2>Rekap Keuangan Bulanan UD.BM</h2>
      <p>Periode: ${filterBulan} ${filterTahun}</p>
      ${tableHTML}
      <div class="summary">
        <div>Total Pemasukan: ${totalPemasukan}</div>
        <div>Total Pengeluaran: ${totalPengeluaran}</div>
        <div>Saldo Bersih: ${saldoBulanan}</div>
        <div>Est. Laba Kotor: ${labaKotorBulanan}</div>
      </div>
      <script>
        const table = document.getElementById("keuanganTable");
        if (table) {
          table.querySelectorAll("th:nth-child(9)").forEach(th => th.remove());
          table.querySelectorAll("tbody tr").forEach(row => {
            if(row.cells.length >= 9) {
              row.cells[8].remove();
            }
          });
        }
        window.print();
      </script>
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Popup diblokir! Silakan izinkan popup untuk mencetak.');
    return;
  }
  printWindow.document.write(printContent);
  printWindow.document.close();
}

// =========================================================================
// REAL-TIME & DIAGRAM
// =========================================================================
function updateRealtime() {
  const today = getTodayWIB();
  
  const todayTransactions = transaksiData.filter(t => 
    getLocalDateString(t.tanggal) === today && 
    t.jenis === 'Pemasukan' && 
    !t.tipeProses
  );
  
  const rtTransaksi = document.getElementById('rtTransaksi');
  if (rtTransaksi) rtTransaksi.textContent = todayTransactions.length;
  
  const todayIncome = todayTransactions.reduce((sum, t) => sum + (t.total || 0), 0);
  const rtPemasukan = document.getElementById('rtPemasukan');
  if (rtPemasukan) rtPemasukan.textContent = formatRupiah(todayIncome);
  
  const totalItems = todayTransactions.reduce((sum, t) => {
    if (t.items && Array.isArray(t.items)) {
      return sum + t.items.reduce((itemSum, item) => itemSum + (item.qty || 0), 0);
    }
    return sum + (t.banyaknya || 0);
  }, 0);
  
  const rtBarangTerjual = document.getElementById('rtBarangTerjual');
  if (rtBarangTerjual) rtBarangTerjual.textContent = totalItems + ' Item';
  
  const container = document.getElementById('realtimeList');
  if (!container) return;
  
  const recent = todayTransactions.slice(-10).reverse();
  
  if (recent.length === 0) {
    container.innerHTML = '<p class="empty-message">Belum ada transaksi hari ini</p>';
    return;
  }
  
  container.innerHTML = recent.map(t => {
    let itemDetails = t.barang;
    if (t.items && Array.isArray(t.items) && t.items.length > 0) {
      itemDetails = t.items.map(item => 
        `${item.nama} (${item.qty} ${item.isKotak ? 'Kotak' : 'Satuan'})`
      ).join(', ');
      if (itemDetails.length > 50) {
        itemDetails = itemDetails.substring(0, 50) + '...';
      }
    }
    
    return `
      <div class="realtime-item">
        <div class="realtime-item-header">
          <strong>${t.nama || 'Pelanggan'}</strong>
          <span class="realtime-item-amount">${formatRupiah(t.total)}</span>
        </div>
        <div class="realtime-item-details">
          ${formatDateTime(t.waktu).slice(-8)} - ${itemDetails}
        </div>
      </div>
    `;
  }).join('');
}

let salesChart = null;

function initDiagram() {
  const filterButtons = document.querySelectorAll('#realtime-diagram .btn-filter');
  
  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      updateDiagram(btn.dataset.period);
    });
  });
}

function updateDiagram(period) {
  const ctx = document.getElementById('salesChart');
  if (!ctx) {
    console.error('[Diagram] Canvas element tidak ditemukan');
    return;
  }
  
  const ctxContext = ctx.getContext('2d');
  let labels = [];
  let data = [];
  let periodName = '';
  let allFilteredTransactions = [];

  const today = new Date();
  
  const targetTransactions = transaksiData.filter(t => 
    t.jenis === 'Pemasukan' && 
    !t.tipeProses
  );

  if (period === 'daily') {
    periodName = '7 Hari Terakhir';
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = getLocalDateString(date);
      const dayName = date.toLocaleDateString('id-ID', { weekday: 'short', timeZone: 'Asia/Jakarta' });
      labels.push(dayName + ' ' + formatDate(dateStr).slice(0, 5));
      
      const dayTransactions = targetTransactions.filter(t => 
        getLocalDateString(t.tanggal) === dateStr
      );
      const dayTotal = dayTransactions.reduce((sum, t) => sum + (t.total || 0), 0);
      data.push(dayTotal);
      allFilteredTransactions.push(...dayTransactions);
    }
    
  } else if (period === 'weekly') {
    periodName = '4 Minggu Terakhir';
    
    for (let i = 3; i >= 0; i--) {
      const endDate = new Date();
      const dayOfWeek = today.getDay() === 0 ? 7 : today.getDay();
      endDate.setDate(today.getDate() - dayOfWeek + 7 - (i * 7));
      const startDate = new Date(endDate);
      startDate.setDate(endDate.getDate() - 6);

      labels.push(startDate.getDate() + '/' + (startDate.getMonth()+1) + ' - ' + endDate.getDate() + '/' + (endDate.getMonth()+1));
      
      const startStr = getLocalDateString(startDate);
      const endStr = getLocalDateString(endDate);
      
      const weekTransactions = targetTransactions.filter(t => {
        const tDateStr = getLocalDateString(t.tanggal);
        return tDateStr >= startStr && tDateStr <= endStr;
      });
      const weekTotal = weekTransactions.reduce((sum, t) => sum + (t.total || 0), 0);
      data.push(weekTotal);
      allFilteredTransactions.push(...weekTransactions);
    }
    
  } else if (period === 'monthly') {
    periodName = '6 Bulan Terakhir';
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const monthStr = date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
      labels.push(monthStr);
      
      const monthTransactions = targetTransactions.filter(t => {
        const tDate = parseToWIBDate(t.tanggal);
        return tDate.getMonth() === date.getMonth() && 
               tDate.getFullYear() === date.getFullYear();
      });
      const monthTotal = monthTransactions.reduce((sum, t) => sum + (t.total || 0), 0);
      data.push(monthTotal);
      allFilteredTransactions.push(...monthTransactions);
    }
  }
  
  const totalGrossProfit = allFilteredTransactions.reduce((sum, t) => {
    return sum + calculateGrossProfit(t);
  }, 0);

  if (salesChart) {
    try {
      salesChart.destroy();
    } catch (error) {
      console.warn('[Diagram] Error saat destroy chart:', error);
    }
    salesChart = null;
  }
  
  try {
    salesChart = new Chart(ctxContext, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Penjualan',
          data: data,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.1)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function(context) {
                return 'Penjualan: ' + formatRupiah(context.parsed.y);
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (value) => {
                if (value >= 1000000) {
                  return 'Rp ' + (value / 1000000).toFixed(1) + 'jt';
                } else if (value >= 1000) {
                  return 'Rp ' + (value / 1000).toFixed(0) + 'rb';
                }
                return 'Rp ' + value;
              }
            }
          }
        }
      }
    });
  } catch (error) {
    console.error('[Diagram] Error saat membuat chart:', error);
    const chartContainer = ctx.parentElement;
    if (chartContainer) {
      chartContainer.innerHTML = '<p class="empty-message">Gagal memuat diagram. Silakan refresh halaman.</p>';
    }
    return;
  }
  
  const periodNameEl = document.getElementById('periodName');
  if (periodNameEl) periodNameEl.textContent = periodName;
  
  const total = data.reduce((sum, val) => sum + val, 0);
  const average = data.length > 0 ? total / data.length : 0;
  const transactionCount = allFilteredTransactions.length;
  
  const periodTotal = document.getElementById('periodTotal');
  const periodAverage = document.getElementById('periodAverage');
  const periodTransactions = document.getElementById('periodTransactions');
  const periodGrossProfit = document.getElementById('periodGrossProfit');
  
  if (periodTotal) periodTotal.textContent = formatRupiah(total);
  if (periodAverage) periodAverage.textContent = formatRupiah(average);
  if (periodTransactions) periodTransactions.textContent = transactionCount;
  if (periodGrossProfit) periodGrossProfit.textContent = formatRupiah(totalGrossProfit);
}

// =========================================================================
// PENGELUARAN
// =========================================================================
function initPengeluaranTabs() {
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      
      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      const targetContent = document.getElementById(targetTab);
      if (targetContent) targetContent.classList.add('active');
    });
  });

  initPengeluaranModals();
}

function initPengeluaranModals() {
  const modalBangunan = document.getElementById('modalBangunan');
  const btnTambahBangunan = document.getElementById('btnTambahBangunan');
  const btnCancelBangunan = document.getElementById('btnCancelBangunan');
  const formBangunan = document.getElementById('formBangunan');
  
  if (btnTambahBangunan) {
    btnTambahBangunan.addEventListener('click', () => {
      if (modalBangunan) modalBangunan.classList.add('show');
    });
  }
  
  if (btnCancelBangunan) {
    btnCancelBangunan.addEventListener('click', () => { 
      if (modalBangunan) modalBangunan.classList.remove('show');
      if (formBangunan) formBangunan.reset();
    });
  }
  
  if (formBangunan) {
    formBangunan.addEventListener('submit', handleBangunanSubmit);
  }
  
  const modalTakTerduga = document.getElementById('modalTakTerduga');
  const btnTambahTakTerduga = document.getElementById('btnTambahTakTerduga');
  const btnCancelTakTerduga = document.getElementById('btnCancelTakTerduga');
  const formTakTerduga = document.getElementById('formTakTerduga');
  
  if (btnTambahTakTerduga) {
    btnTambahTakTerduga.addEventListener('click', () => {
      if (modalTakTerduga) modalTakTerduga.classList.add('show');
    });
  }
  
  if (btnCancelTakTerduga) {
    btnCancelTakTerduga.addEventListener('click', () => { 
      if (modalTakTerduga) modalTakTerduga.classList.remove('show');
      if (formTakTerduga) formTakTerduga.reset();
    });
  }
  
  if (formTakTerduga) {
    formTakTerduga.addEventListener('submit', handleTakTerdugaSubmit);
  }
  
  document.querySelectorAll('.close').forEach(btn => {
    btn.addEventListener('click', function() { 
      const modal = this.closest('.modal');
      if (modal) modal.classList.remove('show');
    });
  });
  
  window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) { 
      e.target.classList.remove('show'); 
    }
  });
}

async function handleBangunanSubmit(e) {
  e.preventDefault();
  
  if (!isOnline()) {
    alert('❌ Tidak ada koneksi internet. Simpan data memerlukan koneksi online.');
    return;
  }
  
  const keterangan = document.getElementById('keteranganBangunan').value;
  const jumlah = parseFloat(document.getElementById('jumlahBangunan').value) || 0;

  if (jumlah <= 0) {
    alert("Jumlah simpanan harus lebih dari nol.");
    return;
  }
  
  const waktu = getNowWIB();
  
  const newBangunan = {
    tanggal: getTodayWIB(),
    keterangan: keterangan,
    jumlah: jumlah
  };
  
  // BUAT ENTRY TRANSAKSI untuk Simpan Bangunan
  const transaksiEntry = {
    id: Date.now(),
    tanggal: getTodayWIB(),
    waktu: waktu,
    jenis: 'Pengeluaran',
    nama: 'Simpan Uang Bangunan',
    alamat: '-',
    banyaknya: 1,
    barang: keterangan,
    total: jumlah,
    status: 'Keluar',
    catatan: 'Simpanan untuk pembangunan',
    items: [],
    tipeProses: 'simpan-bangunan', // Identifier khusus
    netDifference: 0
  };
  
  try {
    showLoading(true);
    
    // Simpan ke sheet Bangunan
    await saveBangunanData([newBangunan]);
    
    // Simpan ke sheet Transaksi
    await saveTransaksiData([transaksiEntry], []);
    
    // Update local data
    bangunanData.push(newBangunan);
    transaksiData.push(transaksiEntry);
    
    renderBangunanTable();
    
    const modalBangunan = document.getElementById('modalBangunan');
    const formBangunan = document.getElementById('formBangunan');
    
    if (modalBangunan) modalBangunan.classList.remove('show');
    if (formBangunan) formBangunan.reset();
    
    alert('Simpanan berhasil ditambahkan!');
    updateDashboard();
    
  } catch (error) {
    console.error('[BangunanSubmit] Error:', error);
    alert('❌ Gagal menyimpan data. Silakan cek koneksi dan coba lagi.');
  } finally {
    showLoading(false);
  }
}

async function handleTakTerdugaSubmit(e) {
  e.preventDefault();
  
  if (!isOnline()) {
    alert('❌ Tidak ada koneksi internet. Simpan data memerlukan koneksi online.');
    return;
  }
  
  const biaya = parseFloat(document.getElementById('biayaTakTerduga').value) || 0;
  const waktu = getNowWIB();

  if (biaya <= 0) {
    alert("Biaya harus lebih dari nol.");
    return;
  }

  const newTakTerduga = {
    waktu: waktu,
    jenis: document.getElementById('jenisTakTerduga').value,
    biaya: biaya,
    keterangan: document.getElementById('keteranganTakTerduga').value
  };
  
  const transaksiEntry = {
    id: Date.now(),
    tanggal: getTodayWIB(),
    waktu: waktu,
    jenis: 'Pengeluaran',
    nama: 'Biaya Tak Terduga',
    alamat: '-',
    banyaknya: 1,
    barang: newTakTerduga.jenis,
    total: biaya,
    status: 'Keluar',
    catatan: newTakTerduga.keterangan || '-',
    items: [],
    tipeProses: 'biaya',
    netDifference: 0
  };
  
  try {
    showLoading(true);
    
    await saveTakTerdugaData([newTakTerduga]);
    await saveTransaksiData([transaksiEntry], []);
    
    takTerdugaData.push(newTakTerduga);
    transaksiData.push(transaksiEntry);

    renderTakTerdugaTable();
    
    const modalTakTerduga = document.getElementById('modalTakTerduga');
    const formTakTerduga = document.getElementById('formTakTerduga');
    
    if (modalTakTerduga) modalTakTerduga.classList.remove('show');
    if (formTakTerduga) formTakTerduga.reset();
    
    alert('Biaya berhasil ditambahkan!');
    updateDashboard();
    
  } catch (error) {
    console.error('[TakTerdugaSubmit] Error:', error);
    alert('❌ Gagal menyimpan data. Silakan cek koneksi dan coba lagi.');
  } finally {
    showLoading(false);
  }
}

function renderBangunanTable() {
  const tbody = document.getElementById('bangunanTableBody');
  if (!tbody) return;
  
  const sortedData = [...bangunanData].sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
  let runningTotal = 0;
  
  if (sortedData.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-message">Belum ada data simpanan</td></tr>';
    const totalBangunan = document.getElementById('totalBangunan');
    if (totalBangunan) totalBangunan.textContent = 'Rp 0';
    return;
  }
  
  tbody.innerHTML = sortedData.map((item, index) => {
    runningTotal += item.jumlah;
    return `
      <tr>
        <td>${formatDate(item.tanggal)}</td>
        <td>${item.keterangan}</td>
        <td>${formatRupiah(item.jumlah)}</td>
        <td>${formatRupiah(runningTotal)}</td>
        <td>
          <button class="btn-delete" onclick="deleteBangunan(${index})">
            <i class="fas fa-trash"></i> Hapus
          </button>
        </td>
      </tr>
    `;
  }).join('');
  
  const totalBangunan = document.getElementById('totalBangunan');
  if (totalBangunan) totalBangunan.textContent = formatRupiah(runningTotal);
}

function renderTakTerdugaTable() {
  const tbody = document.getElementById('takTerdugaTableBody');
  if (!tbody) return;
  
  const sortedData = [...takTerdugaData].sort((a, b) => new Date(b.waktu) - new Date(a.waktu));
  
  if (sortedData.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-message">Belum ada data biaya</td></tr>';
    const totalTakTerduga = document.getElementById('totalTakTerduga');
    if (totalTakTerduga) totalTakTerduga.textContent = 'Rp 0';
    return;
  }

  tbody.innerHTML = sortedData.map((item, index) => {
    return `
      <tr>
        <td>${formatDateTime(item.waktu)}</td>
        <td>${item.jenis}</td>
        <td>${formatRupiah(item.biaya)}</td>
        <td>${item.keterangan || '-'}</td>
        <td>
          <button class="btn-delete" onclick="deleteTakTerduga(${index})">
            <i class="fas fa-trash"></i> Hapus
          </button>
        </td>
      </tr>
    `;
  }).join('');
  
  const total = takTerdugaData.reduce((sum, item) => sum + item.biaya, 0);
  const totalTakTerduga = document.getElementById('totalTakTerduga');
  if (totalTakTerduga) totalTakTerduga.textContent = formatRupiah(total);
}

window.deleteBangunan = async function(index) {
  if (!isOnline()) {
    alert('❌ Tidak ada koneksi internet. Hapus data memerlukan koneksi online.');
    return;
  }
  
  if (confirm('Yakin ingin menghapus data simpanan ini?')) {
    const sortedData = [...bangunanData].sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
    const deletedItem = sortedData[index];
    const originalIndex = bangunanData.findIndex(b => 
      b.tanggal === deletedItem.tanggal && 
      b.keterangan === deletedItem.keterangan && 
      b.jumlah === deletedItem.jumlah
    );
    
    try {
      showLoading(true);
      
      // Hapus dari sheet Bangunan
      await deleteBangunanByData(deletedItem.tanggal, deletedItem.keterangan, deletedItem.jumlah);
      
      // Hapus dari local bangunanData
      bangunanData.splice(originalIndex, 1);
      
      // HAPUS TRANSAKSI TERKAIT dari transaksiData
      const transIndex = transaksiData.findIndex(t => 
        t.jenis === 'Pengeluaran' && 
        t.tipeProses === 'simpan-bangunan' && 
        t.total === deletedItem.jumlah &&
        t.barang === deletedItem.keterangan &&
        getLocalDateString(t.tanggal) === getLocalDateString(deletedItem.tanggal)
      );

      if (transIndex !== -1) {
        transaksiData.splice(transIndex, 1);
        console.log('[DeleteBangunan] Transaksi terkait juga dihapus');
      }
      
      renderBangunanTable();
      alert('Data berhasil dihapus!');
      updateDashboard();
      
    } catch (error) {
      console.error('[DeleteBangunan] Error:', error);
      alert('❌ Gagal menghapus data. Silakan coba lagi.');
    } finally {
      showLoading(false);
    }
  }
};

window.deleteTakTerduga = async function(index) {
  if (!isOnline()) {
    alert('❌ Tidak ada koneksi internet. Hapus data memerlukan koneksi online.');
    return;
  }
  
  if (confirm('Yakin ingin menghapus biaya tak terduga ini?')) {
    const sortedData = [...takTerdugaData].sort((a, b) => new Date(b.waktu) - new Date(a.waktu));
    const deletedItem = sortedData[index];
    const originalIndex = takTerdugaData.findIndex(t => 
      t.waktu === deletedItem.waktu && 
      t.biaya === deletedItem.biaya
    );
    
    try {
      showLoading(true);
      
      await deleteTakTerdugaByData(deletedItem.waktu, deletedItem.biaya);
      
      takTerdugaData.splice(originalIndex, 1);
      
      const transIndex = transaksiData.findIndex(t => 
        t.jenis === 'Pengeluaran' && 
        t.tipeProses === 'biaya' && 
        t.total === deletedItem.biaya &&
        t.waktu === deletedItem.waktu
      );

      if (transIndex !== -1) {
        transaksiData.splice(transIndex, 1);
      }

      renderTakTerdugaTable();
      alert('Biaya berhasil dihapus!');
      updateDashboard();
      
    } catch (error) {
      console.error('[DeleteTakTerduga] Error:', error);
      alert('❌ Gagal menghapus data. Silakan coba lagi.');
    } finally {
      showLoading(false);
    }
  }
};

// =========================================================================
// DOM READY - INITIALIZATION
// =========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  console.log('[Owner] Memulai inisialisasi...');
  
  try {
    const loadStart = Date.now();
    
    await loadInitialData();
    
    const loadTime = Date.now() - loadStart;
    console.log('[Owner] Data berhasil dimuat dalam ' + loadTime + 'ms');
    console.log('[Owner] Barang: ' + barangData.length + ', Transaksi: ' + transaksiData.length + ', Bangunan: ' + bangunanData.length + ', TakTerduga: ' + takTerdugaData.length);
    
  } catch (error) {
    console.error('[Owner] Error loading initial data:', error);
  }
  
  initNavigation();
  initStokManagement();
  initKeuangan();
  initDiagram();
  initPengeluaranTabs();

  updateDateTime();
  setInterval(updateDateTime, 1000);

  const activeNavItem = document.querySelector('.nav-item.active');
  const initialPage = activeNavItem ? activeNavItem.dataset.page : 'dashboard';
  console.log('[Owner] Memuat halaman: ' + initialPage);
  
  setTimeout(() => {
    loadPageData(initialPage);
  }, 100);

  window.addEventListener('dataReloaded', async () => {
    console.log('[Owner] Data tersinkronisasi, memuat ulang...');
    const currentNavItem = document.querySelector('.nav-item.active');
    const currentPage = currentNavItem ? currentNavItem.dataset.page : null;
    if (currentPage) {
      await loadPageData(currentPage);
    }
  });

  console.log('[Owner] Inisialisasi selesai.');
});
