(function () {
  document.documentElement.setAttribute('data-store', 'on');
  var Z = window.ZIZO;
  var WA = Z.WA;

  var grid = document.getElementById('grid');
  var filtersEl = document.getElementById('filters');
  var countEl = document.getElementById('count');
  var noteEl = document.getElementById('sheet-note');

  function money(v) { return Number(v).toLocaleString('en-US'); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function orderHref(item, size) {
    var text = 'أهلاً زيزو سبورت، عايز أطلب:\n' + item.name + '\n';
    if (size) text += 'المقاس: ' + size + '\nالسعر: ' + money(item.price) + ' جنيه';
    else text += 'السعر: ' + money(item.price) + ' جنيه\nممكن أعرف المقاسات المتاحة؟';
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text);
  }

  function card(item) {
    var defaultSize = item.sizes.length ? (item.sizes.indexOf('L') >= 0 ? 'L' : item.sizes[0]) : '';
    var select = '';
    if (item.sizes.length) {
      select = '<div class="sizer"><span class="sizer-l">المقاس</span><select aria-label="المقاس" data-size>' +
        item.sizes.map(function (s) {
          return '<option value="' + esc(s) + '"' + (s === defaultSize ? ' selected' : '') + '>' + esc(s) + '</option>';
        }).join('') + '</select></div>';
    }
    var photo = item.photo
      ? '<img src="' + esc(item.photo) + '" alt="' + esc(item.alt) + '" loading="lazy" data-photo>'
      : '<span class="shot-empty" aria-hidden="true">' + esc(item.cat) + '</span>';
    return '<article class="card" data-cat="' + esc(item.cat) + '">' +
      '<span class="shot' + (item.photo ? '' : ' is-empty') + '">' + photo + '</span>' +
      '<div class="body">' +
        '<h3 class="name">' + esc(item.name) + '</h3>' +
        '<p class="price"><span class="amount">' + money(item.price) + '</span> <span class="cur">جنيه</span>' +
          (item.old ? ' <span class="old">بدل ' + money(item.old) + '</span>' : '') + '</p>' +
        select +
        '<a class="order" href="' + orderHref(item, defaultSize) + '" data-order>اطلب على واتساب</a>' +
      '</div></article>';
  }

  // صورة بايظة → بلاطة فاضية بنفس المقاس، الشبكة ما بتتكسرش
  function guardPhotos(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('img[data-photo]'), function (img) {
      img.addEventListener('error', function () {
        var shot = img.parentNode;
        if (!shot) return;
        shot.classList.add('is-empty');
        shot.innerHTML = '<span class="shot-empty" aria-hidden="true"></span>';
      });
    });
  }

  function wire(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('.card'), function (cardEl) {
      var link = cardEl.querySelector('[data-order]');
      var select = cardEl.querySelector('[data-size]');
      var nameEl = cardEl.querySelector('.name');
      var amountEl = cardEl.querySelector('.amount');
      if (!link || !nameEl || !amountEl) return;
      var item = { name: nameEl.textContent.trim(), price: amountEl.textContent.replace(/[^\d]/g, '') };
      if (select) {
        select.addEventListener('change', function () { link.href = orderHref(item, select.value); });
      }
    });
    guardPhotos(scope);
  }

  function apply(wanted) {
    var shown = 0;
    Array.prototype.forEach.call(grid.querySelectorAll('.card'), function (cardEl) {
      var visible = wanted === 'all' || cardEl.dataset.cat === wanted;
      cardEl.hidden = !visible;
      if (visible) shown += 1;
    });
    if (countEl) countEl.textContent = String(shown);
    Array.prototype.forEach.call(filtersEl.querySelectorAll('button'), function (button) {
      button.setAttribute('aria-pressed', button.dataset.filter === wanted ? 'true' : 'false');
    });
  }

  function buildFilters(items) {
    var cats = [];
    items.forEach(function (item) { if (cats.indexOf(item.cat) < 0) cats.push(item.cat); });
    var order = ['ترنج', 'شروال', 'تي شيرت', 'شورت', 'كات'];
    cats.sort(function (a, b) {
      var ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    filtersEl.innerHTML = '<button type="button" data-filter="all" aria-pressed="true">الكل</button>' +
      cats.map(function (c) {
        return '<button type="button" data-filter="' + esc(c) + '" aria-pressed="false">' + esc(c) + '</button>';
      }).join('');
    Array.prototype.forEach.call(filtersEl.querySelectorAll('button'), function (button) {
      button.addEventListener('click', function () { apply(button.dataset.filter); });
    });
  }

  function note(text) {
    if (!noteEl) return;
    noteEl.textContent = text;
    noteEl.hidden = !text;
  }

  // 1) الصفحة بتشتغل بالمنتجات المدمجة على طول (لو الجافاسكريبت واقف أو الشيت واقع)
  wire(document);
  Array.prototype.forEach.call(filtersEl.querySelectorAll('button'), function (button) {
    button.addEventListener('click', function () { apply(button.dataset.filter); });
  });

  // 2) لو الشيت اتقرأ، بنعرض منه هو
  Z.loadProducts(function (err, items, skipped) {
    if (err || !items.length) {
      document.documentElement.setAttribute('data-source', 'fallback');
      note('مش قادرين نحدّث الأسعار من الشيت دلوقتي، اللي تحت آخر حاجة معروفة. لو في سعر مختلف، أكده معانا على واتساب.');
      return;
    }
    document.documentElement.setAttribute('data-source', 'sheet');
    grid.innerHTML = items.map(card).join('');
    wire(grid);
    buildFilters(items);
    apply('all');
    if (skipped) note('في ' + skipped + ' منتج في الشيت من غير سعر، مش معروض لحد ما السعر يتكتب.');
  });

  var fromUrl = decodeURIComponent((location.search.split('cat=')[1] || '').split('&')[0]);
  if (fromUrl) {
    var timer = setInterval(function () {
      var buttons = filtersEl.querySelectorAll('button');
      for (var i = 0; i < buttons.length; i++) {
        if (buttons[i].dataset.filter === fromUrl) {
          apply(fromUrl);
          clearInterval(timer);
          return;
        }
      }
    }, 200);
    setTimeout(function () { clearInterval(timer); }, 10000);
  }
})();
