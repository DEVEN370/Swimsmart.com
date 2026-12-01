/* ==========================================================================
   Swim Smart - final quiz (quiz.js)
   Shows the 12 questions one at a time, explains every answer, keeps a score
   for each topic, and saves your best score in this browser.
   ========================================================================== */
(function () {
  'use strict';
  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }

  var root = $('[data-quiz]');
  if (!root) { return; }
  var questions = JSON.parse($('[data-quiz-data]').textContent);
  var S = window.SwimSmart || {};
  var store = S.store, progress = S.progress;

  var play = $('[data-quiz-play]', root), result = $('[data-quiz-result]', root);
  var counter = $('[data-quiz-counter]', root), topicChip = $('[data-quiz-topic]', root), bar = $('[data-quiz-bar]', root);
  var qEl = $('[data-quiz-question]', root), optsEl = $('[data-quiz-options]', root);
  var fb = $('[data-quiz-feedback]', root), nextBtn = $('[data-quiz-next]', root);
  var best = $('[data-quiz-best]');
  var letters = 'ABCD';
  var index = 0, answers = [];

  function showBest() {
    var b = store ? store.get('quiz-best', null) : null;
    if (best) { best.textContent = b === null ? 'none yet' : b + ' out of ' + questions.length; }
  }

  function updateTopics() {
    $$('[data-topic]').forEach(function (li) {
      var t = li.getAttribute('data-topic'), total = 0, right = 0;
      questions.forEach(function (q, i) {
        if (q.topic === t) { total++; if (answers[i] === true) { right++; } }
      });
      $('[data-topic-score]', li).textContent = right + ' / ' + total;
    });
  }

  function render() {
    var q = questions[index];
    counter.textContent = 'Question ' + (index + 1) + ' of ' + questions.length;
    topicChip.textContent = q.topic;
    bar.style.width = (index / questions.length * 100) + '%';
    qEl.textContent = q.q;
    optsEl.innerHTML = '';
    q.options.forEach(function (text, i) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option';
      btn.innerHTML = '<span class="key">' + letters[i] + '</span><span></span>';
      btn.lastChild.textContent = text;
      btn.addEventListener('click', function () { choose(i); });
      li.appendChild(btn);
      optsEl.appendChild(li);
    });
    fb.hidden = true;
    nextBtn.hidden = true;
  }

  function choose(i) {
    var q = questions[index];
    if (answers[index] !== undefined) { return; }
    var ok = i === q.answer;
    answers[index] = ok;
    $$('.option', optsEl).forEach(function (b, k) {
      b.disabled = true;
      if (k === q.answer) { b.classList.add('is-right'); }
      if (k === i && !ok) { b.classList.add('is-wrong'); }
    });
    fb.hidden = false;
    fb.className = 'feedback ' + (ok ? 'good' : 'bad');
    fb.innerHTML = '<strong></strong><span></span> <a></a>';
    fb.querySelector('strong').textContent = ok ? 'Correct!' : 'Not quite.';
    fb.querySelector('span').textContent = q.explain;
    var a = fb.querySelector('a');
    a.href = q.review;
    a.textContent = 'Review this';
    nextBtn.hidden = false;
    nextBtn.firstChild.nodeValue = index === questions.length - 1 ? 'See my score ' : 'Next question ';
    bar.style.width = ((index + 1) / questions.length * 100) + '%';
    updateTopics();
    nextBtn.focus();
  }

  function finish() {
    var score = answers.filter(function (a) { return a === true; }).length;
    play.hidden = true;
    result.hidden = false;
    $('[data-quiz-score]', result).textContent = score;
    if (S.setRing) { S.setRing($('[data-quiz-ring]', result), score / questions.length); }
    var head = $('[data-quiz-headline]', result), msg = $('[data-quiz-message]', result);
    if (score === questions.length) {
      head.textContent = 'Perfect score!';
      msg.textContent = 'You know the basics of all four strokes and how to stay safe. Keep practising in your lessons.';
    } else if (score >= 9) {
      head.textContent = 'Great work!';
      msg.textContent = 'Just a couple to look at again. Use the links below to review them.';
    } else if (score >= 6) {
      head.textContent = 'Good effort!';
      msg.textContent = 'Have another look at the lessons below, then try again.';
    } else {
      head.textContent = 'Keep going!';
      msg.textContent = 'Go back through the lessons below, then try the quiz again. Every try helps.';
    }
    var review = $('[data-quiz-review]', result);
    review.innerHTML = '';
    questions.forEach(function (q, i) {
      var li = document.createElement('li');
      li.innerHTML = '<span></span><span></span>';
      li.firstChild.textContent = (i + 1) + '. ' + q.q;
      if (answers[i]) {
        li.lastChild.className = 'ok';
        li.lastChild.textContent = 'Correct';
      } else {
        li.lastChild.className = 'no';
        var a = document.createElement('a');
        a.href = q.review;
        a.textContent = 'Review';
        li.lastChild.appendChild(a);
      }
      review.appendChild(li);
    });
    if (store) {
      var prev = store.get('quiz-best', null);
      if (prev === null || score > prev) { store.set('quiz-best', score); }
    }
    showBest();
    if (progress && progress.complete('quiz') && S.toast) { S.toast('Final quiz complete!'); }
    head.focus();
  }

  nextBtn.addEventListener('click', function () {
    if (index < questions.length - 1) {
      index++;
      render();
      qEl.focus();
    } else {
      finish();
    }
  });
  $('[data-quiz-restart]', result).addEventListener('click', function () {
    index = 0;
    answers = [];
    result.hidden = true;
    play.hidden = false;
    updateTopics();
    render();
    qEl.focus();
  });

  showBest();
  updateTopics();
  render();
})();
