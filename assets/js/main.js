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
