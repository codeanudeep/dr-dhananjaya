/* Appointment picker: hospital, date, time.
   Nothing is stored or sent from this site. To change a clinic, edit the CLINICS list below.
     via    how the booking is finished: "apollo" opens Apollo's own booking page with the date and slot
            filled in, "whatsapp" opens a message to the clinic (wa = number), "call" shows the number to call.
     hours  weekday:open-close in 24h, 0 is Sunday, e.g. "3:12-13 5:12-13". Leave it out when the hours are not
            confirmed: patients then choose a part of the day instead of an exact time.
     note   the small line under the clinic name. */
(function () {
  'use strict';
  var CLINICS = [
    { id: 'sarjapur', name: 'Apollo Hospitals, Sarjapur Road', note: 'Mon to Sat, ₹1,000', via: 'apollo', hours: '1:9-16 2:10-17 3:9-16 4:9-16 5:10-17 6:9-16', tel: '+918062784054', phone: '080 6278 4054' },
    { id: 'varthur', name: 'Apollo Clinic, Varthur', note: 'Wed and Fri, 12 to 1 PM, ₹1,000', via: 'call', hours: '3:12-13 5:12-13', tel: '+919742174443', phone: '097421 74443' },
    { id: 'pathway', name: 'Pathway Hospital, RR Nagar', note: 'Mon to Sat, ₹500', via: 'call', tel: '+919611155155', phone: '096111 55155' },
    { id: 'oncocare', name: 'Pathway Oncocare, Kengeri', note: 'Time confirmed by phone, ₹500', via: 'call', tel: '+919611155155', phone: '096111 55155' },
    { id: 'oncare', name: 'Oncare Cancer Centre, Whitefield', note: 'Time confirmed by phone', via: 'call', tel: '+919667940053', phone: '96679 40053' },
    { id: 'healing', name: 'Healing Hands Clinic, RR Nagar', note: 'Time confirmed on WhatsApp', via: 'whatsapp', wa: '918884488016', tel: '+918884488016', phone: '088844 88016' }
  ];

  /* The window needs scripts to work, so it is built here once and shared by every page. */
  var rows = CLINICS.map(function (c) {
    var data = Object.keys(c).filter(function (k) { return k !== 'id' && k !== 'note'; })
      .map(function (k) { return ' data-' + k + '="' + c[k] + '"'; }).join('');
    return '<label class="bk-clinic"><input type="radio" name="bk-clinic" value="' + c.id + '"' + data + '><i></i><span><b>' + c.name + '</b><small>' + c.note + '</small></span></label>';
  }).join('');
  var dialog = document.createElement('dialog');
  dialog.className = 'book'; dialog.id = 'book';
  dialog.setAttribute('aria-labelledby', 'book-title');
  dialog.setAttribute('data-lenis-prevent', '');
  dialog.innerHTML = [
    '<div class="book-in">',
    '<div class="book-head">',
    '<h2 id="book-title" tabindex="-1">Book appointment</h2>',
    '<button class="round round-line" type="button" data-close aria-label="Close"><svg><use href="#i-x"/></svg></button>',
    '</div>',
    '<div class="bk-step" id="bk-pick">',
    '<div class="bk-body">',
    '<fieldset class="bk-clinics">',
    '<legend>Hospital</legend>',
    rows,
    '</fieldset>',
    '<fieldset>',
    '<legend>Select date</legend>',
    '<span class="bk-day" id="bk-day" aria-live="polite"></span>',
    '<div class="bk-strip">',
    '<button type="button" data-step="-1" aria-label="Earlier dates"><svg><use href="#i-chev"/></svg></button>',
    '<div class="bk-dates" id="bk-dates"></div>',
    '<button type="button" data-step="1" aria-label="Later dates"><svg><use href="#i-chev"/></svg></button>',
    '</div>',
    '</fieldset>',
    '<fieldset>',
    '<legend id="bk-time-title">Select time</legend>',
    '<div class="bk-times" id="bk-times"></div>',
    '</fieldset>',
    '<p class="bk-note" id="bk-note"></p>',
    '</div>',
    '<div class="bk-foot">',
    '<a id="bk-go" href="#clinics" rel="noopener">Book appointment<svg><use href="#i-arrow-up-right"/></svg></a>',
    '<a id="bk-call" href="#clinics"><svg><use href="#i-phone"/></svg><span>Call to book<small id="bk-num"></small></span></a>',
    '</div>',
    '</div>',
    '<div class="bk-step" id="bk-done" hidden>',
    '<div class="bk-body">',
    '<p class="bk-next" id="bk-next"></p>',
    '<dl class="bk-sum">',
    '<div><dt>Hospital</dt><dd id="bk-s-clinic"></dd></div>',
    '<div><dt>Date</dt><dd id="bk-s-date"></dd></div>',
    '<div><dt>Time</dt><dd id="bk-s-time"></dd></div>',
    '<div><dt>Phone</dt><dd><a id="bk-s-phone" href="#clinics"></a></dd></div>',
    '</dl>',
    '</div>',
    '<div class="bk-foot">',
    '<a id="bk-again" href="#clinics" rel="noopener"><span></span></a>',
    '<button type="button" id="bk-back">Change details</button>',
    '</div>',
    '</div>',
    '</div>'
  ].join('');
  document.body.appendChild(dialog);
  if (!dialog.showModal) return;
  var $ = function (s) { return dialog.querySelector(s); };
  var STEP = 15, DAYS_AHEAD = 28, DAY = 864e5;
  var PARTS = [
    { v: 'morning', a: 'Morning', b: 'before 12', end: 720 },
    { v: 'afternoon', a: 'Afternoon', b: '12 to 4', end: 960 },
    { v: 'evening', a: 'Evening', b: 'after 4', end: 1200 }
  ];
  var dates = $('#bk-dates'), times = $('#bk-times'), go = $('#bk-go'), call = $('#bk-call');
  var pick = $('#bk-pick'), done = $('#bk-done');
  var now, clinic, day, time;

  /* All dates are India time, held in the UTC fields of a Date. */
  function india() { return new Date(Date.now() + 330 * 60000); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(d, o) { o.timeZone = 'UTC'; return d.toLocaleDateString('en-IN', o); }
  function key(d) { return d.toISOString().slice(0, 10); }
  function hhmm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function clock(m) { var h = Math.floor(m / 60); return { t: (h % 12 || 12) + ':' + pad(m % 60), p: h < 12 ? 'AM' : 'PM' }; }

  function hours(c, weekday) {
    var found = null;
    (c.dataset.hours || '').split(' ').forEach(function (x) {
      var m = x.match(/^(\d):(\d+)-(\d+)$/);
      if (m && +m[1] === weekday) found = [m[2] * 60, m[3] * 60];
    });
    return found;
  }
  function timesFor(c, d) {
    var today = key(d) === key(now), mins = now.getUTCHours() * 60 + now.getUTCMinutes(), out = [];
    if (!c.dataset.hours) {
      if (d.getUTCDay() === 0) return out;
      return PARTS.filter(function (p) { return !today || mins < p.end - 60; })
        .map(function (p) { return { v: p.v, a: p.a, b: p.b, say: p.v }; });
    }
    var h = hours(c, d.getUTCDay());
    if (!h) return out;
    for (var m = h[0]; m < h[1]; m += STEP) {
      if (today && m <= mins) continue;
      var k = clock(m);
      out.push({ v: String(m), a: k.t, b: k.p, say: k.t + ' ' + k.p });
    }
    return out;
  }

  function tile(name, value, a, b, label, checked, i) {
    var l = document.createElement('label'), input = document.createElement('input');
    l.className = 'bk-tile'; l.style.setProperty('--i', Math.min(i, 12));
    input.type = 'radio'; input.name = name; input.value = value; input.checked = checked;
    input.setAttribute('aria-label', label);
    var box = document.createElement('span'), s = document.createElement('small'), strong = document.createElement('b');
    if (name === 'bk-date') { s.textContent = a; strong.textContent = b; box.append(s, strong); }
    else { strong.textContent = a; s.textContent = b; box.append(strong, s); }
    l.append(input, box);
    return l;
  }

  function drawDates() {
    var list = [], start = Date.parse(key(now));
    for (var i = 0; i < DAYS_AHEAD; i++) {
      var d = new Date(start + i * DAY);
      if (timesFor(clinic, d).length) list.push(d);
    }
    var keep = day && list.filter(function (d) { return key(d) === key(day); })[0];
    day = keep || list[0];
    dates.replaceChildren.apply(dates, list.map(function (d, i) {
      return tile('bk-date', key(d), fmt(d, { weekday: 'short' }), d.getUTCDate(),
        fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }), d === day, i);
    }));
    var on = dates.querySelector(':checked');
    dates.scrollLeft = on ? on.parentNode.offsetLeft - dates.offsetLeft : 0;
    arrows();
    drawTimes();
  }

  function drawTimes() {
    var list = timesFor(clinic, day);
    time = list.filter(function (t) { return time && t.v === time.v; })[0] || list[0];
    times.classList.toggle('few', list.length <= 4);
    times.replaceChildren.apply(times, list.map(function (t, i) {
      return tile('bk-time', t.v, t.a, t.b, t.say, t === time, i);
    }));
    update();
  }

  function when() { return fmt(day, { weekday: 'long', day: 'numeric', month: 'long' }); }

  function update() {
    var c = clinic.dataset;
    $('#bk-day').textContent = when();
    $('#bk-time-title').textContent = c.hours ? 'Select time' : 'Preferred time';
    call.href = 'tel:' + c.tel;
    $('#bk-num').textContent = c.phone;
    if (c.via === 'apollo') {
      var m = +time.v, k = key(day).split('-');
      go.href = 'https://www.apollohospitals.com/book-getstarted?doctor_id=7366250&appointment_date=' + k[2] + '-' + k[1] + '-' + k[0] +
        '&current_path=%2Fdoctors%2Fsurgical-oncologist%2Fbangalore%2Fdr-dhananjaya-b-m&hospital_id=878&hospital_location=%2C+&slot_time=' +
        encodeURIComponent(hhmm(m) + '-' + hhmm(m + STEP));
      $('#bk-note').textContent = 'Apollo checks that the slot is still free and confirms it on its own booking page.';
    } else if (c.via === 'whatsapp') {
      go.href = 'https://wa.me/' + c.wa + '?text=' + encodeURIComponent('Hello, I would like to book an appointment with Dr. Dhananjaya B M at ' +
        c.name + ' on ' + when() + ', in the ' + time.say + '. Please confirm the time.');
      $('#bk-note').textContent = 'Opens a WhatsApp message to the clinic. They reply with the exact time.';
    } else {
      go.href = call.href;
      $('#bk-note').textContent = c.hours ? 'This clinic confirms appointments by phone.' : 'This clinic confirms the exact time by phone.';
    }
    if (c.via === 'call') go.removeAttribute('target'); else go.target = '_blank';
  }

  function arrows() {
    var max = dates.scrollWidth - dates.clientWidth;
    $('[data-step="-1"]').disabled = dates.scrollLeft < 4;
    $('[data-step="1"]').disabled = dates.scrollLeft > max - 4;
  }

  function show(step) {
    pick.hidden = step !== 'pick'; done.hidden = step !== 'done';
    $('#book-title').textContent = step === 'pick' ? 'Book appointment' : 'One step left';
  }

  function finish() {
    var c = clinic.dataset, again = $('#bk-again');
    var text = {
      apollo: ['Apollo’s booking page has opened in a new tab with this slot. Enter your mobile number there to confirm it.', 'Open Apollo again'],
      whatsapp: ['WhatsApp has opened with your request written out. Press send, and the clinic will reply.', 'Open WhatsApp again'],
      call: ['Call the clinic and ask for this appointment.', 'Call ' + c.phone]
    }[c.via];
    $('#bk-next').textContent = text[0] + ' It is not booked until they confirm.';
    $('#bk-s-clinic').textContent = c.name;
    $('#bk-s-date').textContent = when();
    $('#bk-s-time').textContent = c.hours ? time.say : time.a;
    $('#bk-s-phone').textContent = c.phone;
    $('#bk-s-phone').href = call.href;
    again.href = go.href;
    if (c.via === 'call') again.removeAttribute('target'); else again.target = '_blank';
    again.querySelector('span').textContent = text[1];
    show('done');
    $('#book-title').focus();
  }

  dialog.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'bk-clinic') { clinic = t; time = null; drawDates(); }
    if (t.name === 'bk-date') { day = new Date(t.value + 'T00:00:00Z'); drawTimes(); }
    if (t.name === 'bk-time') { time = timesFor(clinic, day).filter(function (x) { return x.v === t.value; })[0]; update(); }
  });
  go.addEventListener('click', function (e) {
    if (clinic.dataset.via === 'call') e.preventDefault();
    finish();
  });
  $('#bk-back').addEventListener('click', function () { show('pick'); go.focus(); });
  dates.addEventListener('scroll', arrows, { passive: true });
  dialog.querySelectorAll('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () { dates.scrollBy({ left: b.dataset.step * dates.clientWidth }); });
  });

  /* main.js sends this just after the dialog opens; detail is a clinic id or empty */
  dialog.addEventListener('booking:open', function (e) {
    now = india(); day = time = null;
    clinic = $('input[name="bk-clinic"][value="' + (e.detail || 'sarjapur') + '"]');
    clinic.checked = true;
    show('pick');
    drawDates();
    $('.bk-body').scrollTop = 0;
  });
})();
