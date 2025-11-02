// karyawan.js - FULLY SYNCHRONIZED VERSION

// =========================================================================
// GLOBAL VARIABLES
// =========================================================================
let barangData = [];
let transaksiData = [];
let cartItems = [];
let manualGrandTotal = null;
let activeRefundTransaction = null;
let refundItems = [];
let addedExchangeItems = [];
let selectedStok = 'BM1';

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
  try {
    if (!isOnline()) {
      alert('❌ Tidak ada koneksi internet. Aplikasi memerlukan koneksi untuk bekerja.');
      return;
    }
    
    showLoading(true);
    
    const [barang, transaksi] = await Promise.all([
      loadBarangData(),
      loadTransaksiData()
    ]);
    
    barangData = barang;
    transaksiData = transaksi;
    
    console.log(`[LOAD] Loaded ${barangData.length} barang, ${transaksiData.length} transaksi`);
    
    // ✅ Log kelompok barang untuk debugging
    console.log('[LOAD] Sample barang:', barangData.slice(0, 3).map(b => ({
      id: b.id,
      nama: b.nama,
      kelompok: b.kelompok,
      banyakItem: b.banyakItem
    })));
    
  } catch (error) {
    console.error('[LOAD ERROR]', error);
    alert('❌ Gagal memuat data dari server. Silakan cek koneksi internet dan refresh halaman.');
  } finally {
    showLoading(false);
  }
}

// =========================================================================
// NAVIGATION
// =========================================================================
function initNavigation() {
  const navItems = document.querySelectorAll(".nav-item");
  const pages = document.querySelectorAll(".page");
  const sidebar = document.querySelector(".sidebar");

  navItems.forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const targetPage = item.dataset.page;

      navItems.forEach((nav) => nav.classList.remove("active"));
      pages.forEach((page) => page.classList.remove("active"));

      item.classList.add("active");
      document.getElementById(targetPage).classList.add("active");
      document.getElementById("pageTitle").textContent = item.querySelector("span").textContent;

      loadPageData(targetPage);
      if (sidebar) sidebar.classList.remove("show");
    });
  });

  const btnMenu = document.getElementById("btnMenu");
  if (btnMenu) {
    btnMenu.addEventListener("click", () => {
      if (sidebar) sidebar.classList.toggle("show");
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
  try {
    showLoading(true);
    
    if (isOnline()) {
      const [barang, transaksi] = await Promise.all([
        loadBarangData(),
        loadTransaksiData()
      ]);
      
      barangData = barang;
      transaksiData = transaksi;
      
      console.log(`[RELOAD PAGE] ${page}: ${barangData.length} barang, ${transaksiData.length} transaksi`);
    } else {
      alert('⚠️ Mode Offline. Data mungkin tidak terbaru.');
    }
    
  } catch (error) {
    console.error('[RELOAD ERROR]', error);
    alert('⚠️ Gagal memuat data terbaru.');
  } finally {
    showLoading(false);
  }

  switch (page) {
    case "transaksi":
      renderTodayTransactionsTable();
      renderCart();
      break;
    case "listbarang":
      renderListBarangTable(barangData);
      break;
    case "refund":
      resetRefundProcess();
      break;
  }
}

// =========================================================================
// STOK SELECTOR
// =========================================================================
function updateStokSelector() {
  const btnBM1 = document.getElementById('btnStokBM1');
  const btnBM2 = document.getElementById('btnStokBM2');
  
  if (btnBM1 && btnBM2) {
    if (selectedStok === 'BM1') {
      btnBM1.classList.add('active');
      btnBM2.classList.remove('active');
    } else {
      btnBM2.classList.add('active');
      btnBM1.classList.remove('active');
    }
  }
}

window.selectStokBM1 = function() {
  selectedStok = 'BM1';
  updateStokSelector();
  renderCart();
  console.log('[STOK] Selected BM1');
};

window.selectStokBM2 = function() {
  selectedStok = 'BM2';
  updateStokSelector();
  renderCart();
  console.log('[STOK] Selected BM2');
};

// =========================================================================
// SEARCH BARANG
// =========================================================================
function initSearch() {
  const searchInput = document.getElementById("searchBarang");
  const btnSearch = document.getElementById("btnSearch");

  if (!searchInput || !btnSearch) return;

  function performSearch() {
    const query = searchInput.value.toLowerCase().trim();
    if (!query) {
      document.getElementById("searchResults").innerHTML = "";
      return;
    }

    const results = barangData.filter(b => 
      b.id.toLowerCase().includes(query) || b.nama.toLowerCase().includes(query)
    );

    renderSearchResults(results);
  }

  btnSearch.addEventListener("click", performSearch);
  searchInput.addEventListener("keyup", (e) => {
    if (e.key === "Enter" || searchInput.value.length > 2) {
      performSearch();
    }
  });
}

function renderSearchResults(results) {
  const container = document.getElementById("searchResults");
  if (!container) return;

  if (results.length === 0) {
    container.innerHTML = '<p class="search-empty">Barang tidak ditemukan</p>';
    return;
  }

  container.innerHTML = results.map(item => {
    const stokPilihan = selectedStok === 'BM1' ? item.stokBM1 : item.stokBM2;
    const totalStok = item.stokBM1 + item.stokBM2;
    
    // ✅ Tampilkan kelompok barang
    const kelompokLabel = getKelompokLabel(item.kelompok || 'satuan');
    const satuanTurunan = getSatuanTurunanLabel(item.kelompok || 'satuan');
    
    return `
      <div class="search-item" onclick="addToCart('${item.id}')">
        <div class="search-item-header">
          <span class="search-item-id">ID: ${item.id}</span>
          <span class="kelompok-badge">${kelompokLabel}</span>
        </div>
        <div class="search-item-name">${item.nama}</div>
        <div class="search-item-prices">
          <div class="price-item">
            <span class="price-label">Harga ${kelompokLabel}:</span>
            <span class="price-value">${formatRupiah(item.hargaKotak)}</span>
          </div>
          <div class="price-item">
            <span class="price-label">Harga ${satuanTurunan}:</span>
            <span class="price-value">${formatRupiah(item.hargaSatuan)}</span>
          </div>
        </div>
        <div class="search-item-stock">
          Stok ${selectedStok}: ${stokPilihan} | Total: ${totalStok} ${stokPilihan < 20 ? '<span class="stock-low">(Menipis)</span>' : ""}
        </div>
      </div>
    `;
  }).join("");
}

// =========================================================================
// CART MANAGEMENT
// =========================================================================
window.addToCart = function(itemId) {
  const barang = barangData.find(b => b.id === itemId);
  if (!barang) return;

  const existingItem = cartItems.find(c => c.id === itemId);
  const maxStock = selectedStok === 'BM1' ? barang.stokBM1 : barang.stokBM2;

  if (maxStock <= (existingItem ? existingItem.qty : 0)) {
    alert(`Stok barang ${selectedStok} habis!`);
    return;
  }

  // ✅ Gunakan fungsi getBarangModalPrice yang benar
  const hargaModalUnit = getBarangModalPrice(barang, false);

  if (existingItem) {
    existingItem.qty++;
    console.log(`[CART] Increased qty for ${barang.nama} to ${existingItem.qty}`);
  } else {
    cartItems.push({
      id: barang.id,
      nama: barang.nama,
      harga: barang.hargaSatuan,
      qty: 1,
      hargaKotak: barang.hargaKotak,
      hargaSatuanBarangAsli: barang.hargaSatuan,
      isKotak: false,
      hargaModalUnit: hargaModalUnit,
      stokSource: selectedStok,
      // ✅ Tambahkan info kelompok
      kelompok: barang.kelompok || 'satuan',
      banyakItem: barang.banyakItem || 1,
    });
    console.log(`[CART] Added ${barang.nama} (kelompok: ${barang.kelompok}) with stokSource=${selectedStok}`);
  }

  renderCart();
};

function renderCart() {
  const container = document.getElementById("cartItems");
  if (!container) return;

  if (cartItems.length === 0) {
    container.innerHTML = '<p class="cart-empty">Keranjang kosong</p>';
    updateCartTotal();
    return;
  }

  container.innerHTML = cartItems.map((item, index) => {
    const barangAsli = barangData.find(b => b.id === item.id);
    const maxStock = barangAsli ? (item.stokSource === 'BM1' ? barangAsli.stokBM1 : barangAsli.stokBM2) : item.qty;
    const subtotal = item.harga * item.qty;

    const hargaKotak = barangAsli ? barangAsli.hargaKotak : item.harga;
    const hargaSatuan = barangAsli ? barangAsli.hargaSatuan : item.harga;
    const isManual = item.harga !== hargaKotak && item.harga !== hargaSatuan;

    const stokBadge = `<span class="stok-badge stok-${item.stokSource.toLowerCase()}">${item.stokSource}</span>`;
    
    // ✅ Tampilkan kelompok
    const kelompokLabel = getKelompokLabel(item.kelompok || 'satuan');
    const satuanLabel = getSatuanTurunanLabel(item.kelompok || 'satuan');

    return `
      <div class="cart-item">
        <div class="cart-item-header">
          <span class="cart-item-name">${item.nama} ${stokBadge} <small>(${kelompokLabel})</small></span>
          <button class="btn-remove" onclick="removeFromCart(${index})">
            <i class="fas fa-trash"></i>
          </button>
        </div>
        <div class="cart-item-controls">
          <div class="qty-control">
            <button class="btn-qty" onclick="decreaseQty(${index})">
              <i class="fas fa-minus"></i>
            </button>
            <input type="number" class="qty-input" value="${item.qty}" 
                   onchange="updateQty(${index}, this.value)" min="1" max="${maxStock}">
            <button class="btn-qty" onclick="increaseQty(${index})">
              <i class="fas fa-plus"></i>
            </button>
          </div>
          <div class="price-control-group">
            <select class="price-selector" onchange="changeItemPrice(${index}, this.value)">
              <option value="${hargaKotak}" ${item.isKotak && !isManual ? "selected" : ""}>${kelompokLabel}</option>
              <option value="${hargaSatuan}" ${!item.isKotak && !isManual ? "selected" : ""}>${satuanLabel}</option>
              <option value="manual" ${isManual ? "selected" : ""}>Manual</option>
            </select>
            <input type="number" class="price-manual-input" value="${item.harga}" 
                   onchange="updateManualPrice(${index}, this.value)" placeholder="Harga">
          </div>
        </div>
        <div class="cart-item-total cart-item-subtotal-row">
          <span>Subtotal:</span>
          <input type="number" class="subtotal-input" value="${subtotal}" 
                 onchange="updateSubtotal(${index}, this.value)">
        </div>
      </div>
    `;
  }).join("");

  updateCartTotal();
}

window.updateSubtotal = function(index, value) {
  const newSubtotal = parseFloat(value);
  if (!isNaN(newSubtotal) && newSubtotal >= 0) {
    const item = cartItems[index];
    if (item.qty > 0) {
      item.harga = newSubtotal / item.qty;
      item.isKotak = false;
      const barangAsli = barangData.find(b => b.id === item.id);
      item.hargaModalUnit = barangAsli ? getBarangModalPrice(barangAsli, false) : 0;
      renderCart();
    }
  } else {
    alert("Subtotal tidak valid!");
    renderCart();
  }
};

window.changeItemPrice = function(index, priceValue) {
  const barangAsli = barangData.find(b => b.id === cartItems[index].id);
  if (!barangAsli) return;

  const isManual = priceValue === "manual";
  let newPrice = isManual ? cartItems[index].harga : parseFloat(priceValue);

  const isKotakNew = newPrice === barangAsli.hargaKotak;
  const hargaModalUnitNew = getBarangModalPrice(barangAsli, isKotakNew);

  cartItems[index].harga = newPrice;
  cartItems[index].isKotak = isKotakNew;
  cartItems[index].hargaModalUnit = hargaModalUnitNew;

  renderCart();
};

window.updateManualPrice = function(index, value) {
  const barangAsli = barangData.find(b => b.id === cartItems[index].id);
  const newPrice = parseFloat(value);

  if (!isNaN(newPrice) && newPrice >= 0) {
    cartItems[index].harga = newPrice;
    cartItems[index].isKotak = false;
    cartItems[index].hargaModalUnit = barangAsli ? getBarangModalPrice(barangAsli, false) : 0;
  } else {
    alert("Harga tidak valid!");
  }
  renderCart();
};

window.increaseQty = function(index) {
  const barangAsli = barangData.find(b => b.id === cartItems[index].id);
  const maxStock = barangAsli ? (cartItems[index].stokSource === 'BM1' ? barangAsli.stokBM1 : barangAsli.stokBM2) : cartItems[index].qty + 1;

  if (cartItems[index].qty < maxStock) {
    cartItems[index].qty++;
    renderCart();
  } else {
    alert(`Jumlah melebihi stok ${cartItems[index].stokSource} yang tersedia!`);
  }
};

window.decreaseQty = function(index) {
  if (cartItems[index].qty > 1) {
    cartItems[index].qty--;
    renderCart();
  }
};

window.updateQty = function(index, value) {
  const qty = parseInt(value);
  const barangAsli = barangData.find(b => b.id === cartItems[index].id);
  const maxStock = barangAsli ? (cartItems[index].stokSource === 'BM1' ? barangAsli.stokBM1 : barangAsli.stokBM2) : cartItems[index].qty;

  if (qty > 0 && qty <= maxStock) {
    cartItems[index].qty = qty;
    renderCart();
  } else if (qty > maxStock) {
    alert(`Jumlah melebihi stok ${cartItems[index].stokSource} yang tersedia!`);
    cartItems[index].qty = maxStock;
    renderCart();
  } else {
    alert("Kuantitas minimal 1!");
    cartItems[index].qty = 1;
    renderCart();
  }
};

window.removeFromCart = function(index) {
  cartItems.splice(index, 1);
  manualGrandTotal = null;
  renderCart();
};

function updateCartTotal() {
  const calculatedTotal = cartItems.reduce((sum, item) => sum + item.harga * item.qty, 0);
  const finalTotal = manualGrandTotal !== null ? manualGrandTotal : calculatedTotal;

  const cartTotalEl = document.getElementById("cartTotal");
  if (cartTotalEl) {
    cartTotalEl.innerHTML = `
      <input type="number" id="grandTotalInput" class="grand-total-input" value="${finalTotal}" 
             onchange="updateGrandTotal(this.value)">
    `;
  }

  const paymentInput = document.getElementById("paymentAmount");
  const payment = parseFloat(paymentInput?.value) || 0;
  const change = payment - finalTotal;
  const changeEl = document.getElementById("changeAmount");
  if (changeEl) {
    changeEl.textContent = formatRupiah(change >= 0 ? change : 0);
  }
}

window.updateGrandTotal = function(value) {
  const newTotal = parseFloat(value);
  if (!isNaN(newTotal) && newTotal >= 0) {
    manualGrandTotal = newTotal;
    updateCartTotal();
  } else {
    alert("Grand Total tidak valid!");
    manualGrandTotal = null;
    updateCartTotal();
  }
};

// =========================================================================
// CHECKOUT
// =========================================================================
async function initCheckout() {
  const btnCheckout = document.getElementById("btnCheckout");
  if (!btnCheckout) return;

  btnCheckout.addEventListener("click", async () => {
    if (cartItems.length === 0) {
      alert("Keranjang masih kosong!");
      return;
    }

    if (!isOnline()) {
      alert("❌ Tidak ada koneksi internet. Checkout memerlukan koneksi online.");
      return;
    }

    const calculatedTotal = cartItems.reduce((sum, item) => sum + item.harga * item.qty, 0);
    const finalTotal = manualGrandTotal !== null ? manualGrandTotal : calculatedTotal;
    const payment = parseFloat(document.getElementById("paymentAmount")?.value) || 0;

    if (payment < finalTotal) {
      alert("Jumlah pembayaran kurang!");
      return;
    }

    // ✅ Buat deskripsi barang dengan kelompok
    const barangListForKeuangan = cartItems
      .map(item => {
        const kelompokLabel = getKelompokLabel(item.kelompok || 'satuan');
        const satuanLabel = getSatuanTurunanLabel(item.kelompok || 'satuan');
        const unitLabel = item.isKotak ? kelompokLabel : satuanLabel;
        return `${item.nama} (${item.qty} ${unitLabel}) [${item.stokSource || 'BM1'}]`;
      })
      .join(", ");

    const transaction = {
      id: Date.now(),
      tanggal: getTodayWIB(),
      waktu: getNowWIB(),
      jenis: "Pemasukan",
      nama: document.getElementById("customerName")?.value || "Customer",
      alamat: document.getElementById("customerAddress")?.value || "-",
      banyaknya: cartItems.reduce((sum, item) => sum + item.qty, 0),
      barang: barangListForKeuangan,
      total: finalTotal,
      status: "Lunas",
      catatan: document.getElementById("transactionNote")?.value || "-",
      tipeProses: "",
      tipeAwal: "",
      netDifference: 0,
      items: cartItems.map(item => ({
        id: item.id,
        nama: item.nama,
        harga: item.harga,
        qty: item.qty,
        isKotak: item.isKotak,
        hargaModalUnit: item.hargaModalUnit,
        qtyOriginal: item.qty,
        isRefunded: false,
        stokSource: item.stokSource || 'BM1',
        kelompok: item.kelompok || 'satuan',
        banyakItem: item.banyakItem || 1,
      })),
    };

    console.log('[CHECKOUT] Transaction:', transaction);

    const detailTransactionData = cartItems.map(item => ({
      idTrans: transaction.id,
      tanggal: transaction.tanggal,
      id: item.id,
      nama: item.nama,
      harga: item.harga,
      qty: item.qty,
      isKotak: item.isKotak,
      hargaModalUnit: item.hargaModalUnit,
      qtyOriginal: item.qty,
      isRefunded: false,
      stokSource: item.stokSource || 'BM1',
    }));

    // ✅ Update stok dengan perhitungan kelompok yang benar
    updateStockAfterSale(cartItems);

    try {
      showLoading(true);
      
      await saveTransaksiData(transaction, detailTransactionData);
      await saveBarangData(barangData);
      
      alert(
        `✅ Transaksi berhasil!\nTotal: ${formatRupiah(finalTotal)}\nBayar: ${formatRupiah(payment)}\nKembalian: ${formatRupiah(payment - finalTotal)}`
      );
      
      cartItems = [];
      manualGrandTotal = null;
      
      const customerName = document.getElementById("customerName");
      const customerAddress = document.getElementById("customerAddress");
      const transactionNote = document.getElementById("transactionNote");
      const paymentAmount = document.getElementById("paymentAmount");
      const changeAmount = document.getElementById("changeAmount");
      
      if (customerName) customerName.value = "";
      if (customerAddress) customerAddress.value = "";
      if (transactionNote) transactionNote.value = "";
      if (paymentAmount) paymentAmount.value = "";
      if (changeAmount) changeAmount.textContent = "Rp 0";

      renderCart();
      await loadPageData('transaksi');
      
    } catch (error) {
      console.error('[CHECKOUT ERROR]', error);
      alert("❌ Gagal menyimpan transaksi. Silakan cek koneksi dan coba lagi.");
    } finally {
      showLoading(false);
    }
  });
  
  const paymentAmount = document.getElementById("paymentAmount");
  if (paymentAmount) {
    paymentAmount.addEventListener("input", updateCartTotal);
  }
}

// =========================================================================
// STOCK MANAGEMENT - ✅ FIXED UNTUK KELOMPOK BARANG
// =========================================================================
function updateStockAfterSale(items) {
  console.log('[STOCK] Updating stock after sale...');
  items.forEach(cartItem => {
    const barang = barangData.find(b => b.id === cartItem.id);
    if (!barang) {
      console.warn(`[STOCK] Barang ${cartItem.id} tidak ditemukan!`);
      return;
    }

    // ✅ PERBAIKAN KRITIS: Gunakan banyakItem dari barang
    const kelompok = barang.kelompok || 'satuan';
    const banyakItem = barang.banyakItem || 1;
    
    let qtyNeeded = cartItem.qty;
    
    // Jika membeli dalam kelompok (kotak/kodi/dll), konversi ke satuan
    if (cartItem.isKotak && kelompok !== 'satuan') {
      qtyNeeded = cartItem.qty * banyakItem;
    }

    const stokSource = cartItem.stokSource || 'BM1';
    const oldBM1 = barang.stokBM1;
    const oldBM2 = barang.stokBM2;

    // Kurangi stok sesuai sumber
    if (stokSource === 'BM1') {
      barang.stokBM1 -= qtyNeeded;
      if (barang.stokBM1 < 0) barang.stokBM1 = 0;
    } else {
      barang.stokBM2 -= qtyNeeded;
      if (barang.stokBM2 < 0) barang.stokBM2 = 0;
    }

    console.log(`[STOCK] ${barang.nama} (${kelompok}, ${banyakItem} item): ${stokSource} ${oldBM1 || oldBM2} -> BM1=${barang.stokBM1}, BM2=${barang.stokBM2} (qty=${qtyNeeded})`);
  });
}

function updateStockAfterRefund(items) {
  console.log('[STOCK] Returning stock after refund...');
  items.forEach(rItem => {
    const barang = barangData.find(b => b.id === rItem.id);
    if (!barang) {
      console.warn(`[STOCK] Barang ${rItem.id} tidak ditemukan!`);
      return;
    }
    
    // ✅ PERBAIKAN KRITIS: Gunakan banyakItem dari barang
    const kelompok = barang.kelompok || 'satuan';
    const banyakItem = barang.banyakItem || 1;
    
    let qtyToReturn = rItem.qty;
    
    // Jika di-refund dalam kelompok, konversi ke satuan
    if (rItem.isKotak && kelompok !== 'satuan') {
      qtyToReturn = rItem.qty * banyakItem;
    }
    
    const stokSource = rItem.stokSource || 'BM1';
    const oldBM1 = barang.stokBM1;
    const oldBM2 = barang.stokBM2;
    
    // Kembalikan stok ke sumber asalnya
    if (stokSource === 'BM1') {
      barang.stokBM1 += qtyToReturn;
    } else {
      barang.stokBM2 += qtyToReturn;
    }

    console.log(`[STOCK] ${barang.nama} (${kelompok}, ${banyakItem} item): ${stokSource} ${oldBM1 || oldBM2} -> BM1=${barang.stokBM1}, BM2=${barang.stokBM2} (qty=${qtyToReturn})`);
  });
}

// =========================================================================
// TODAY TRANSACTIONS TABLE
// =========================================================================
function renderTodayTransactionsTable() {
  const tbody = document.getElementById("todayTransactionsTableBody");
  
  if (!tbody) return;
  
  const today = getTodayWIB();

  const filtered = transaksiData
    .filter(t => {
      if (!t.tanggal) return false;
      
      try {
        const transDateLocal = getLocalDateString(t.tanggal);
        return transDateLocal === today;
      } catch (error) {
        return false;
      }
    })
    .sort((a, b) => new Date(b.waktu) - new Date(a.waktu));

  console.log(`[TODAY TRANS] Showing ${filtered.length} transactions for ${today}`);

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="table-empty">Belum ada transaksi hari ini.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(t => {
    // Render transaksi refund/exchange
    if (t.tipeProses === "refund" || t.tipeProses === "exchange") {
      const refundItemsText = t.items
        .filter(item => item.isRefunded)
        .map(item => '<span class="refund-item-text">- ' + item.nama + ' (' + item.qty + ' ' + (item.isKotak ? "Kotak" : "Satuan") + ') [' + (item.stokSource || 'BM1') + ']</span>')
        .join("<br>");

      const exchangeItemsText = t.items
        .filter(item => !item.isRefunded)
        .map(item => '<span class="exchange-item-text">+ ' + item.nama + ' (' + item.qty + ' ' + (item.isKotak ? "Kotak" : "Satuan") + ') [' + (item.stokSource || 'BM1') + ']</span>')
        .join("<br>");

      const totalKeluarMasuk = t.total;

      let totalText = "";
      let colorClass = "";
      if (t.tipeProses === "refund") {
        totalText = 'Uang Kembali: ' + formatRupiah(totalKeluarMasuk);
        colorClass = "total-danger";
      } else {
        if (t.jenis === "Pemasukan") {
          totalText = 'Uang Tambah: ' + formatRupiah(totalKeluarMasuk);
          colorClass = "total-success";
        } else if (t.jenis === "Pengeluaran") {
          totalText = 'Uang Kembali: ' + formatRupiah(totalKeluarMasuk);
          colorClass = "total-danger";
        } else {
          totalText = 'Tukar Setara: ' + formatRupiah(0);
          colorClass = "total-neutral";
        }
      }

      const fullBarangList = refundItemsText + (refundItemsText && exchangeItemsText ? "<br>" : "") + exchangeItemsText;

      return '<tr class="refund-exchange-row">' +
        '<td>' + formatDateTime(t.waktu).slice(-8) + '</td>' +
        '<td>' + t.nama + '</td>' +
        '<td class="barang-list-cell">' +
          '<strong>Barang Diproses (' + t.tipeProses.toUpperCase() + '):</strong><br>' +
          (fullBarangList || "Tidak ada barang diproses") +
        '</td>' +
        '<td><span class="' + colorClass + '">' + totalText + '</span></td>' +
        '<td><span class="status-refund-exchange">' + t.tipeProses.toUpperCase() + '</span></td>' +
        '<td>' + t.catatan + ' (Trans. Awal ID: ' + t.tipeAwal + ')</td>' +
        '<td>-</td>' +
      '</tr>';
    }

    // Render transaksi pemasukan biasa
    if (t.jenis === "Pemasukan") {
      const barangList = t.items
        ? t.items.map(item => item.nama + ' (' + item.qty + ' ' + (item.isKotak ? "Kotak" : "Satuan") + ') [' + (item.stokSource || 'BM1') + ']').join("<br>")
        : t.barang;

      const statusClass = t.status === "Lunas" ? "status-lunas" : t.status === "Diubah" ? "status-diubah" : "status-default";

      return '<tr>' +
        '<td>' + formatDateTime(t.waktu).slice(-8) + '</td>' +
        '<td>' + t.nama + '</td>' +
        '<td class="barang-list-cell">' + barangList + '</td>' +
        '<td>' + formatRupiah(t.total) + '</td>' +
        '<td><span class="' + statusClass + '">' + t.status + '</span></td>' +
        '<td>' + t.catatan + '</td>' +
        '<td>' +
          '<button class="btn-print" onclick="printInvoice(' + t.id + ')">' +
            '<i class="fas fa-print"></i>' +
          '</button>' +
        '</td>' +
      '</tr>';
    }

    return "";
  }).join("");
}

// =========================================================================
// PRINT INVOICE
// =========================================================================
window.printInvoice = async function(transactionIdOrName) {
  const searchId = transactionIdOrName.toString();
  
  let transaction = transaksiData.find(t => t.id.toString() === searchId);
  
  if (!transaction && typeof transactionIdOrName === 'string' && isNaN(transactionIdOrName)) {
    const searchName = transactionIdOrName.toLowerCase();
    const matches = transaksiData.filter(t => 
      t.jenis === "Pemasukan" && 
      t.nama.toLowerCase().includes(searchName)
    );
    
    if (matches.length === 0) {
      alert('Transaksi tidak ditemukan!');
      return;
    } else if (matches.length === 1) {
      transaction = matches[0];
    } else {
      const options = matches.map((t, idx) => 
        `${idx + 1}. ${t.nama} - ${formatDate(t.tanggal)} - ${formatRupiah(t.total)}`
      ).join('\n');
      
      const choice = prompt(
        `Ditemukan ${matches.length} transaksi dengan nama tersebut.\nPilih nomor transaksi yang ingin dicetak:\n\n${options}\n\nMasukkan nomor (1-${matches.length}):`
      );
      
      const choiceNum = parseInt(choice);
      if (choiceNum >= 1 && choiceNum <= matches.length) {
        transaction = matches[choiceNum - 1];
      } else {
        alert('Pilihan tidak valid!');
        return;
      }
    }
  }
    
  if (!transaction) {
    alert('Transaksi tidak ditemukan!');
    return;
  }
  
  if (transaction.jenis !== "Pemasukan") {
    alert('Hanya transaksi pemasukan yang bisa dicetak!');
    return;
  }

  const noFaktur = Math.floor(10000 + Math.random() * 90000);
  const tglFaktur = formatDate(transaction.tanggal);

  let itemsHTML = "";
  let totalSub = 0;
  
  if (transaction.items && transaction.items.length > 0) {
    transaction.items.forEach((item, i) => {
      const jumlah = item.harga * item.qty;
      totalSub += jumlah;
      itemsHTML += `
        <tr>
          <td>${i + 1}</td>
          <td>${item.nama} (${item.isKotak ? "Kotak" : "Satuan"})</td>
          <td style="text-align: center;">${item.qty}</td>
          <td style="text-align: right;">${item.harga.toLocaleString("id-ID")}</td>
          <td style="text-align: right;">${jumlah.toLocaleString("id-ID")}</td>
        </tr>
      `;
    });
  }

  const grandTotal = transaction.total;
  const bayar = grandTotal;
  const kembalian = 0;

  const printWindow = window.open("", "_blank", "width=800,height=600");
  
  if (!printWindow) {
    alert('Popup diblokir! Silakan izinkan popup untuk mencetak.');
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Faktur Penjualan - ${transaction.nama}</title>
      <style>
        @media print {
          @page { margin: 0; }
          body { margin: 1cm; }
        }
        body {
          font-family: 'Courier New', monospace;
          font-size: 12px;
          line-height: 1.4;
          color: #000;
        }
        .header {
          margin-bottom: 20px;
        }
        .header-left {
          float: left;
          width: 50%;
        }
        .header-right {
          float: right;
          width: 45%;
          text-align: right;
        }
        .header-right h2 {
          margin: 0 0 10px 0;
          font-size: 24px;
        }
        .invoice-info {
          border: 1px solid #000;
          padding: 5px;
          margin: 5px 0;
        }
        .invoice-info table {
          width: 100%;
          border-collapse: collapse;
        }
        .invoice-info td {
          padding: 2px 5px;
        }
        .clear {
          clear: both;
        }
        table.items {
          width: 100%;
          border-collapse: collapse;
          margin: 20px 0;
        }
        table.items th,
        table.items td {
          border: 1px solid #000;
          padding: 8px 5px;
        }
        table.items th {
          background: #f0f0f0;
          text-align: center;
          font-weight: bold;
        }
        .totals {
          float: right;
          width: 300px;
          margin-top: 20px;
        }
        .totals table {
          width: 100%;
          border-collapse: collapse;
        }
        .totals td {
          border: 1px solid #000;
          padding: 8px;
        }
        .totals .label {
          text-align: left;
          font-weight: bold;
        }
        .totals .value {
          text-align: right;
        }
        .footer {
          margin-top: 40px;
          border-top: 1px solid #000;
          padding-top: 10px;
          font-style: italic;
          text-align: center;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-left">
          <strong>BERKAH MANDIRI</strong><br>
          JLN. SM RAJA NO. 50C<br>
          0852-6255-6299<br>
          <br>
          Kepada:<br>
          <strong>${transaction.nama.toUpperCase()}</strong>
        </div>
        <div class="header-right">
          <h2>Faktur Penjualan</h2>
          <div class="invoice-info">
            <table>
              <tr>
                <td style="width: 100px;">Tgl Faktur</td>
                <td style="width: 20px;">:</td>
                <td>${tglFaktur}</td>
              </tr>
              <tr>
                <td>No. Faktur</td>
                <td>:</td>
                <td>${noFaktur}</td>
              </tr>
            </table>
          </div>
        </div>
        <div class="clear"></div>
      </div>
      
      <table class="items">
        <thead>
          <tr>
            <th style="width: 40px;">No</th>
            <th>Deskripsi Barang</th>
            <th style="width: 60px;">Qty</th>
            <th style="width: 100px;">Harga Satuan</th>
            <th style="width: 120px;">Jumlah</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHTML}
        </tbody>
      </table>
      
      <div class="totals">
        <table>
          <tr>
            <td class="label">Total Sub :</td>
            <td class="value">${formatRupiah(totalSub)}</td>
          </tr>
          <tr>
            <td class="label">Total Faktur :</td>
            <td class="value"><strong>${formatRupiah(grandTotal)}</strong></td>
          </tr>
          <tr>
            <td class="label">Bayar :</td>
            <td class="value">${formatRupiah(bayar)}</td>
          </tr>
          <tr>
            <td class="label">Kembali :</td>
            <td class="value">${formatRupiah(kembalian)}</td>
          </tr>
        </table>
      </div>
      
      <div class="clear"></div>
      
      <div class="footer">
        Terbilang: ${terbilang(grandTotal)} Rupiah
      </div>
    </body>
    </html>
  `);

  printWindow.document.close();
  
  setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 500);
};

// =========================================================================
// LIST BARANG
// =========================================================================
function initListBarangSearch() {
  const searchInput = document.getElementById("searchBarangList");
  const btnSearch = document.getElementById("btnSearchList");

  if (!searchInput || !btnSearch) return;

  function performSearchList() {
    const query = searchInput.value.toLowerCase().trim();
    let results = barangData;

    if (query) {
      results = barangData.filter(b =>
        b.id.toLowerCase().includes(query) || b.nama.toLowerCase().includes(query)
      );
    }

    renderListBarangTable(results);
  }

  btnSearch.addEventListener("click", performSearchList);
  searchInput.addEventListener("keyup", (e) => {
    if (e.key === "Enter" || searchInput.value.length > 2 || searchInput.value.length === 0) {
      performSearchList();
    }
  });
}

function renderListBarangTable(data) {
  const tbody = document.getElementById("listBarangTableBody");
  if (!tbody) return;

  if (data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="table-empty">Tidak ada data barang yang ditemukan.</td></tr>';
    return;
  }

  tbody.innerHTML = data.map(item => {
    // ✅ Tampilkan kelompok
    const kelompokLabel = getKelompokLabel(item.kelompok || 'satuan');
    
    return `
      <tr>
        <td>${item.id}</td>
        <td>${formatDate(item.tanggal)}</td>
        <td>${item.nama}</td>
        <td><span class="kelompok-badge">${kelompokLabel}</span></td>
        <td>${formatRupiah(item.hargaKotak)}</td>
        <td>${formatRupiah(item.hargaSatuan)}</td>
        <td>${item.stokBM1}</td>
        <td>${item.stokBM2}</td>
        <td><strong>${item.stokBM1 + item.stokBM2}</strong></td>
      </tr>
    `;
  }).join("");
}

// =========================================================================
// REFUND/EXCHANGE - INITIALIZATION
// =========================================================================

function resetRefundProcess() {
  activeRefundTransaction = null;
  refundItems = [];
  addedExchangeItems = [];
  
  const refundProcessSection = document.getElementById("refundProcessSection");
  if (refundProcessSection) {
    refundProcessSection.style.display = "none";
  }
  
  updateRefundTotals();
}

function initRefundSearch() {
  const btnSearchRefund = document.getElementById("btnSearchRefund");
  const searchRefundName = document.getElementById("searchRefundName");
  const searchRefundDate = document.getElementById("searchRefundDate");
  const btnSearchRefundAdd = document.getElementById("btnSearchRefundAdd");
  const searchBarangRefund = document.getElementById("searchBarangRefund");
  const refundTypeSelector = document.getElementById("refundTypeSelector");
  const btnFinishRefund = document.getElementById("btnFinishRefund");

  if (btnSearchRefund) {
    btnSearchRefund.addEventListener("click", performRefundSearch);
  }
  
  if (searchRefundName) {
    searchRefundName.addEventListener("keyup", (e) => {
      if (e.key === "Enter") performRefundSearch();
    });
  }
  
  if (searchRefundDate) {
    searchRefundDate.addEventListener("change", performRefundSearch);
  }

  if (btnSearchRefundAdd) {
    btnSearchRefundAdd.addEventListener("click", performRefundAddSearch);
  }
  
  if (searchBarangRefund) {
    searchBarangRefund.addEventListener("keyup", (e) => {
      if (e.key === "Enter" || searchBarangRefund.value.length > 2) {
        performRefundAddSearch();
      }
    });
  }

  if (refundTypeSelector) {
    refundTypeSelector.addEventListener("change", (e) => {
      updateRefundDisplay(e.target.value);
      updateRefundTotals();
    });
  }
  
  if (btnFinishRefund) {
    btnFinishRefund.addEventListener("click", finishRefundProcess);
  }

  updateRefundDisplay("refund");
}

function updateRefundDisplay(type) {
  const isRefund = type === "refund";
  const exchangeTotalRow = document.getElementById("exchangeTotalRow");
  const exchangeAddSection = document.getElementById("exchangeAddSection");
  const diffRowSpan = document.getElementById("refundDiffRow")?.querySelector("span");

  if (exchangeTotalRow) {
    exchangeTotalRow.style.display = isRefund ? "none" : "flex";
  }
  
  if (exchangeAddSection) {
    exchangeAddSection.style.display = isRefund ? "none" : "block";
  }
  
  if (diffRowSpan) {
    diffRowSpan.textContent = isRefund 
      ? "Uang Kembali (Nilai Dikembalikan):" 
      : "Selisih (Uang Keluar/Masuk):";
  }
}

function performRefundSearch() {
  const searchRefundName = document.getElementById("searchRefundName");
  const searchRefundDate = document.getElementById("searchRefundDate");
  
  const queryName = searchRefundName?.value.toLowerCase().trim() || "";
  const queryDate = searchRefundDate?.value || "";

  const results = transaksiData
    .filter(t =>
      t.jenis === "Pemasukan" &&
      t.status !== "Dibatalkan" &&
      (queryName === "" || t.nama.toLowerCase().includes(queryName)) &&
      (queryDate === "" || t.tanggal === queryDate)
    )
    .sort((a, b) => new Date(b.waktu) - new Date(a.waktu));

  renderRefundTransactionList(results);
}

function renderRefundTransactionList(results) {
  const tbody = document.getElementById("refundTransactionTableBody");
  
  if (!tbody) return;

  if (results.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="table-empty">Transaksi tidak ditemukan.</td></tr>';
    return;
  }

  tbody.innerHTML = results.map(t => {
    const barang = t.items
      ? t.items.map(item => `${item.nama} (${item.qty}) [${item.stokSource || 'BM1'}]`).join(", ")
      : t.barang || "-";
      
    return `
      <tr>
        <td>${formatDate(t.tanggal)} ${formatDateTime(t.waktu).slice(-8)}</td>
        <td>${t.nama}</td>
        <td>${formatRupiah(t.total)}</td>
        <td>${barang}</td>
        <td>
          <button class="btn-primary btn-select-refund" onclick="selectTransactionForRefund(${t.id})">
            Pilih
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

// =========================================================================
// SELECT TRANSACTION FOR REFUND
// =========================================================================

window.selectTransactionForRefund = async function(transactionIdOrName) {
  const searchId = transactionIdOrName.toString();
  
  let transaction = transaksiData.find(t => t.id.toString() === searchId);
  
  if (!transaction && typeof transactionIdOrName === 'string' && isNaN(transactionIdOrName)) {
    const searchName = transactionIdOrName.toLowerCase();
    const matches = transaksiData.filter(t => 
      t.jenis === "Pemasukan" && 
      t.status !== "Dibatalkan" &&
      t.nama.toLowerCase().includes(searchName)
    );
    
    if (matches.length === 0) {
      alert('Transaksi tidak ditemukan!');
      return;
    } else if (matches.length === 1) {
      transaction = matches[0];
    } else {
      const options = matches.map((t, idx) => {
        const barang = t.items
          ? t.items.map(item => `${item.nama} (${item.qty})`).join(", ")
          : t.barang || "-";
        return `${idx + 1}. ${t.nama} - ${formatDate(t.tanggal)} - ${formatRupiah(t.total)}\n   Barang: ${barang}`;
      }).join('\n\n');
      
      const choice = prompt(
        `Ditemukan ${matches.length} transaksi dengan nama tersebut.\nPilih nomor transaksi untuk diproses:\n\n${options}\n\nMasukkan nomor (1-${matches.length}):`
      );
      
      const choiceNum = parseInt(choice);
      if (choiceNum >= 1 && choiceNum <= matches.length) {
        transaction = matches[choiceNum - 1];
      } else {
        alert('Pilihan tidak valid!');
        return;
      }
    }
  }
  
  if (!transaction) {
    alert('Transaksi tidak ditemukan!');
    return;
  }

  activeRefundTransaction = transaction;
  
  console.log('[REFUND] Selected transaction:', transaction);
  
  if (transaction.items && transaction.items.length > 0) {
    refundItems = transaction.items
      .filter(item => item.qty > 0)
      .map(item => ({
        ...item,
        qtyOriginal: item.qtyOriginal || item.qty,
        isRefunded: true,
        stokSource: item.stokSource || 'BM1',
      }));

    console.log('[REFUND] Refund items:', refundItems.map(i => ({
      nama: i.nama,
      qty: i.qty,
      stokSource: i.stokSource
    })));
  } else {
    alert('Transaksi ini tidak memiliki detail barang!');
    return;
  }

  addedExchangeItems = [];
  
  const refundTypeSelector = document.getElementById("refundTypeSelector");
  if (refundTypeSelector) {
    refundTypeSelector.value = "refund";
  }

  const refundOriginalTransInfo = document.getElementById("refundOriginalTransInfo");
  if (refundOriginalTransInfo) {
    refundOriginalTransInfo.textContent = `${transaction.nama} (${formatDate(transaction.tanggal)} - ${formatRupiah(transaction.total)})`;
  }

  const refundProcessSection = document.getElementById("refundProcessSection");
  if (refundProcessSection) {
    refundProcessSection.style.display = "block";
  }

  updateRefundDisplay("refund");
  renderRefundItems();
  updateRefundTotals();
};

// =========================================================================
// RENDER REFUND ITEMS
// =========================================================================

function renderRefundItems() {
  const container = document.getElementById("refundItems");
  if (!container) return;

  const allItems = [...refundItems, ...addedExchangeItems];

  if (allItems.length === 0) {
    container.innerHTML = '<p class="refund-empty">Tidak ada barang dalam proses.</p>';
    updateRefundTotals();
    return;
  }

  container.innerHTML = allItems.map((item, globalIndex) => {
    const isRefund = item.isRefunded;
    const subtotal = item.harga * item.qty;

    const localIndex = isRefund ? globalIndex : globalIndex - refundItems.length;

    const maxStock = isRefund
      ? item.qtyOriginal
      : (barangData.find(b => b.id === item.id)?.stokBM1 || 0) + (barangData.find(b => b.id === item.id)?.stokBM2 || 0) || item.qty;

    const borderClass = isRefund ? "refund-item-border" : "exchange-item-border";
    const labelQty = isRefund ? "Dikembalikan" : "Dibeli";
    const labelHeader = isRefund ? "(Awal - Dikembalikan)" : "(Tambah - Dibeli)";
    const updateQtyFunc = isRefund
      ? `updateRefundItemQty(${localIndex}, this.value)`
      : `updateExchangeItemQty(${localIndex}, this.value)`;
    const updatePriceFunc = isRefund
      ? `updateRefundItemPrice(${localIndex}, this.value)`
      : `updateExchangeItemPrice(${localIndex}, this.value)`;
    const removeFunc = isRefund
      ? `removeRefundItem(${localIndex})`
      : `removeExchangeItem(${localIndex})`;

    const stokBadge = item.stokSource 
      ? `<span class="stok-badge stok-${item.stokSource.toLowerCase()}">${item.stokSource}</span>`
      : '';

    return `
      <div class="cart-item ${borderClass}">
        <div class="cart-item-header">
          <span class="cart-item-name">${item.nama} ${labelHeader} ${stokBadge}</span>
          <button class="btn-remove" onclick="${removeFunc}">
            <i class="fas fa-trash"></i>
          </button>
        </div>
        <div class="cart-item-controls">
          <div class="qty-control">
            <label>${labelQty}:</label>
            <input type="number" class="qty-input qty-input-small" value="${item.qty}" 
                   onchange="${updateQtyFunc}" 
                   min="1" max="${maxStock}">
          </div>
          <div class="price-control-group">
            <label>Harga Satuan:</label>
            <input type="number" class="price-manual-input price-input-medium" value="${item.harga}" 
                   onchange="${updatePriceFunc}" placeholder="Harga">
          </div>
        </div>
        <div class="cart-item-total cart-item-subtotal-row">
          <span>Subtotal:</span>
          <span>${formatRupiah(subtotal)}</span>
        </div>
      </div>
    `;
  }).join("");
}

// =========================================================================
// UPDATE REFUND ITEM FUNCTIONS
// =========================================================================

window.updateRefundItemQty = function(index, value) {
  const qty = parseInt(value);
  const originalQty = refundItems[index].qtyOriginal;

  if (qty > 0 && qty <= originalQty) {
    refundItems[index].qty = qty;
    renderRefundItems();
    updateRefundTotals();
  } else if (qty > originalQty) {
    alert(`Jumlah pengembalian tidak boleh melebihi pembelian awal (${originalQty})!`);
    refundItems[index].qty = originalQty;
    renderRefundItems();
  } else {
    alert("Kuantitas minimal 1 untuk pengembalian!");
    refundItems[index].qty = 1;
    renderRefundItems();
  }
};

window.updateRefundItemPrice = function(index, value) {
  const newPrice = parseFloat(value);
  if (!isNaN(newPrice) && newPrice >= 0) {
    refundItems[index].harga = newPrice;
    updateRefundTotals();
  } else {
    alert("Harga tidak valid!");
    renderRefundItems();
  }
};

window.removeRefundItem = function(index) {
  refundItems.splice(index, 1);
  renderRefundItems();
  updateRefundTotals();
};

window.updateExchangeItemQty = function(index, value) {
  const qty = parseInt(value);
  if (qty > 0) {
    const barangAsli = barangData.find(b => b.id === addedExchangeItems[index].id);
    const maxStock = barangAsli ? barangAsli.stokBM1 + barangAsli.stokBM2 : qty;

    if (qty <= maxStock) {
      addedExchangeItems[index].qty = qty;
      renderRefundItems();
      updateRefundTotals();
    } else {
      alert(`Stok barang hanya tersedia ${maxStock}!`);
      addedExchangeItems[index].qty = maxStock > 0 ? maxStock : 1;
      renderRefundItems();
    }
  } else {
    alert("Kuantitas minimal 1!");
    addedExchangeItems[index].qty = 1;
    renderRefundItems();
  }
};

window.updateExchangeItemPrice = function(index, value) {
  const newPrice = parseFloat(value);
  if (!isNaN(newPrice) && newPrice >= 0) {
    addedExchangeItems[index].harga = newPrice;
    updateRefundTotals();
  } else {
    alert("Harga tidak valid!");
    renderRefundItems();
  }
};

window.removeExchangeItem = function(index) {
  addedExchangeItems.splice(index, 1);
  renderRefundItems();
  updateRefundTotals();
};

// =========================================================================
// ADD EXCHANGE ITEM
// =========================================================================

function performRefundAddSearch() {
  const searchInput = document.getElementById("searchBarangRefund");
  if (!searchInput) return;
  
  const query = searchInput.value.toLowerCase().trim();
  if (!query) {
    const resultsContainer = document.getElementById("searchResultsRefund");
    if (resultsContainer) resultsContainer.innerHTML = "";
    return;
  }

  const results = barangData.filter(b =>
    b.id.toLowerCase().includes(query) || b.nama.toLowerCase().includes(query)
  );

  renderRefundAddSearchResults(results);
}

function renderRefundAddSearchResults(results) {
  const container = document.getElementById("searchResultsRefund");
  if (!container) return;

  if (results.length === 0) {
    container.innerHTML = '<p class="search-empty-small">Barang tidak ditemukan</p>';
    return;
  }

  container.innerHTML = results.map(item => {
    const totalStok = item.stokBM1 + item.stokBM2;
    return `
      <div class="search-item search-item-small" onclick="addExchangeItem('${item.id}')">
        ${item.nama} - ${formatRupiah(item.hargaSatuan)} (Stok: ${totalStok})
      </div>
    `;
  }).join("");
}

window.addExchangeItem = function(itemId) {
  const barang = barangData.find(b => b.id === itemId);
  if (!barang) return;

  const maxStock = barang.stokBM1 + barang.stokBM2;
  if (maxStock <= 0) {
    alert("Stok barang habis!");
    return;
  }

  const hargaModalUnit = getBarangModalPrice(barang, false);

  addedExchangeItems.push({
    id: barang.id,
    nama: barang.nama,
    harga: barang.hargaSatuan,
    qty: 1,
    isKotak: false,
    hargaModalUnit: hargaModalUnit,
    isRefunded: false,
    qtyOriginal: 1,
    stokSource: selectedStok,
    kelompok: barang.kelompok || 'satuan',
    banyakItem: barang.banyakItem || 1,
  });

  console.log(`[EXCHANGE] Added ${barang.nama} with stokSource=${selectedStok}`);

  const searchResultsRefund = document.getElementById("searchResultsRefund");
  const searchBarangRefund = document.getElementById("searchBarangRefund");
  
  if (searchResultsRefund) searchResultsRefund.innerHTML = "";
  if (searchBarangRefund) searchBarangRefund.value = "";
  
  renderRefundItems();
  updateRefundTotals();
};

// =========================================================================
// UPDATE REFUND TOTALS
// =========================================================================

function updateRefundTotals() {
  const refundTypeSelector = document.getElementById("refundTypeSelector");
  const type = refundTypeSelector?.value || "refund";
  const isRefund = type === "refund";

  const refundTotalValue = refundItems.reduce((sum, item) => sum + item.harga * item.qty, 0);
  const exchangeTotalValue = isRefund ? 0 : addedExchangeItems.reduce((sum, item) => sum + item.harga * item.qty, 0);
  const netDifference = exchangeTotalValue - refundTotalValue;

  const refundRefundTotal = document.getElementById("refundRefundTotal");
  const refundExchangeTotal = document.getElementById("refundExchangeTotal");
  const refundDifference = document.getElementById("refundDifference");

  if (refundRefundTotal) refundRefundTotal.textContent = formatRupiah(refundTotalValue);
  if (refundExchangeTotal) refundExchangeTotal.textContent = formatRupiah(exchangeTotalValue);

  if (refundDifference) {
    if (isRefund) {
      refundDifference.textContent = formatRupiah(refundTotalValue);
      refundDifference.className = "total-danger";
    } else {
      refundDifference.textContent = formatRupiah(Math.abs(netDifference));
      if (netDifference > 0) {
        refundDifference.className = "total-success";
      } else if (netDifference < 0) {
        refundDifference.className = "total-danger";
      } else {
        refundDifference.className = "total-neutral";
      }
    }
  }

  renderRefundItems();
}

// =========================================================================
// FINISH REFUND PROCESS
// =========================================================================

async function finishRefundProcess() {
  if (!activeRefundTransaction) {
    alert("Silakan pilih transaksi terlebih dahulu.");
    return;
  }

  if (!isOnline()) {
    alert("Tidak ada koneksi internet. Proses refund/tukar memerlukan koneksi online.");
    return;
  }

  const refundTypeSelector = document.getElementById("refundTypeSelector");
  const type = refundTypeSelector?.value || "refund";
  const isRefund = type === "refund";
  
  const refundNote = document.getElementById("refundNote");
  const note = refundNote?.value || 'Proses ' + (isRefund ? "Pengembalian" : "Penukaran") + ' Barang.';

  const refundTotalValue = refundItems.reduce((sum, item) => sum + item.harga * item.qty, 0);
  const exchangeTotalValue = isRefund ? 0 : addedExchangeItems.reduce((sum, item) => sum + item.harga * item.qty, 0);
  const netDifference = exchangeTotalValue - refundTotalValue;

  // Validasi
  if (refundItems.length === 0 && addedExchangeItems.length === 0) {
    alert("Tidak ada barang dalam proses refund/tukar.");
    return;
  }

  if (isRefund && refundTotalValue > activeRefundTransaction.total) {
    alert("Nilai barang yang dikembalikan tidak boleh melebihi total transaksi awal.");
    return;
  }

  console.log('=== DEBUG REFUND PROCESS ===');
  console.log('Transaction Original ID:', activeRefundTransaction.id);
  console.log('Refund Items:', refundItems.map(i => ({
    nama: i.nama, 
    qty: i.qty, 
    stokSource: i.stokSource
  })));
  console.log('Exchange Items:', addedExchangeItems.map(i => ({
    nama: i.nama, 
    qty: i.qty, 
    stokSource: i.stokSource
  })));

  const diffText = netDifference > 0 ? "Pelanggan Menambah" : netDifference < 0 ? "Pelanggan Menerima" : "Tukar Setara";
  
  const confirmed = confirm(
    'Anda akan menyelesaikan proses ' + (isRefund ? "Refund" : "Exchange") + '.\n\n' +
    'Nilai Dikembalikan: ' + formatRupiah(refundTotalValue) + '\n' +
    'Nilai Barang Baru: ' + formatRupiah(exchangeTotalValue) + '\n' +
    'Selisih Uang: ' + formatRupiah(Math.abs(netDifference)) + ' (' + diffText + ')\n\n' +
    'Lanjutkan?'
  );
  
  if (!confirmed) return;

  console.log('Stok SEBELUM update:', barangData.map(b => ({
    id: b.id, 
    nama: b.nama, 
    BM1: b.stokBM1, 
    BM2: b.stokBM2
  })));

  // Update stok barang
  updateStockAfterRefund(refundItems);
  if (!isRefund) {
    updateStockAfterSale(addedExchangeItems);
  }

  console.log('Stok SETELAH update:', barangData.map(b => ({
    id: b.id, 
    nama: b.nama, 
    BM1: b.stokBM1, 
    BM2: b.stokBM2
  })));

  // Buat deskripsi barang
  const barangListRefund = refundItems
    .map(i => i.nama + ' (-' + i.qty + ' ' + (i.isKotak ? "Kotak" : "Satuan") + ') [' + (i.stokSource || 'BM1') + ']')
    .join(", ");
  const barangListExchange = addedExchangeItems
    .map(i => i.nama + ' (+' + i.qty + ' ' + (i.isKotak ? "Kotak" : "Satuan") + ') [' + (i.stokSource || 'BM1') + ']')
    .join(", ");

  // Buat transaksi refund/exchange baru
  const refundTrans = {
    id: Date.now() + 1,
    tanggal: getTodayWIB(),
    waktu: getNowWIB(),
    jenis: isRefund ? "Pengeluaran" : netDifference > 0 ? "Pemasukan" : netDifference < 0 ? "Pengeluaran" : "Pemasukan",
    nama: activeRefundTransaction.nama,
    alamat: activeRefundTransaction.alamat,
    banyaknya: refundItems.reduce((sum, item) => sum + item.qty, 0) + addedExchangeItems.reduce((sum, item) => sum + item.qty, 0),
    barang: barangListRefund + (addedExchangeItems.length > 0 ? ', ' + barangListExchange : ""),
    total: isRefund ? refundTotalValue : Math.abs(netDifference),
    status: isRefund ? "Selesai" : netDifference === 0 ? "Tukar Setara" : "Selesai",
    catatan: note,
    items: [...refundItems, ...addedExchangeItems],
    tipeAwal: activeRefundTransaction.id.toString(), // ✅ FIX: Simpan sebagai string
    tipeProses: type,
    netDifference: netDifference,
  };

  console.log('[REFUND] New transaction:', refundTrans);

  const originalTrans = JSON.parse(JSON.stringify(activeRefundTransaction));
  let newItemsOriginal = JSON.parse(JSON.stringify(originalTrans.items));

  console.log('Items SEBELUM refund:', newItemsOriginal.map(i => ({
    nama: i.nama,
    qty: i.qty,
    stokSource: i.stokSource
  })));

  // Kurangi qty barang yang di-refund
  refundItems.forEach(refundedItem => {
    const itemIndex = newItemsOriginal.findIndex(item => item.id === refundedItem.id);
    if (itemIndex !== -1) {
      console.log('Mengurangi qty ' + newItemsOriginal[itemIndex].nama + ' dari ' + newItemsOriginal[itemIndex].qty + ' menjadi ' + (newItemsOriginal[itemIndex].qty - refundedItem.qty));
      newItemsOriginal[itemIndex].qty -= refundedItem.qty;
    }
  });

  // Tambah barang exchange jika ada
  if (!isRefund && addedExchangeItems.length > 0) {
    addedExchangeItems.forEach(exchangeItem => {
      const existingIndex = newItemsOriginal.findIndex(item => item.id === exchangeItem.id);
      if (existingIndex !== -1) {
        console.log('Menambah qty ' + newItemsOriginal[existingIndex].nama + ' dari ' + newItemsOriginal[existingIndex].qty + ' menjadi ' + (newItemsOriginal[existingIndex].qty + exchangeItem.qty));
        newItemsOriginal[existingIndex].qty += exchangeItem.qty;
      } else {
        console.log('Menambah item baru: ' + exchangeItem.nama + ' qty: ' + exchangeItem.qty);
        newItemsOriginal.push({
          id: exchangeItem.id,
          nama: exchangeItem.nama,
          harga: exchangeItem.harga,
          qty: exchangeItem.qty,
          isKotak: exchangeItem.isKotak,
          hargaModalUnit: exchangeItem.hargaModalUnit,
          qtyOriginal: exchangeItem.qty,
          isRefunded: false,
          stokSource: exchangeItem.stokSource || selectedStok || 'BM1', // ✅ PASTIKAN ada
        });
      }
    });
  }

  // Filter item dengan qty > 0
  newItemsOriginal = newItemsOriginal.filter(item => item.qty > 0);
  const newTotalAwal = newItemsOriginal.reduce((sum, item) => sum + item.harga * item.qty, 0);

  console.log('Items SETELAH refund:', newItemsOriginal.map(i => ({
    nama: i.nama,
    qty: i.qty,
    stokSource: i.stokSource
  })));

  originalTrans.status = "Diubah";
  originalTrans.catatan = 'Diubah karena ' + type + ' (ID Proses: ' + refundTrans.id + '): ' + note;
  originalTrans.items = newItemsOriginal;
  originalTrans.total = newTotalAwal;
  originalTrans.banyaknya = newItemsOriginal.reduce((sum, item) => sum + item.qty, 0); // ✅ FIX: Update banyaknya

  console.log('Original Transaction to save:', {
    id: originalTrans.id,
    status: originalTrans.status,
    total: originalTrans.total,
    banyaknya: originalTrans.banyaknya,
    items: originalTrans.items
  });

  // Buat detail transaksi
  const detailRefundData = [...refundItems, ...addedExchangeItems].map(item => ({
    idTrans: refundTrans.id,
    tanggal: refundTrans.tanggal,
    id: item.id,
    nama: item.nama,
    harga: item.harga,
    qty: item.qty,
    isKotak: item.isKotak,
    hargaModalUnit: item.hargaModalUnit,
    qtyOriginal: item.qtyOriginal || item.qty,
    isRefunded: item.isRefunded,
    stokSource: item.stokSource || 'BM1', // ✅ PASTIKAN ada
  }));

  console.log('[REFUND] Detail data:', detailRefundData);

  try {
    showLoading(true);
    
    console.log('Saving to server...');
    
    // ✅ FIX: Simpan kedua transaksi (refund baru + original yang diupdate)
    await saveTransaksiData([refundTrans, originalTrans], detailRefundData);
    await saveBarangData(barangData);
    
    console.log('Save berhasil! Updating local data...');
    
    // ✅ UPDATE data lokal transaksiData
    const originalIndex = transaksiData.findIndex(t => t.id === originalTrans.id);
    if (originalIndex !== -1) {
      transaksiData[originalIndex] = originalTrans;
      console.log('Local transaksi original updated at index:', originalIndex);
    } else {
      console.warn('WARNING: Original transaction not found in local array!');
    }
    
    // Tambah transaksi refund baru ke array lokal
    transaksiData.push(refundTrans);
    console.log('Refund transaction added to local array');
    
    alert('✅ Berhasil! ' + (type === "refund" ? "Refund" : "Exchange") + ' berhasil diproses!');
    
    resetRefundProcess();
    
    // Reload data untuk memastikan sinkronisasi
    await loadPageData("refund");
    
  } catch (error) {
    console.error('Error saat proses refund:', error);
    alert("❌ Gagal memproses refund/tukar. Silakan cek koneksi dan coba lagi.\n\nError: " + error.message);
  } finally {
    showLoading(false);
  }
}

// =========================================================================
// HELPER FUNCTIONS FOR PRINT & REFUND BY NAME
// =========================================================================
window.printInvoiceByName = function() {
  const customerName = prompt("Masukkan nama pelanggan untuk mencetak invoice:");
  if (!customerName || customerName.trim() === "") {
    alert("Nama pelanggan tidak boleh kosong!");
    return;
  }
  printInvoice(customerName.trim());
};

window.selectRefundByName = function() {
  const customerName = prompt("Masukkan nama pelanggan untuk proses refund/tukar:");
  if (!customerName || customerName.trim() === "") {
    alert("Nama pelanggan tidak boleh kosong!");
    return;
  }
  selectTransactionForRefund(customerName.trim());
};

// =========================================================================
// DOM READY - INITIALIZATION
// =========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  console.log('[INIT] Starting application...');
  
  try {
    await loadInitialData();
  } catch (error) {
    console.error('[INIT ERROR]', error);
  }

  initNavigation();
  initSearch();
  initCheckout();
  initListBarangSearch();
  initRefundSearch();

  updateDateTime();
  setInterval(updateDateTime, 1000);

  // Inisialisasi tombol stok selector
  updateStokSelector();

  const activeNavItem = document.querySelector('.nav-item.active');
  const initialPage = activeNavItem ? activeNavItem.dataset.page : 'transaksi';
  
  setTimeout(() => {
    loadPageData(initialPage);
  }, 100);

  window.addEventListener('dataReloaded', async () => {
    const currentNavItem = document.querySelector('.nav-item.active');
    const currentPage = currentNavItem ? currentNavItem.dataset.page : null;
    if (currentPage) {
      await loadPageData(currentPage);
    }
  });
  
  console.log('[INIT] Application ready!');
});
