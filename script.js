/* Shared site controls. Add the confirmed YouTube, Facebook and Instagram URLs here.
   Empty values are intentionally not shown to visitors. */
const socialUrls = {
    youtube: "",
    facebook: "",
    instagram: ""
};
document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('.header');
    const mobileToggle = document.querySelector('.mobile-toggle');
    const navMenu = document.querySelector('.nav-menu');
    const mobile = matchMedia('(max-width: 1200px)');
    const groups = Array.from(navMenu?.querySelectorAll('.nav-dropdown') || []);
    function setGroup(group, open) {
        group.classList.toggle('is-open', open);
        group.querySelector('.nav-disclosure')?.setAttribute('aria-expanded', String(open));
    }
    function closeGroups(except = null) {
        groups.forEach(g => { if (g !== except) setGroup(g, false); });
    }
    function setMenu(open) {
        if (!navMenu || !mobileToggle) return;
        navMenu.classList.toggle('active', open);
        mobileToggle.setAttribute('aria-expanded', String(open));
        mobileToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        if (!open) closeGroups();
        else if (mobile.matches) {
            const current = groups.find(g => g.querySelector('[aria-current="page"]'));
            if (current) setGroup(current, true);
        }
    }
    groups.forEach(group => {
        const button = group.querySelector('.nav-disclosure');
        if (!button) return;
        group.classList.add('has-disclosure');
        setGroup(group, false);
        button.addEventListener('click', () => {
            const open = !group.classList.contains('is-open');
            closeGroups(group);
            setGroup(group, open);
        });
    });
    header?.classList.add('nav-ready');
    document.querySelectorAll('a[href="#technical-request"]').forEach(link => {
        link.addEventListener('click', () => {
            const checkbox = document.getElementById('technical-request');
            if (checkbox?.type === 'checkbox') {
                checkbox.checked = true;
                checkbox.focus({preventScroll:true});
            }
        });
    });
    mobileToggle?.addEventListener('click', () => setMenu(!navMenu?.classList.contains('active')));
    navMenu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('click', e => {
        if (header && !header.contains(e.target)) setMenu(false);
    });
    document.addEventListener('focusin', e => {
        if (header && !header.contains(e.target)) setMenu(false);
        else if (!mobile.matches) {
            const activeGroup = e.target.closest?.('.nav-dropdown');
            closeGroups(activeGroup || null);
        }
    });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        const group = groups.find(g => g.classList.contains('is-open') && g.contains(document.activeElement));
        if (group) {
            e.preventDefault(); setGroup(group, false); group.querySelector('.nav-disclosure')?.focus(); return;
        }
        if (navMenu?.classList.contains('active')) {
            e.preventDefault(); setMenu(false); mobileToggle?.focus();
        } else closeGroups();
    });
    mobile.addEventListener('change', () => setMenu(false));
    window.addEventListener('scroll', () => {
        if (header) header.style.boxShadow = window.scrollY > 50 ? '0 4px 6px -1px rgba(0,0,0,.1)' : 'none';
    }, {passive:true});
    document.querySelectorAll('[data-social]').forEach(a => {
        const url = socialUrls[a.dataset.social];
        if (typeof url === 'string' && url.startsWith('https://')) { a.href = url; a.hidden = false; }
    });
    document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
    const form = document.getElementById('contact-form');
    const status = document.getElementById('form-status');
    if (form) {
        const submit = form.querySelector('button[type="submit"]');
        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (submit?.disabled) return;
            if (submit) submit.disabled = true;
            const show = (message, type = '') => {
                if (status) { status.textContent = message; status.className = 'form-status ' + type; }
            };
            show('Sending…');
            try {
                const response = await fetch(form.action, {
                    method: form.method, body: new FormData(form),
                    headers: {'Accept':'application/json'}
                });
                if (response.ok) {
                    show('Thanks! We have received your inquiry and will be in touch shortly.', 'success');
                    form.reset();
                } else {
                    const result = await response.json().catch(() => ({}));
                    show(result.errors?.map(e => e.message).join(', ') || 'There was a problem submitting your inquiry. Please try again or contact us by email.', 'error');
                }
            } catch {
                show('There was a network problem. Please try again or contact us by email.', 'error');
            } finally {
                if (submit) submit.disabled = false;
            }
        });
    }
});
