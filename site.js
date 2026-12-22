/* ==========================================================================
   KWEKERIJ BUSSINK – site.js
   1. Zet teksten/foto's uit content.json (de beheerpagina) over de standaard-
      inhoud van de HTML heen.
   2. Menu op mobiel, schuifbalk met foto's, contactformulier.

   Hoe werkt het koppelen?
   - Element met  data-key="home.titel"      -> één tekst of foto
   - Element met  data-list="acties"         -> een lijst die je kunt uitbreiden
       met kinderen  data-item  en daarin  data-field="titel"
   - data-type="paragraphs" = meerdere alinea's (lege regel = nieuwe alinea)
   - Staat er niets in content.json, dan blijft de tekst uit de HTML staan.
   ========================================================================== */
(function () {
    'use strict';

    // Haal ".html" uit de adresbalk (alleen op de live site)
    if (location.protocol === 'https:') {
        var schoon = location.pathname.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
        if (schoon !== location.pathname) history.replaceState(null, '', schoon + location.search + location.hash);
    }

    /* ---- Kleine foto's voor kleine plekken en telefoons ----
       Bij elke foto images/x.jpg horen een kleine images/x-800.jpg en een middelgrote x-1200.jpg (zie tools/make-sizes.py).
       Dat script zet de srcset ook al in de HTML. Deze functie is alleen nodig voor foto's
       die via de beheerpagina (content.json) zijn vervangen. */
    var MATEN = [
        ['.banner',        '(min-width: 1200px) 1120px, 92vw'],
        ['.hero-photo',    '(min-width: 901px) 470px, 92vw'],
        ['.rij-foto',      '(min-width: 901px) 340px, 92vw'],
        ['.galerij-item',  '(min-width: 901px) 340px, (min-width: 561px) 46vw, 92vw'],
        ['.slide',         '(min-width: 901px) 380px, (min-width: 561px) 46vw, 92vw'],
        ['.collage',       '(min-width: 901px) 230px, 46vw']
    ];
    function slimmeBronnen(img) {
        var src = img.getAttribute('src') || '';
        var m = src.match(/^(.*)\.jpe?g$/i);
        if (!m || /-\d+$/.test(m[1])) { img.removeAttribute('srcset'); img.removeAttribute('sizes'); return; }
        var sizes = '92vw';
        for (var i = 0; i < MATEN.length; i++) {
            if (img.closest(MATEN[i][0])) { sizes = MATEN[i][1]; break; }
        }
        var srcset = m[1] + '-800.jpg 800w, ' + m[1] + '-1200.jpg 1200w, ' + src + ' 1920w';
        if (img.getAttribute('srcset') !== srcset) { img.sizes = sizes; img.srcset = srcset; }
    }

    /* ---- 1. Inhoud uit content.json ---- */
    function setValue(el, type, value) {
        value = value == null ? '' : String(value);

        if (el.tagName === 'IMG') {
            if (value) {
                // Andere foto gekozen? Dan hoort de onscherpe voorvertoning van de oude foto er niet meer bij.
                if (el.getAttribute('src') !== value && el.parentElement) el.parentElement.style.removeProperty('--lqip');
                el.src = value; el.hidden = false; slimmeBronnen(el);
            }
            else { el.removeAttribute('src'); el.hidden = true; }
            return;
        }
        value = value.replace(/\r/g, '');
        if (type === 'paragraphs') {
            el.textContent = '';
            value.split(/\n\s*\n/).filter(function (t) { return t.trim(); }).forEach(function (t) {
                var p = document.createElement('p');
                zetRegels(p, t.trim());
                el.appendChild(p);
            });
            return;
        }
        zetRegels(el, value.replace(/^\n+|\n+$/g, ''));
    }

    // Enters uit de beheerpagina worden regeleinden (<br>). Er wordt nooit HTML uit de tekst gebruikt.
    function zetRegels(el, tekst) {
        el.textContent = '';
        tekst.split('\n').forEach(function (regel, i) {
            if (i) el.appendChild(document.createElement('br'));
            zetVet(el, regel);
        });
    }

    // **woord** wordt een vet woord (<strong>), ook zonder HTML uit de tekst te gebruiken
    function zetVet(el, tekst) {
        tekst.split(/\*\*(.+?)\*\*/).forEach(function (deel, i) {
            if (!deel) return;
            if (i % 2) {
                var vet = document.createElement('strong');
                vet.textContent = deel;
                el.appendChild(vet);
            } else {
                el.appendChild(document.createTextNode(deel));
            }
        });
    }

    function applyContent(content) {
        var fields = content.fields || {};
        var lists = content.lists || {};

        document.querySelectorAll('[data-key]').forEach(function (el) {
            var key = el.dataset.key;
            if (Object.prototype.hasOwnProperty.call(fields, key)) {
                setValue(el, el.dataset.type, fields[key]);
            }
        });

        document.querySelectorAll('[data-list]').forEach(function (box) {
            var items = lists[box.dataset.list];
            if (!Array.isArray(items)) return;
            var first = box.querySelector(':scope > [data-item]');
            if (!first) return;
            var proto = first.cloneNode(true);
            box.querySelectorAll(':scope > [data-item]').forEach(function (n) { n.remove(); });

            items.forEach(function (item) {
                var node = proto.cloneNode(true);
                node.querySelectorAll('[data-field]').forEach(function (el) {
                    setValue(el, el.dataset.type, item[el.dataset.field]);
                    if (el.tagName === 'IMG' && item.titel) el.alt = item.titel;
                });
                box.appendChild(node);
            });
        });
    }

    function loadContent() {
        return fetch('content.json', { cache: 'no-cache' })
            .then(function (r) { return r.ok ? r.json() : {}; })
            .catch(function () { return {}; });
    }

    /* ---- 2. Interactie ---- */
    function initMenu() {
        var header = document.querySelector('.site-header');
        var btn = document.querySelector('.nav-toggle');
        if (!header || !btn) return;
        btn.addEventListener('click', function () {
            var open = header.classList.toggle('is-open');
            btn.setAttribute('aria-expanded', open);
        });
    }

    function initSliders() {
        document.querySelectorAll('.slider').forEach(function (slider) {
            var track = slider.querySelector('.slider-track');
            var step = function (dir) {
                var slide = track.querySelector('.slide');
                if (slide) track.scrollBy({ left: dir * slide.offsetWidth, behavior: 'smooth' });
            };
            slider.querySelector('.slider-arrow.left').addEventListener('click', function () { step(-1); });
            slider.querySelector('.slider-arrow.right').addEventListener('click', function () { step(1); });
        });
    }

    function initContactForm() {
        var form = document.querySelector('.contact-form');
        if (!form) return;
        // FormSubmit heeft een volledig webadres nodig om terug te keren
        var next = form.querySelector('input[name="_next"]');
        if (next) next.value = location.origin + location.pathname + '?verzonden=1';
        if (new URLSearchParams(location.search).get('verzonden') === '1') {
            var msg = document.getElementById('form-message');
            if (msg) msg.hidden = false;
        }
    }

    function initYear() {
        document.querySelectorAll('[data-year]').forEach(function (el) {
            el.textContent = new Date().getFullYear();
        });
    }

    /* Foto's: eerste direct laden, de rest rustig, en alles zacht laten verschijnen */
    function zachteFotos() {
        window.fotosKlaar = true;
        document.querySelectorAll('main img').forEach(function (img, i) {
            if (i === 0) { img.loading = 'eager'; img.fetchPriority = 'high'; }
            else if (!img.loading) { img.loading = 'lazy'; }
            img.decoding = 'async';
            if (img.dataset.zacht) return;
            img.dataset.zacht = '1';
            var klaar = function () {
                img.classList.add('is-loaded');
                if (img.parentElement) img.parentElement.classList.add('foto-klaar');
            };
            // Ontbreekt de kleine versie? Dan de grote foto gebruiken.
            var probeerGroot = function () {
                if (img.hasAttribute('srcset')) { img.removeAttribute('srcset'); img.removeAttribute('sizes'); return; }
                klaar();
            };
            if (img.complete && img.naturalWidth) klaar();
            else if (img.complete) probeerGroot();
            else { img.addEventListener('load', klaar); img.addEventListener('error', probeerGroot); }
        });
    }

    initMenu();
    initYear();
    initContactForm();
    loadContent().then(function (content) {
        applyContent(content);
        zachteFotos();
        initSliders();   // pas na het opbouwen van de lijsten
    });
})();