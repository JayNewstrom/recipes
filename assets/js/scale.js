(() => {
    'use strict';

    const scalableIngredients = document.querySelector('.ingredients[data-scalable="true"]');
    if (!scalableIngredients) {
        return;
    }

    const unicodeFractions = {
        '\u00bc': '1/4',
        '\u00bd': '1/2',
        '\u00be': '3/4',
        '\u2153': '1/3',
        '\u2154': '2/3',
        '\u2155': '1/5',
        '\u2156': '2/5',
        '\u2157': '3/5',
        '\u2158': '4/5',
        '\u2159': '1/6',
        '\u215a': '5/6',
        '\u215b': '1/8',
        '\u215c': '3/8',
        '\u215d': '5/8',
        '\u215e': '7/8',
    };
    const unicodeFracRe = /[\u00bc\u00bd\u00be\u2153-\u215e]/g;

    const normalizeFractions = (str) =>
        str.replace(unicodeFracRe, (ch) => (unicodeFractions[ch] ? ' ' + unicodeFractions[ch] : ch));

    const parseValue = (raw) => {
        const s = normalizeFractions(raw).trim();
        const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
        if (mixed) {
            return parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);
        }
        const frac = s.match(/^(\d+)\/(\d+)$/);
        if (frac) {
            return parseInt(frac[1], 10) / parseInt(frac[2], 10);
        }
        return parseFloat(s);
    };

    const formatValue = (num) => {
        const rounded = Math.round(num * 1000) / 1000;
        const whole = Math.floor(rounded);
        const rem = rounded - whole;
        if (Math.abs(rem) < 0.01) {
            return String(whole);
        }
        for (const d of [2, 3, 4, 8]) {
            const n = Math.round(rem * d);
            if (n > 0 && n < d && Math.abs(rem - n / d) < 0.02) {
                return (whole > 0 ? whole + ' ' : '') + n + '/' + d;
            }
        }
        return String(Math.round(num * 100) / 100);
    };

    const getFirstTextNode = (el) => {
        let node = el.firstChild;
        while (node) {
            if (node.nodeType === 3 && node.nodeValue.trim().length > 0) {
                return node;
            }
            node = node.nextSibling;
        }
        return null;
    };

    const numPart = '(?:\\d+\\s+\\d+/\\d+|\\d+\\s*[\u00bc\u00bd\u00be\u2153-\u215e]|\\d+/\\d+|[\u00bc\u00bd\u00be\u2153-\u215e]|\\d+(?:\\.\\d+)?)';
    const leadingQtyRe = new RegExp('^(\\s*)(' + numPart + ')(\\s*(?:-|to)\\s*(' + numPart + '))?');

    const scalableItems = [];
    scalableIngredients.querySelectorAll('ul li').forEach((li) => {
        const textNode = getFirstTextNode(li);
        if (!textNode) {
            return;
        }
        const original = textNode.nodeValue;
        const match = original.match(leadingQtyRe);
        if (!match) {
            return;
        }
        const firstVal = parseValue(match[2]);
        if (isNaN(firstVal)) {
            return;
        }
        let sep = '';
        let secondVal = null;
        if (match[3] && match[4]) {
            sep = match[3].slice(0, match[3].length - match[4].length);
            secondVal = parseValue(match[4]);
        }
        scalableItems.push({
            node: textNode,
            prefix: match[1],
            first: firstVal,
            sep,
            second: secondVal,
            rest: original.slice(match[0].length),
            original,
        });
    });

    const servesEl = document.querySelector('.serves-value');
    const baseServes = servesEl ? parseFloat(servesEl.textContent) : 0;

    const scaleButtons = scalableIngredients.querySelectorAll('.scale-btn');
    scaleButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            const factor = parseFloat(btn.getAttribute('data-scale')) || 1;
            scaleButtons.forEach((b) => {
                const active = b === btn;
                b.classList.toggle('is-active', active);
                b.setAttribute('aria-pressed', String(active));
            });

            scalableItems.forEach((entry) => {
                if (factor === 1) {
                    entry.node.nodeValue = entry.original;
                    return;
                }
                let text = entry.prefix + formatValue(entry.first * factor);
                if (entry.second !== null && !isNaN(entry.second)) {
                    text += entry.sep + formatValue(entry.second * factor);
                }
                entry.node.nodeValue = text + entry.rest;
            });

            if (servesEl && baseServes > 0) {
                servesEl.textContent =
                    factor === 1 ? String(baseServes) : formatValue(baseServes * factor);
            }
        });
    });
})();
