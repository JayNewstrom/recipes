(function () {
    'use strict';

    // Mobile navigation toggle
    var toggler = document.querySelector('.navbar-toggler');
    var navMenu = document.getElementById('navigation');
    if (toggler && navMenu) {
        toggler.addEventListener('click', function () {
            var isOpen = navMenu.classList.toggle('is-open');
            toggler.setAttribute('aria-expanded', String(isOpen));
        });
    }

    // Click an instruction step to mark progress with a separator line
    var instructionSteps = document.querySelectorAll('.instructions ul li');
    instructionSteps.forEach(function (item) {
        item.addEventListener('click', function () {
            var existing = document.querySelector('.instructions-separator');
            var alreadyMarked = existing && existing.parentElement === item;
            if (existing) {
                existing.remove();
            }
            if (!alreadyMarked) {
                var sep = document.createElement('div');
                sep.className = 'instructions-separator';
                item.appendChild(sep);
            }
        });
    });

    // Optional 1x / 2x / 4x ingredient scaling
    var scalableIngredients = document.querySelector('.ingredients[data-scalable="true"]');
    if (scalableIngredients) {
        var unicodeFractions = {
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
            '\u215e': '7/8'
        };
        var unicodeFracRe = /[\u00bc\u00bd\u00be\u2153-\u215e]/g;

        function normalizeFractions(str) {
            return str.replace(unicodeFracRe, function (ch) {
                return unicodeFractions[ch] ? ' ' + unicodeFractions[ch] : ch;
            });
        }

        function parseValue(raw) {
            var s = normalizeFractions(raw).trim();
            var mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
            if (mixed) {
                return parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);
            }
            var frac = s.match(/^(\d+)\/(\d+)$/);
            if (frac) {
                return parseInt(frac[1], 10) / parseInt(frac[2], 10);
            }
            return parseFloat(s);
        }

        function formatValue(num) {
            var rounded = Math.round(num * 1000) / 1000;
            var whole = Math.floor(rounded);
            var rem = rounded - whole;
            if (Math.abs(rem) < 0.01) {
                return String(whole);
            }
            var commonDenoms = [2, 3, 4, 8];
            for (var i = 0; i < commonDenoms.length; i++) {
                var d = commonDenoms[i];
                var n = Math.round(rem * d);
                if (n > 0 && n < d && Math.abs(rem - n / d) < 0.02) {
                    return (whole > 0 ? whole + ' ' : '') + n + '/' + d;
                }
            }
            return String(Math.round(num * 100) / 100);
        }

        function getFirstTextNode(el) {
            var node = el.firstChild;
            while (node) {
                if (node.nodeType === 3 && node.nodeValue.trim().length > 0) {
                    return node;
                }
                node = node.nextSibling;
            }
            return null;
        }

        var numPart = '(?:\\d+\\s+\\d+/\\d+|\\d+\\s*[\u00bc\u00bd\u00be\u2153-\u215e]|\\d+/\\d+|[\u00bc\u00bd\u00be\u2153-\u215e]|\\d+(?:\\.\\d+)?)';
        var leadingQtyRe = new RegExp('^(\\s*)(' + numPart + ')(\\s*(?:-|to)\\s*(' + numPart + '))?');

        var scalableItems = [];
        scalableIngredients.querySelectorAll('ul li').forEach(function (li) {
            var textNode = getFirstTextNode(li);
            if (!textNode) {
                return;
            }
            var original = textNode.nodeValue;
            var match = original.match(leadingQtyRe);
            if (!match) {
                return;
            }
            var firstVal = parseValue(match[2]);
            if (isNaN(firstVal)) {
                return;
            }
            var sep = '';
            var secondVal = null;
            if (match[3] && match[4]) {
                sep = match[3].slice(0, match[3].length - match[4].length);
                secondVal = parseValue(match[4]);
            }
            scalableItems.push({
                node: textNode,
                prefix: match[1],
                first: firstVal,
                sep: sep,
                second: secondVal,
                rest: original.slice(match[0].length),
                original: original
            });
        });

        var servesEl = document.querySelector('.serves-value');
        var baseServes = servesEl ? parseFloat(servesEl.textContent) : 0;

        var scaleButtons = scalableIngredients.querySelectorAll('.scale-btn');
        scaleButtons.forEach(function (btn) {
            btn.addEventListener('click', function () {
                var factor = parseFloat(btn.getAttribute('data-scale')) || 1;
                scaleButtons.forEach(function (b) {
                    var active = b === btn;
                    b.classList.toggle('is-active', active);
                    b.setAttribute('aria-pressed', String(active));
                });

                scalableItems.forEach(function (entry) {
                    if (factor === 1) {
                        entry.node.nodeValue = entry.original;
                        return;
                    }
                    var text = entry.prefix + formatValue(entry.first * factor);
                    if (entry.second !== null && !isNaN(entry.second)) {
                        text += entry.sep + formatValue(entry.second * factor);
                    }
                    entry.node.nodeValue = text + entry.rest;
                });

                if (servesEl && baseServes > 0) {
                    servesEl.textContent = factor === 1
                        ? String(baseServes)
                        : formatValue(baseServes * factor);
                }
            });
        });
    }

    // Lazy-loaded client-side recipe search
    var searchInput = document.getElementById('search');
    var resultsEl = document.getElementById('results');
    if (!searchInput || !resultsEl) {
        return;
    }

    var indexPromise = null;
    var pagesIndex = null;

    function loadIndex() {
        if (!indexPromise) {
            indexPromise = fetch('/index.json')
                .then(function (response) {
                    if (!response.ok) {
                        throw new Error('HTTP ' + response.status);
                    }
                    return response.json();
                })
                .then(function (data) {
                    pagesIndex = data.map(function (page) {
                        var titleLower = (page.title || '').toLowerCase();
                        var tagsLower = Array.isArray(page.tags)
                            ? page.tags.join(' ').toLowerCase()
                            : '';
                        var contentLower = (page.content || '').toLowerCase();
                        return {
                            title: page.title,
                            href: page.href,
                            titleLower: titleLower,
                            titleWords: titleLower.split(/[^a-z0-9]+/).filter(Boolean),
                            tagsLower: tagsLower,
                            contentLower: contentLower
                        };
                    });
                    return pagesIndex;
                })
                .catch(function (err) {
                    indexPromise = null;
                    console.error('Error loading search index:', err);
                    return [];
                });
        }
        return indexPromise;
    }

    function scorePage(page, terms) {
        var score = 0;
        for (var i = 0; i < terms.length; i++) {
            var term = terms[i];
            var termScore = 0;

            if (page.titleLower === term) {
                termScore += 100;
            } else if (page.titleLower.indexOf(term) === 0) {
                termScore += 50;
            } else if (page.titleWords.some(function (w) { return w.indexOf(term) === 0; })) {
                termScore += 35;
            } else if (page.titleLower.indexOf(term) !== -1) {
                termScore += 20;
            }

            if (page.tagsLower.indexOf(term) !== -1) {
                termScore += 15;
            }

            if (page.contentLower.indexOf(term) !== -1) {
                termScore += 5;
            }

            if (termScore === 0) {
                return 0;
            }
            score += termScore;
        }
        return score;
    }

    function search(query) {
        if (!pagesIndex) {
            return [];
        }
        var terms = query.toLowerCase().split(/\s+/).filter(Boolean);
        if (!terms.length) {
            return [];
        }

        var scored = [];
        for (var i = 0; i < pagesIndex.length; i++) {
            var page = pagesIndex[i];
            var score = scorePage(page, terms);
            if (score > 0) {
                scored.push({ page: page, score: score });
            }
        }

        scored.sort(function (a, b) {
            return b.score - a.score || a.page.title.localeCompare(b.page.title);
        });

        return scored.slice(0, 10).map(function (entry) {
            return entry.page;
        });
    }

    function clearResults() {
        resultsEl.innerHTML = '';
        resultsEl.classList.remove('is-visible');
    }

    function renderResults(results) {
        resultsEl.innerHTML = '';
        if (!results.length) {
            resultsEl.classList.remove('is-visible');
            return;
        }

        var fragment = document.createDocumentFragment();
        results.forEach(function (result) {
            var link = document.createElement('a');
            link.href = result.href;
            link.textContent = result.title;
            link.setAttribute('role', 'option');
            fragment.appendChild(link);
        });
        resultsEl.appendChild(fragment);
        resultsEl.classList.add('is-visible');
    }

    function handleSearch() {
        var query = searchInput.value.trim();
        if (query.length < 2) {
            clearResults();
            return;
        }

        if (pagesIndex) {
            renderResults(search(query));
        } else {
            loadIndex().then(function () {
                if (searchInput.value.trim() === query) {
                    renderResults(search(query));
                }
            });
        }
    }

    searchInput.addEventListener('focus', loadIndex, { once: true });
    searchInput.addEventListener('input', handleSearch);

    searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            clearResults();
            searchInput.blur();
        } else if (e.key === 'ArrowDown') {
            var first = resultsEl.querySelector('a');
            if (first) {
                e.preventDefault();
                first.focus();
            }
        }
    });

    resultsEl.addEventListener('keydown', function (e) {
        var links = Array.prototype.slice.call(resultsEl.querySelectorAll('a'));
        var idx = links.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' && idx < links.length - 1) {
            e.preventDefault();
            links[idx + 1].focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (idx > 0) {
                links[idx - 1].focus();
            } else {
                searchInput.focus();
            }
        } else if (e.key === 'Escape') {
            clearResults();
            searchInput.focus();
        }
    });

    document.addEventListener('click', function (e) {
        if (!e.target.closest('.search-box')) {
            clearResults();
        }
    });
})();
