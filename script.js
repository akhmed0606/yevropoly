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
    const toggleIcon = mobileToggle?.querySelector('i');
    function setMenu(open) {
        if (!navMenu || !mobileToggle) return;
        navMenu.classList.toggle('active', open);
        mobileToggle.setAttribute('aria-expanded', String(open));
        mobileToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        toggleIcon?.classList.toggle('fa-bars', !open);
        toggleIcon?.classList.toggle('fa-times', open);
    }
    navMenu?.querySelectorAll('.nav-dropdown').forEach((group, i) => {
        const link = group.querySelector('.nav-dropdown-link');
        const submenu = group.querySelector('.dropdown-menu');
        if (!link || !submenu) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'nav-disclosure';
        submenu.id = 'nav-submenu-' + i;
        button.setAttribute('aria-controls', submenu.id);
        button.setAttribute('aria-label', 'Toggle ' + link.textContent.trim() + ' menu');
        button.textContent = '⌄';
        const expand = open => {
            group.classList.toggle('is-open', open);
            button.setAttribute('aria-expanded', String(open));
        };
        expand(!!submenu.querySelector('[aria-current="page"]'));
        button.addEventListener('click', () => expand(!group.classList.contains('is-open')));
        link.after(button);
        group.classList.add('has-disclosure');
    });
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
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && navMenu?.classList.contains('active')) {
            setMenu(false); mobileToggle?.focus();
        }
    });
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
