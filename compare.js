/* ==========================================================================
   Swim Smart - comparison page (compare.js)
   1. Highlight one stroke's column in the table
   2. On small screens, show one row (one thing to compare) at a time
   3. Spot the difference: pick two strokes and list what is the same/different
   ========================================================================== */
(function () {
  'use strict';
  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }

  var table = $('[data-compare-table]');

  /* 1. Highlight a column */
  var colBtns = $$('[data-col-pick]');
  colBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var col = btn.getAttribute('data-col-pick');
      var on = btn.getAttribute('aria-pressed') !== 'true';
      colBtns.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
      btn.setAttribute('aria-pressed', String(on));
      $$('[data-col]', table).forEach(function (cell) {
        cell.classList.toggle('col-hi', on && cell.getAttribute('data-col') === col);
      });
    });
  });

  /* 2. One row at a time on small screens */
  var rowBtns = $$('[data-row-pick]');
  rowBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var row = btn.getAttribute('data-row-pick');
      rowBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      $$('tbody tr', table).forEach(function (tr) { tr.classList.toggle('is-picked', tr.getAttribute('data-row') === row); });
    });
  });

  /* 3. Spot the difference */
  var spot = $('[data-spot]');
  if (spot) {
    var data = JSON.parse($('[data-spot-data]', spot).textContent);
    var selA = $('[data-spot-a]', spot), selB = $('[data-spot-b]', spot);
    var list = $('[data-spot-result]', spot), summary = $('[data-spot-summary]', spot);

    var render = function () {
      var a = parseInt(selA.value, 10), b = parseInt(selB.value, 10);
      var nameA = data.strokes[a], nameB = data.strokes[b];
      list.innerHTML = '';
      if (a === b) {
        summary.textContent = 'You picked ' + nameA + ' twice. Choose two different strokes to compare.';
        return;
      }
      var same = 0;
      data.aspects.forEach(function (asp) {
        var va = asp.values[a], vb = asp.values[b], isSame = va === vb;
        if (isSame) { same++; }
        var li = document.createElement('li');
        li.innerHTML = '<span class="aspect"></span><span class="va"></span><span class="vb"></span><span class="verdict badge"></span>';
        li.querySelector('.aspect').textContent = asp.label;
        li.querySelector('.va').innerHTML = '<span class="visually-hidden">' + nameA + ': </span>';
        li.querySelector('.va').appendChild(document.createTextNode(va));
        li.querySelector('.vb').innerHTML = '<span class="visually-hidden">' + nameB + ': </span>';
        li.querySelector('.vb').appendChild(document.createTextNode(vb));
        var v = li.querySelector('.verdict');
        v.textContent = isSame ? 'Same' : 'Different';
        v.classList.add(isSame ? 'same' : 'diff');
        list.appendChild(li);
      });
      var li2 = document.createElement('li');
      li2.className = 'spot-links';
      [a, b].forEach(function (k) {
        var link = document.createElement('a');
        link.className = 'btn btn-outline btn-small';
        link.href = data.files[k];
        link.textContent = 'Open the ' + data.strokes[k].toLowerCase() + ' lesson';
        li2.appendChild(link);
      });
      list.appendChild(li2);
      var diff = data.aspects.length - same;
      summary.innerHTML = '';
      var strong = document.createElement('strong');
      strong.textContent = nameA + ' and ' + nameB;
      summary.appendChild(strong);
      summary.appendChild(document.createTextNode(' are the same in ' + same + (same === 1 ? ' way' : ' ways') +
        ' and different in ' + diff + (diff === 1 ? ' way.' : ' ways.')));
    };
    // A link such as compare.html?a=0&b=1#spot opens with those two strokes chosen
    var params = new URLSearchParams(location.search);
    ['a', 'b'].forEach(function (k) {
      var v = params.get(k), sel = k === 'a' ? selA : selB;
      if (v !== null && sel.querySelector('option[value="' + parseInt(v, 10) + '"]')) { sel.value = String(parseInt(v, 10)); }
    });
    selA.addEventListener('change', render);
    selB.addEventListener('change', render);
    render();
  }
})();
