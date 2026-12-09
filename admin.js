(function () {
  var OWNER = 'mralaaali-lang';
  var REPO = 'zizo-sport';
  var PATH = 'products.json';
  var TOKEN_KEY = 'zizo_admin_token';
  var API = 'https://api.github.com';

  var state = { token: '', products: [], sha: '', editing: -1, image: null };

  function $(id) { return document.getElementById(id); }

  function toast(text, kind) {
    var el = $('toast');
    el.textContent = text;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.className = 'toast'; }, 4200);
  }

  function b64encode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64decode(str) {
    var bin = atob(String(str).replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({
      'Authorization': 'Bearer ' + state.token,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    }, opts.headers || {});
    return fetch(API + path, opts).then(function (res) {
      return res.text().then(function (body) {
        var data = null;
        try { data = body ? JSON.parse(body) : null; } catch (e) { data = { raw: body }; }
        if (!res.ok) {
          var err = new Error((data && data.message) || ('HTTP ' + res.status));
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  // ---------- قراءة وحفظ products.json ----------
  function readFile() {
    return api('/repos/' + OWNER + '/' + REPO + '/contents/' + PATH).then(function (data) {
      state.sha = data.sha;
      var json = b64decode(data.content);
      var parsed = JSON.parse(json);
      state.products = Array.isArray(parsed) ? parsed : (parsed.products || []);
      return state.products;
    });
  }

  function writeFile(products, message) {
    var body = JSON.stringify({ products: products }, null, 2) + '\n';
    return api('/repos/' + OWNER + '/' + REPO + '/contents/' + PATH, {
      method: 'PUT',
      body: JSON.stringify({ message: message, content: b64encode(body), sha: state.sha })
    });
  }

  // تعديل مع إعادة المحاولة لو حد تاني عدّل الملف في نفس الوقت
  function mutate(fn, message) {
    return readFile()
      .then(function (products) {
        var next = fn(products.slice());
        if (next === false) return null;
        return writeFile(next, message);
      })
      .catch(function (err) {
        if (err.status === 409 || err.status === 422) {
          return readFile().then(function (products) {
            var next = fn(products.slice());
            if (next === false) return null;
            return writeFile(next, message);
          });
        }
        throw err;
      })
      .then(function (res) {
        if (res) return readFile();
        return state.products;
      });
  }

  // ---------- الصور ----------
  function compress(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1200;
        var w = img.width, h = img.height;
        if (w > h && w > max) { h = Math.round(h * max / w); w = max; }
        else if (h >= w && h > max) { w = Math.round(w * max / h); h = max; }
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }

  function uploadImage(dataUrl) {
    var name = 'photos/p-' + Date.now() + '.jpg';
    var base64 = dataUrl.split(',')[1];
    return api('/repos/' + OWNER + '/' + REPO + '/contents/' + name, {
      method: 'PUT',
      body: JSON.stringify({ message: 'صورة منتج: ' + name, content: base64 })
    }).then(function () { return name; });
  }

  // ---------- عرض ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render() {
    var list = $('list');
    var visible = state.products.filter(function (p) { return p.visible !== false; });
    $('count').textContent = String(visible.length);

    list.innerHTML = state.products.map(function (p, i) {
      var photo = p.photo ? '<img src="' + esc(p.photo) + '" alt="" loading="lazy" onerror="this.parentNode.classList.add(\'is-empty\');this.remove()">' : '';
      var hidden = p.visible === false;
      return '<div class="item' + (hidden ? ' hidden-item' : '') + '" data-i="' + i + '">' +
        '<span class="thumb' + (p.photo ? '' : ' is-empty') + '">' + photo + '</span>' +
        '<div class="item-main">' +
          '<p class="item-name">' + esc(p.name) + '</p>' +
          '<p class="item-meta">' + esc(p.cat || '') + (hidden ? ' · مخفي' : '') + '</p>' +
        '</div>' +
        '<span class="item-price">' + esc(p.price) + '</span>' +
        '<div class="item-actions">' +
          '<button class="icon-btn" data-act="edit" aria-label="تعديل">✎</button>' +
          '<button class="icon-btn" data-act="toggle" aria-label="' + (hidden ? 'إظهار' : 'إخفاء') + '">' + (hidden ? '◉' : '◌') + '</button>' +
          '<button class="icon-btn danger" data-act="delete" aria-label="حذف">✕</button>' +
        '</div>' +
      '</div>';
    }).join('');

    if (!state.products.length) {
      list.innerHTML = '<p class="item-meta" style="padding:16px 0">مفيش منتجات في الملف. اضغط «منتج جديد».</p>';
    }
  }

  // ---------- المحرر ----------
  function openEditor(index) {
    state.editing = index;
    state.image = null;
    var p = index >= 0 ? state.products[index] : { name: '', cat: 'ترنج', price: '', old: '', sizes: [], photo: '', visible: true };
    $('sheet-title').textContent = index >= 0 ? 'تعديل منتج' : 'منتج جديد';
    $('f-name').value = p.name || '';
    $('f-cat').value = p.cat || 'ترنج';
    $('f-price').value = p.price || '';
    $('f-old').value = p.old || '';
    $('f-sizes').value = Array.isArray(p.sizes) ? p.sizes.join(',') : (p.sizes || '');
    $('f-visible').value = p.visible === false ? '0' : '1';
    var preview = $('preview');
    preview.innerHTML = p.photo ? '<img src="' + esc(p.photo) + '" alt="">' : 'مفيش صورة';
    $('sheet').classList.add('open');
    $('f-name').focus();
  }

  function closeEditor() {
    $('sheet').classList.remove('open');
    state.editing = -1;
    state.image = null;
    $('f-photo').value = '';
  }

  function readForm() {
    var name = $('f-name').value.trim();
    var price = parseInt($('f-price').value, 10);
    if (!name) { toast('اكتب اسم المنتج', 'bad'); return null; }
    if (!price || price < 1) { toast('اكتب سعر صحيح بالجنيه', 'bad'); return null; }
    var old = parseInt($('f-old').value, 10);
    var sizes = $('f-sizes').value.split(/[,\u060C\/]/).map(function (s) { return s.trim(); }).filter(Boolean);
    var current = state.editing >= 0 ? state.products[state.editing] : {};
    return {
      name: name,
      cat: $('f-cat').value,
      price: price,
      old: old > 0 ? old : 0,
      sizes: sizes,
      photo: current.photo || '',
      visible: $('f-visible').value === '1',
      alt: name
    };
  }

  function saveProduct() {
    var draft = readForm();
    if (!draft) return;
    var button = $('save');
    button.disabled = true;
    button.textContent = 'بيتحفظ...';

    var step = state.image ? uploadImage(state.image).then(function (path) { draft.photo = path; }) : Promise.resolve();

    step.then(function () {
      var index = state.editing;
      var isNew = index < 0;
      return mutate(function (products) {
        if (isNew) products.push(draft);
        else products[index] = draft;
        return products;
      }, (isNew ? 'إضافة منتج: ' : 'تعديل منتج: ') + draft.name);
    }).then(function () {
      closeEditor();
      render();
      toast('اتحفظ. التغيير بيظهر على الموقع خلال دقيقة.', 'good');
    }).catch(function (err) {
      toast('مش اتحفظ: ' + err.message, 'bad');
    }).then(function () {
      button.disabled = false;
      button.textContent = 'حفظ المنتج';
    });
  }

  function toggleVisible(index) {
    var next = state.products[index].visible === false;
    mutate(function (products) {
      products[index].visible = next;
      return products;
    }, (next ? 'إظهار منتج: ' : 'إخفاء منتج: ') + state.products[index].name)
      .then(function () { render(); toast(next ? 'المنتج ظهر على الموقع.' : 'المنتج اتخفى من الموقع.', 'good'); })
      .catch(function (err) { toast('مش اتنفذ: ' + err.message, 'bad'); });
  }

  function deleteProduct(index) {
    var name = state.products[index].name;
    mutate(function (products) {
      products.splice(index, 1);
      return products;
    }, 'حذف منتج: ' + name)
      .then(function () { render(); toast('المنتج اتحذف.', 'good'); })
      .catch(function (err) { toast('مش اتحذف: ' + err.message, 'bad'); });
  }

  // ---------- تشغيل ----------
  function setStatus(on, text) {
    $('status-dot').className = 'dot ' + (on ? 'on' : 'off');
    $('status-text').textContent = text;
  }

  function start() {
    setStatus(true, 'متصل');
    $('gate').hidden = true;
    $('panel').hidden = false;
    readFile()
      .then(function () { render(); })
      .catch(function (err) {
        setStatus(false, 'خطأ');
        if (err.status === 401 || err.status === 403) {
          toast('التوكن مرفوض أو مش عنده صلاحية كتابة على الريبو.', 'bad');
          $('panel').hidden = true;
          $('gate').hidden = false;
        } else if (err.status === 404) {
          toast('مش لاقي products.json في الريبو. اتأكد إن الريبو اسمه ' + OWNER + '/' + REPO + ' وإن الملف موجود.', 'bad');
        } else {
          toast('مش قادر أقرأ المنتجات: ' + err.message, 'bad');
        }
      });
  }

  function boot() {
    state.token = localStorage.getItem(TOKEN_KEY) || '';
    if (state.token) start();
    else setStatus(false, 'مش متصل');

    $('save-token').addEventListener('click', function () {
      var value = $('token').value.trim();
      if (!value) { toast('الصق التوكن الأول', 'bad'); return; }
      state.token = value;
      localStorage.setItem(TOKEN_KEY, value);
      start();
    });

    $('forget').addEventListener('click', function () {
      localStorage.removeItem(TOKEN_KEY);
      state.token = '';
      state.products = [];
      $('panel').hidden = true;
      $('gate').hidden = false;
      setStatus(false, 'مش متصل');
      toast('التوكن اتمسح من الجهاز.');
    });

    $('add').addEventListener('click', function () { openEditor(-1); });
    $('close-sheet').addEventListener('click', closeEditor);
    $('cancel').addEventListener('click', closeEditor);
    $('save').addEventListener('click', saveProduct);
    $('reload').addEventListener('click', function () {
      readFile().then(function () { render(); toast('اتحدّث من الريبو.', 'good'); })
        .catch(function (err) { toast('مش قادر أقرأ: ' + err.message, 'bad'); });
    });

    $('f-photo').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      compress(file).then(function (dataUrl) {
        state.image = dataUrl;
        $('preview').innerHTML = '<img src="' + dataUrl + '" alt="">';
      }).catch(function () { toast('الصورة دي مش بتتقرأ، جرّب صورة تانية.', 'bad'); });
    });

    $('list').addEventListener('click', function (e) {
      var button = e.target.closest('[data-act]');
      if (!button) return;
      var row = button.closest('.item');
      var index = parseInt(row.getAttribute('data-i'), 10);
      var act = button.getAttribute('data-act');
      if (act === 'edit') return openEditor(index);
      if (act === 'toggle') return toggleVisible(index);
      if (act === 'delete') {
        row.classList.add('confirm');
        row.innerHTML = '<div class="confirm-bar">حذف «' + esc(state.products[index].name) + '»؟' +
          '<button class="btn btn-red" data-confirm="1" type="button">حذف</button>' +
          '<button class="btn btn-quiet" data-confirm="0" type="button">إلغاء</button></div>';
        return;
      }
    });

    $('list').addEventListener('click', function (e) {
      var button = e.target.closest('[data-confirm]');
      if (!button) return;
      var row = button.closest('.item');
      var index = parseInt(row.getAttribute('data-i'), 10);
      if (button.getAttribute('data-confirm') === '1') deleteProduct(index);
      else render();
    });
  }

  boot();
})();
