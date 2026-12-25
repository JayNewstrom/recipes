(() => {
    'use strict';

    const searchInput = document.getElementById('search');
    const resultsEl = document.getElementById('results');
    if (!searchInput || !resultsEl) {
        return;
    }

    const indexUrl = searchInput.dataset.index;
    let indexPromise = null;
    let pagesIndex = null;

    const parseIndex = (data) => {
        pagesIndex = data.map(([title, slug, tagsLower, contentLower]) => {
            const titleLower = title.toLowerCase();
            return {
                title,
                href: '/' + slug + '/',
                titleLower,
                titleWords: titleLower.split(/[^a-z0-9]+/).filter(Boolean),
                tagsLower: tagsLower || '',
                contentLower: contentLower || '',
            };
        });
        return pagesIndex;
    };

    const loadIndex = () => {
        if (!indexPromise) {
            const rawPromise =
                window.__searchIndexPromise ||
                fetch(indexUrl).then((response) => {
                    if (!response.ok) {
                        throw new Error('HTTP ' + response.status);
                    }
                    return response.json();
                });
            indexPromise = rawPromise.then(parseIndex).catch((err) => {
                indexPromise = null;
                window.__searchIndexPromise = null;
                console.error('Error loading search index:', err);
                return [];
            });
        }
        return indexPromise;
    };

    const scorePage = (page, terms) => {
        let score = 0;
        for (const term of terms) {
            let termScore = 0;

            if (page.titleLower === term) {
                termScore += 100;
            } else if (page.titleLower.startsWith(term)) {
                termScore += 50;
            } else if (page.titleWords.some((w) => w.startsWith(term))) {
                termScore += 35;
            } else if (page.titleLower.includes(term)) {
                termScore += 20;
            }

            if (page.tagsLower.includes(term)) {
                termScore += 15;
            }

            if (page.contentLower.includes(term)) {
                termScore += 5;
            }

            if (termScore === 0) {
                return 0;
            }
            score += termScore;
        }
        return score;
    };

    const search = (query) => {
        if (!pagesIndex) {
            return [];
        }
        const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
        if (!terms.length) {
            return [];
        }

        const scored = [];
        for (const page of pagesIndex) {
            const score = scorePage(page, terms);
            if (score > 0) {
                scored.push({ page, score });
            }
        }

        scored.sort((a, b) => b.score - a.score || a.page.title.localeCompare(b.page.title));
        return scored.slice(0, 10).map((entry) => entry.page);
    };

    const clearResults = () => {
        resultsEl.innerHTML = '';
        resultsEl.classList.remove('is-visible');
    };

    const renderResults = (results) => {
        resultsEl.innerHTML = '';
        if (!results.length) {
            resultsEl.classList.remove('is-visible');
            return;
        }

        const fragment = document.createDocumentFragment();
        for (const result of results) {
            const link = document.createElement('a');
            link.href = result.href;
            link.textContent = result.title;
            link.setAttribute('role', 'option');
            fragment.appendChild(link);
        }
        resultsEl.appendChild(fragment);
        resultsEl.classList.add('is-visible');
    };

    const handleSearch = () => {
        const query = searchInput.value.trim();
        if (query.length < 2) {
            clearResults();
            return;
        }

        if (pagesIndex) {
            renderResults(search(query));
        } else {
            loadIndex().then(() => {
                if (searchInput.value.trim() === query) {
                    renderResults(search(query));
                }
            });
        }
    };

    searchInput.addEventListener('input', handleSearch);

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            clearResults();
            searchInput.blur();
        } else if (e.key === 'ArrowDown') {
            const first = resultsEl.querySelector('a');
            if (first) {
                e.preventDefault();
                first.focus();
            }
        }
    });

    resultsEl.addEventListener('keydown', (e) => {
        const links = Array.from(resultsEl.querySelectorAll('a'));
        const idx = links.indexOf(document.activeElement);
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

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-box')) {
            clearResults();
        }
    });

    // Warm the index immediately and render if the user already typed while search.js loaded
    loadIndex();
    if (searchInput.value.trim().length >= 2) {
        handleSearch();
    }
})();
