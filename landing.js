(function () {
  var Z = window.ZIZO;
  if (!Z) return;

  // أعداد المنتجات في كل قسم + أقل سعر، من الشيت. لو الشيت واقع، الأرقام المكتوبة في الصفحة تفضل زي ما هي.
  Z.loadProducts(function (err, items) {
    if (err || !items.length) return;

    var counts = {};
    var min = null;
    items.forEach(function (item) {
      counts[item.cat] = (counts[item.cat] || 0) + 1;
      if (min === null || item.price < min) min = item.price;
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-cat-n]'), function (el) {
      var n = counts[el.getAttribute('data-cat-n')];
      if (n) el.textContent = String(n);
    });

    var minEl = document.getElementById('min-price');
    if (minEl && min) minEl.textContent = String(min);
  });
})();
