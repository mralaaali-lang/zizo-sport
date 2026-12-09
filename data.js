/* زيزو سبورت — قراءة المنتجات من products.json في الريبو */
(function () {
  var WA = '201151989187';
  var FILE = 'products.json';

  function num(v) {
    var digits = String(v == null ? '' : v).replace(/[^\d.]/g, '');
    if (!digits) return 0;
    return Math.round(parseFloat(digits));
  }

  function photoUrl(raw) {
    var url = String(raw || '').trim();
    if (!url) return '';
    var m = url.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/) ||
            url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]{10,})/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1200';
    return url;
  }

  // JSON → منتجات (بتتخطى أي صف ناقص أو مخفي)
  function mapProducts(data) {
    var list = Array.isArray(data) ? data : (data && Array.isArray(data.products) ? data.products : []);
    var items = [];
    var skipped = 0;
    list.forEach(function (row) {
      if (!row || typeof row !== 'object') { skipped += 1; return; }
      var name = String(row.name || row['الاسم'] || '').trim();
      var price = num(row.price != null ? row.price : row['السعر']);
      var visible = row.visible;
      if (visible === false || visible === 0 || visible === 'لا' || visible === 'false') return;
      if (!name || !price) { if (name) skipped += 1; return; }
      var sizes = row.sizes;
      if (typeof sizes === 'string') {
        sizes = sizes.split(/[,\u060C\/]/);
      }
      if (!Array.isArray(sizes)) sizes = [];
      sizes = sizes.map(function (s) { return String(s).trim(); }).filter(Boolean);
      items.push({
        name: name,
        cat: String(row.cat || row.category || row['القسم'] || 'منتجات').trim(),
        price: price,
        old: num(row.old != null ? row.old : row['السعر القديم']),
        sizes: sizes,
        photo: photoUrl(row.photo || row['رابط الصورة']),
        alt: String(row.alt || name).trim()
      });
    });
    return { items: items, skipped: skipped };
  }

  function loadProducts(cb) {
    // تحميل مسبق (اختبار أو نسخة محمّلة مع الصفحة)
    if (window.__ZIZO_PRELOADED) {
      var pre = mapProducts(window.__ZIZO_PRELOADED);
      return cb(null, pre.items, pre.skipped);
    }
    var url = FILE + '?v=' + Date.now();
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      cb(new Error('timeout'), []);
    }, 9000);

    fetch(url, { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('http ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        var out = mapProducts(data);
        cb(null, out.items, out.skipped);
      })
      .catch(function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cb(err, []);
      });
  }

  window.ZIZO = {
    WA: WA,
    loadProducts: loadProducts,
    mapProducts: mapProducts,
    num: num,
    photoUrl: photoUrl
  };
})();
