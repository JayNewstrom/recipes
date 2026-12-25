import * as params from '@params';

(() => {
    'use strict';

    // Mobile navigation toggle
    const toggler = document.querySelector('.navbar-toggler');
    const navMenu = document.getElementById('navigation');
    if (toggler && navMenu) {
        toggler.addEventListener('click', () => {
            const isOpen = navMenu.classList.toggle('is-open');
            toggler.setAttribute('aria-expanded', String(isOpen));
        });
    }

    // Click an instruction step to mark progress with a separator line
    const instructions = document.querySelector('.instructions');
    if (instructions) {
        instructions.addEventListener('click', (e) => {
            const item = e.target.closest('ul li');
            if (!item || !instructions.contains(item)) {
                return;
            }
            const existing = instructions.querySelector('.instructions-separator');
            const alreadyMarked = existing && existing.parentElement === item;
            if (existing) {
                existing.remove();
            }
            if (!alreadyMarked) {
                const sep = document.createElement('div');
                sep.className = 'instructions-separator';
                item.appendChild(sep);
            }
        });
    }

    // Lazy-load search engine and fingerprinted index in parallel on first interaction
    const searchInput = document.getElementById('search');
    if (searchInput) {
        let loaded = false;
        const loadSearch = () => {
            if (loaded) {
                return;
            }
            loaded = true;
            const indexUrl = searchInput.dataset.index;
            if (indexUrl && !window.__searchIndexPromise) {
                window.__searchIndexPromise = fetch(indexUrl).then((r) => {
                    if (!r.ok) {
                        throw new Error('HTTP ' + r.status);
                    }
                    return r.json();
                });
            }
            const s = document.createElement('script');
            s.src = params.searchScript;
            s.defer = true;
            s.onerror = () => {
                loaded = false;
                window.__searchIndexPromise = null;
            };
            document.head.appendChild(s);
        };
        searchInput.addEventListener('focus', loadSearch);
        searchInput.addEventListener('input', loadSearch);
    }

    // Lightweight pointerdown prefetch fallback for browsers without Speculation Rules
    const supportsSpeculation =
        typeof HTMLScriptElement !== 'undefined' &&
        HTMLScriptElement.supports &&
        HTMLScriptElement.supports('speculationrules');
    if (!supportsSpeculation && !(navigator.connection && navigator.connection.saveData)) {
        const prefetched = new Set();
        document.addEventListener(
            'pointerdown',
            (e) => {
                const a = e.target.closest('a[href]');
                if (
                    !a ||
                    a.origin !== location.origin ||
                    a.pathname === location.pathname ||
                    /\.[a-z0-9]+$/i.test(a.pathname)
                ) {
                    return;
                }
                if (prefetched.has(a.href)) {
                    return;
                }
                prefetched.add(a.href);
                const link = document.createElement('link');
                link.rel = 'prefetch';
                link.href = a.href;
                document.head.appendChild(link);
            },
            { passive: true },
        );
    }
})();
