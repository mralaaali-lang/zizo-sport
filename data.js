/* زيزو سبورت — قراءة بيانات الشيت (Google Sheets) من غير سيرفر */
(function () {
  var SHEET_ID = '1TtwJ26IaNxi3h-PGK3tQ5Xyil8dK4VxG_BOWBOTuHRQ';
  var WA = '201151989187';

  // أعمدة الشيت — بنطابق بالاسم مش بالترتيب
  var COL = {
    name: 'الاسم',
    cat: 'القسم',
    price: 'السعر',
    old: 'السعر القديم',
    sizes: 'المقاسات',
    photo: 'رابط الصورة',
    shown: 'ظاهر'
  };

  function jsonp(sheet, cb) {
    var name = 'zizoSheet' + Math.random().toString(36).slice(2);
    var done = false;
    var script = document.createElement('script');
    var timer;

    function finish(err, data) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { delete window[name]; } catch (e) { window[name] = null; }
      if (script.parentNode) script.parentNode.removeChild(script);
      cb(err, data);
    }

    window[name] = function (payload) { finish(null, payload); };
    timer = setTimeout(function () { finish(new Error('timeout')); }, 9000);
    script.onerror = function () { finish(new Error('network')); };
    script.src = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID +
      '/gviz/tq?tqx=responseHandler:' + name +
      '&sheet=' + encodeURIComponent(sheet) + '&_=' + Date.now();
    document.head.appendChild(script);
  }

  function value(cell) {
    if (!cell) return '';
    if (cell.f != null && cell.v == null) return String(cell.f);
    return cell.v == null ? '' : String(cell.v);
  }

  // JSON الشيت → صفوف بالأسماء
  function toRows(payload) {
    var table = payload && payload.table;
    if (!table || !table.cols) return [];
    var labels = table.cols.map(function (c) { return (c.label || '').trim(); });
    return (table.rows || []).map(function (row) {
      var out = {};
      labels.forEach(function (label, i) {
        if (!label) return;
        out[label] = value(row.c && row.c[i]).trim();
      });
      return out;
    });
  }

  function num(v) {
    var digits = String(v || '').replace(/[^\d.]/g, '');
    if (!digits) return 0;
    return Math.round(parseFloat(digits));
  }

  // لينك صورة من درايف أو لينك عادي → رابط صورة يشتغل في <img>
  function photoUrl(raw) {
    var url = String(raw || '').trim();
    if (!url) return '';
    var m = url.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/) ||
            url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]{10,})/) ||
            url.match(/[?&]id=([\w-]{20,})/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1200';
    return url;
  }

  // صفوف الشيت → منتجات (بتتخطى الصفوف الناقصة أو المخفية)
  function mapProducts(payload) {
    var rows = toRows(payload);
    var items = [];
      var skipped = 0;
      rows.forEach(function (row) {
        var name = row[COL.name] || '';
        var price = num(row[COL.price]);
        var shown = (row[COL.shown] || '').trim();
        var hidden = /^(لا|مخفي|مخفى|no|false|0)$/i.test(shown);
        if (!name || !price || hidden) { if (name && !price) skipped += 1; return; }
        var sizes = (row[COL.sizes] || '').split(/[,\u060C\/]/).map(function (s) { return s.trim(); }).filter(Boolean);
        items.push({
          name: name,
          cat: row[COL.cat] || 'منتجات',
          price: price,
          old: num(row[COL.old]),
          sizes: sizes,
          photo: photoUrl(row[COL.photo]),
          alt: name
        });
      });
    return { items: items, skipped: skipped };
  }

  function loadProducts(cb) {
    // لو الصفحة محمّلة البيانات مقدمًا (اختبار أو تحميل مسبق)
    if (window.__ZIZO_PRELOADED) {
      var pre = mapProducts(window.__ZIZO_PRELOADED);
      return cb(null, pre.items, pre.skipped);
    }
    jsonp('المنتجات', function (err, payload) {
      if (err) return cb(err, []);
      var res = mapProducts(payload);
      cb(null, res.items, res.skipped);
    });
  }

  function loadSettings(cb) {
    jsonp('الإعدادات', function (err, payload) {
      if (err) return cb(err, {});
      var out = {};
      toRows(payload).forEach(function (row) {
        var key = row['الإعدادات'];
        if (key) out[key] = row['القيمة'] || '';
      });
      cb(null, out);
    });
  }

  window.ZIZO = {
    WA: WA,
    loadProducts: loadProducts,
    loadSettings: loadSettings,
    num: num,
    photoUrl: photoUrl
  };
})();
